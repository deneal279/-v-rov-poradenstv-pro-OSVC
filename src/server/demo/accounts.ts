import "server-only";

/** SMYŠLENÉ demo účty. Hesla a TOTP tajemství jsou veřejná – jen pro ukázku, nikdy v produkci. */
export const DEMO_PASSWORD = "Demo1234!";

export const DEMO_IDS = {
  advisoryOrg: "e0000000-0000-4000-8000-0000000000d1",
  petr: "a0000000-0000-4000-8000-0000000000d1",
  tomas: "a0000000-0000-4000-8000-0000000000d2",
  jana: "a0000000-0000-4000-8000-0000000000d3",
  martina: "a0000000-0000-4000-8000-0000000000d4",
  lucie: "c0000000-0000-4000-8000-0000000000d1",
  jan: "c0000000-0000-4000-8000-0000000000d2",
  admin: "d0000000-0000-4000-8000-0000000000d1",
} as const;

export type DemoAccount = {
  id: string;
  email: string;
  name: string;
  role: "firma" | "poradce" | "admin";
  description: string;
  totpSecret?: string;
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: DEMO_IDS.jana,
    email: "jana.mala@demo.cz",
    name: "Jana Malá",
    role: "firma",
    description: "Nová firma bez IČO – projde krokem IČO",
  },
  {
    id: DEMO_IDS.petr,
    email: "petr.novak@demo.cz",
    name: "Petr Novák",
    role: "firma",
    description: "Strojírna Novák s.r.o. – případ předaný poradkyni Lucii",
  },
  {
    id: DEMO_IDS.tomas,
    email: "tomas.dvorak@demo.cz",
    name: "Tomáš Dvořák",
    role: "firma",
    description: "OSVČ instalatér – sbírá podklady, bez poradce",
  },
  {
    id: DEMO_IDS.martina,
    email: "martina.svobodova@demo.cz",
    name: "Martina Svobodová",
    role: "firma",
    description: "Pekárna Svoboda s.r.o. – podklady potvrzené, rovnou výsledek",
  },
  {
    id: DEMO_IDS.lucie,
    email: "lucie.kralova@demo.cz",
    name: "Lucie Králová",
    role: "poradce",
    description: "Poradkyně s přiřazeným případem",
    totpSecret: "JBSWY3DPEHPK3PXPLUCIEDEMO2FA",
  },
  {
    id: DEMO_IDS.jan,
    email: "jan.horak@demo.cz",
    name: "Jan Horák",
    role: "poradce",
    description: "Poradce bez přiřazených případů – nic nevidí",
    totpSecret: "KRSXG5DFON2GKZLUJANDEMO2FAXY",
  },
  {
    id: DEMO_IDS.admin,
    email: "admin@demo.cz",
    name: "Alena Správcová",
    role: "admin",
    description: "Administrátorka – pozvánky a přiřazení",
    totpSecret: "MFRGGZDFMZTWQ2LKADMINDEMO2FA",
  },
];

/** Aktuální TOTP kód demo účtu (pro panel na přihlášení). */
export async function currentDemoTotp(secret: string) {
  const { totpCode } = await import("../auth/totp");
  return totpCode(secret, Date.now());
}
