import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Usage } from "../extraction/pricing";

export const EXPLANATION_SYSTEM_PROMPT = `Píšeš krátké vysvětlení výsledku úvěrové připravenosti pro majitele malé české firmy nebo OSVČ.

Dostaneš JSON s už vypočtenými čísly a pravidly. Výpočet udělala aplikace, ty ho jen srozumitelně převyprávíš.

Pravidla (závazná):
- Napiš 5 až 8 krátkých vět česky, s vykáním, bez bankovního žargonu. Odborný pojem hned vysvětli.
- Používej JEN čísla z JSONu, a to přesně ve stejném tvaru. Nic nepočítej, nezaokrouhluj, nepřidávej procenta ani sazby.
- Nikdy neslibuj schválení úvěru, výši úvěru ani úrokovou sazbu. Výsledek je orientační odhad, ne nabídka.
- Nedoporučuj ani nejmenuj žádnou konkrétní banku nebo finanční instituci.
- Pokud JSON obsahuje závažné překážky, řekni je klidně a věcně a odkaž na poradce.
- Struktura: celkový výsledek → orientační rozpětí (nebo proč ho nejde odhadnout) → co je dobře → co nejvíc pomůže → vhodný typ financování → že jde o odhad a konečné slovo má poradce a banka.
- Vrať jen pole vět podle schématu.`;

const schema = z.object({ sentences: z.array(z.string()) });

export async function generateExplanation(apiKey: string, facts: unknown, retryNote?: string) {
  const client = new Anthropic({ apiKey, maxRetries: 2, timeout: 60_000 });
  const model = process.env.EXPLANATION_MODEL ?? "claude-opus-5-5";
  let usage: Usage | null = null;
  try {
    const response = await client.beta.messages.parse({
      model,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [
        { type: "text", text: EXPLANATION_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
      ],
      output_config: { effort: "low", format: zodOutputFormat(schema) },
      messages: [
        {
          role: "user",
          content: `Vypočtené podklady:\n${JSON.stringify(facts, null, 2)}${retryNote ? `\n\nPředchozí text neprošel kontrolou: ${retryNote}. Oprav to.` : ""}`,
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
    return { ok: true as const, sentences: response.parsed_output.sentences, usage };
  } catch (error) {
    return {
      ok: false as const,
      outcome: "error" as const,
      usage,
      error: error instanceof Error ? error.name : "error",
    };
  }
}
