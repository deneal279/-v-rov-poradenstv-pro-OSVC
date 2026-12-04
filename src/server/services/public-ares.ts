import "server-only";
import { fetchAresSubject } from "../registries/ares";
import { registryDeps } from "../registries/deps";
import { cachedCheck } from "../registries/http";
import { toPublicCompany, type PublicCompanyLookup } from "@/lib/registry/public-company";

/**
 * Vyhledání firmy v ARES pro veřejnou kalkulačku. Stejný klient, cache (24 h, výpadek 5 min),
 * limity odchozích dotazů a monitoring jako v průvodci. Vrací jen veřejný výřez.
 */
export async function lookupPublicCompany(ico: string): Promise<PublicCompanyLookup> {
  const deps = registryDeps();
  const outcome = await cachedCheck(deps, "ares", ico, () => fetchAresSubject(deps, ico));
  if (outcome.status === "ok") return { status: "ok", company: toPublicCompany(outcome.data) };
  if (outcome.status === "not_found") return { status: "not_found" };
  return { status: "unavailable" };
}
