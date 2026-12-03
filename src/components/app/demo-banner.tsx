import Link from "next/link";
import { isDemo } from "@/server/config";

/** Upozornění, že běží demo se smyšlenými daty. */
export function DemoBanner() {
  if (!isDemo && process.env.APP_ENV === "staging")
    return (
      <div className="bg-info-50 px-4 py-2 text-center text-sm text-info-700">
        <strong>Staging:</strong> testovací prostředí – nepoužívejte skutečné doklady.
      </div>
    );
  if (!isDemo) return null;
  return (
    <div className="bg-warning-50 px-4 py-1.5 text-center text-xs text-warning-700 sm:py-2 sm:text-sm">
      <strong>Demo:</strong>{" "}
      <span className="sm:hidden">smyšlená data, nenahrávejte skutečné doklady.</span>
      <span className="hidden sm:inline">
        všechna data jsou smyšlená a po restartu serveru se smažou. Nenahrávejte skutečné doklady.
      </span>{" "}
      <Link href="/prihlaseni" className="font-semibold underline underline-offset-2">
        Demo účty
      </Link>
      {" · "}
      <Link href="/demo/posta" className="font-semibold underline underline-offset-2">
        Demo pošta
      </Link>
    </div>
  );
}
