import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { PackageFacts } from "@/lib/package/texts";
import type { Usage } from "../extraction/pricing";

export const PACKAGE_TEXTS_PROMPT = `Připravuješ NÁVRH dvou krátkých textů do podkladů k žádosti o podnikatelský úvěr. Majitel firmy je pak sám upraví.

Dostaneš JSON s fakty o firmě (z veřejného registru, potvrzených dokumentů a zadání firmy).

Závazná pravidla:
- Piš česky, věcně a profesionálně, v 1. osobě množného čísla za firmu („Jsme…“, „Úvěr použijeme…“). Bez marketingových superlativů.
- Používej JEN fakta z JSONu. Nic nevymýšlej: žádné zákazníky, počty zaměstnanců, certifikace, historii, plány ani čísla, která v JSONu nejsou.
- Čísla přebírej přesně ve stejném tvaru, jak jsou v JSONu. Nic nepočítej.
- Kde by se hodila informace, kterou nemáš, vlož výzvu v hranatých závorkách, např. „[Doplňte: hlavní zákazníci a počet zaměstnanců.]“.
- Neslibuj schválení ani podmínky úvěru a nejmenuj žádnou banku.
- companySummary: 3–5 vět – kdo jsme, co děláme, jak dlouho, klíčová čísla.
- purposeText: 3–5 vět – na co úvěr použijeme, co pořizujeme, jak budeme splácet.`;

const schema = z.object({ companySummary: z.string(), purposeText: z.string() });

export async function generatePackageTexts(
  apiKey: string,
  facts: PackageFacts,
  retryNote?: string,
) {
  const client = new Anthropic({ apiKey, maxRetries: 2, timeout: 60_000 });
  let usage: Usage | null = null;
  try {
    const response = await client.beta.messages.parse({
      model: process.env.EXPLANATION_MODEL ?? "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: PACKAGE_TEXTS_PROMPT, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "low", format: zodOutputFormat(schema) },
      messages: [
        {
          role: "user",
          content: `Fakta:\n${JSON.stringify(facts, null, 2)}${retryNote ? `\n\nPředchozí návrh neprošel kontrolou: ${retryNote}. Oprav to.` : ""}`,
        },
      ],
    });
    usage = {
      model: response.model,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      cacheCreationInputTokens: response.usage.cache_creation_input_tokens ?? 0,
      cacheReadInputTokens: response.usage.cache_read_input_tokens ?? 0,
    };
    if (response.stop_reason === "refusal")
      return { ok: false as const, outcome: "refusal" as const, usage };
    if (!response.parsed_output)
      return { ok: false as const, outcome: "invalid_output" as const, usage };
    return { ok: true as const, usage, ...response.parsed_output };
  } catch {
    return { ok: false as const, outcome: "error" as const, usage };
  }
}
