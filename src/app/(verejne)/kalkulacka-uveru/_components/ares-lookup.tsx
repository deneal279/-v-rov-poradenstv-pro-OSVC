"use client";

import * as React from "react";
import { Building2, CircleAlert, Search } from "lucide-react";
import { isValidIco } from "@/lib/ico";
import { formatDate } from "@/lib/format";
import type { PublicCompany, PublicCompanyLookup } from "@/lib/registry/public-company";
import { Button } from "@/components/ui/button";
import { SourceBadge } from "@/components/ui/source-badge";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ok"; company: PublicCompany }
  | { status: "not_found" }
  | { status: "unavailable" }
  | { status: "rate_limited" };

/**
 * „Načíst z ARES“ v kalkulačce. IČO odejde na server jen po kliknutí; vrátí se veřejné údaje
 * (název, právní forma, vznik, obec). Obrat a zisk ARES neobsahuje – ty zadává uživatel.
 */
export function AresLookup({
  ico,
  onLoaded,
}: {
  ico: string;
  onLoaded: (company: PublicCompany) => void;
}) {
  const [state, setState] = React.useState<State>({ status: "idle" });
  const [loadedIco, setLoadedIco] = React.useState<string | null>(null);
  const valid = ico.length === 8 && isValidIco(ico);
  // Změna IČO = starý výsledek už neplatí (úprava stavu během renderu, bez efektu).
  if (loadedIco !== null && loadedIco !== ico) {
    setLoadedIco(null);
    setState({ status: "idle" });
  }

  async function load() {
    setState({ status: "loading" });
    setLoadedIco(ico);
    try {
      const res = await fetch(`/api/ares/${ico}`);
      if (res.status === 429) return setState({ status: "rate_limited" });
      if (!res.ok) return setState({ status: "unavailable" });
      const data = (await res.json()) as PublicCompanyLookup;
      if (data.status === "ok") {
        setState({ status: "ok", company: data.company });
        onLoaded(data.company);
      } else setState({ status: data.status });
    } catch {
      setState({ status: "unavailable" });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {state.status !== "ok" ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-full sm:w-fit"
          disabled={!valid}
          loading={state.status === "loading"}
          loadingLabel="Hledáme v ARES…"
          onClick={() => void load()}
        >
          <Search aria-hidden /> Načíst údaje z ARES
        </Button>
      ) : null}

      <div aria-live="polite">
        {state.status === "ok" ? (
          <div
            data-testid="ares-firma"
            className="flex gap-3 rounded-lg border border-petrol-200 bg-primary-soft/60 p-4"
          >
            <Building2 aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-bold text-foreground">{state.company.name}</p>
              <p className="text-sm text-neutral-700">
                {state.company.legalForm}
                {state.company.city ? ` · ${state.company.city}` : ""}
                {state.company.foundedOn ? ` · vznik ${formatDate(state.company.foundedOn)}` : ""}
              </p>
              {state.company.dissolved ? (
                <p className="flex items-center gap-1.5 text-sm font-semibold text-error-700">
                  <CircleAlert aria-hidden className="size-4" /> Podle ARES subjekt zanikl.
                  Zkontrolujte IČO.
                </p>
              ) : (
                <p className="text-sm text-neutral-700">
                  {state.company.foundedOn ? "Rok zahájení jsme doplnili do zpřesnění. " : ""}
                  {state.company.isOsvc ? "Jako OSVČ v zpřesnění ještě vyberte, jak daníte. " : ""}
                  Obrat a zisk v ARES nejsou – zadejte je níže.
                </p>
              )}
              <SourceBadge source="registry" detail="ARES" />
            </div>
          </div>
        ) : state.status === "not_found" ? (
          <p className="text-sm text-neutral-800">
            Toto IČO jsme v ARES nenašli. Zkontrolujte ho, nebo pokračujte bez něj.
          </p>
        ) : state.status === "unavailable" ? (
          <p className="text-sm text-neutral-800">
            ARES teď neodpovídá. Nevadí – kalkulačka funguje i bez něj.
          </p>
        ) : state.status === "rate_limited" ? (
          <p className="text-sm text-neutral-800">
            Příliš mnoho vyhledávání za krátkou dobu. Zkuste to za chvíli, nebo pokračujte bez ARES.
          </p>
        ) : null}
      </div>
    </div>
  );
}
