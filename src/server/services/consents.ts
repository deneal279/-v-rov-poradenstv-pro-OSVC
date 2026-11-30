import "server-only";
import { getDb } from "../db";
import { dbClaims, type Session } from "../auth/session";

export const CONSENT_TYPES = ["zpracovani_udaju", "predani_poradci", "marketing"] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

export type ConsentVersion = {
  id: string;
  consent_type: ConsentType;
  version: number;
  title: string;
  body_md: string;
  required: boolean;
  published_at: string;
};

/** Aktuální publikované verze textů (pro registraci a Moje data). */
export async function currentConsentVersions(): Promise<Record<ConsentType, ConsentVersion>> {
  const db = await getDb();
  const rows = await db.asSystem((sql) =>
    sql.query<ConsentVersion>(
      `select distinct on (consent_type) id, consent_type, version, title, body_md, required, published_at
         from public.consent_versions where published_at is not null
        order by consent_type, version desc`,
    ),
  );
  return Object.fromEntries(rows.map((r) => [r.consent_type, r])) as Record<
    ConsentType,
    ConsentVersion
  >;
}

export type ConsentOverviewItem = {
  type: ConsentType;
  version: ConsentVersion;
  granted: boolean;
  decidedAt: string | null;
  decidedVersion: number | null;
  history: {
    granted: boolean;
    version: number;
    created_at: string;
    ip: string | null;
    source: string;
  }[];
};

export async function consentOverview(session: Session): Promise<ConsentOverviewItem[]> {
  const versions = await currentConsentVersions();
  const db = await getDb();
  const history = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{
      consent_type: ConsentType;
      granted: boolean;
      version: number;
      created_at: string;
      ip: string | null;
      source: string;
    }>(
      `select c.consent_type, c.granted, v.version, c.created_at, host(c.ip) as ip, c.source
         from public.consents c join public.consent_versions v on v.id = c.consent_version_id
        where c.profile_id = $1 order by c.created_at desc`,
      [session.userId],
    ),
  );
  return CONSENT_TYPES.map((type) => {
    const own = history.filter((h) => h.consent_type === type);
    const latest = own[0];
    return {
      type,
      version: versions[type],
      granted: latest?.granted ?? false,
      decidedAt: latest?.created_at ?? null,
      decidedVersion: latest?.version ?? null,
      history: own,
    };
  });
}

/**
 * Zapíše udělení/odvolání souhlasu. Zápis dělá server (klient do tabulky nesmí),
 * až po ověření session. Odvolání souhlasu se zpracováním = žádost o výmaz.
 */
export async function recordConsent(
  session: Session,
  input: {
    type: ConsentType;
    granted: boolean;
    ip: string | null;
    userAgent: string | null;
    source: "moje_data" | "predani" | "registrace";
  },
) {
  const versions = await currentConsentVersions();
  const version = versions[input.type];
  if (!version) throw new Error("Text souhlasu není publikovaný");
  const db = await getDb();
  await db.asSystem(async (sql) => {
    await sql.query(
      `insert into public.consents (profile_id, consent_version_id, granted, ip, user_agent, source)
       values ($1, $2, $3, $4::inet, $5, $6)`,
      [session.userId, version.id, input.granted, input.ip, input.userAgent, input.source],
    );
    await sql.query(
      `insert into public.audit_log (actor_id, actor_role, action, entity_type, entity_id, metadata, ip)
       values ($1, $2, $3, 'consents', $1, $4::jsonb, $5::inet)`,
      [
        session.userId,
        session.role,
        input.granted ? "consent.grant" : "consent.revoke",
        JSON.stringify({ type: input.type, version: version.version }),
        input.ip,
      ],
    );
  });
}
