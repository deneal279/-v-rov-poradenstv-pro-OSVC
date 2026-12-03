import { z } from "zod";
import { isValidIco } from "@/lib/ico";
import { COLLATERAL_OPTIONS, LOAN_PURPOSES, OSVC_MODES } from "./config";

const MAX_AMOUNT = 10_000_000_000;

const money = (requiredMessage: string) =>
  z
    .number({ error: requiredMessage })
    .int("Zadejte celé koruny.")
    .min(0, "Částka nemůže být záporná.")
    .max(MAX_AMOUNT, "Tahle částka je mimo rozsah kalkulačky.");

const optionalMoney = z
  .number()
  .int("Zadejte celé koruny.")
  .min(0, "Částka nemůže být záporná.")
  .max(MAX_AMOUNT, "Tahle částka je mimo rozsah kalkulačky.")
  .nullable()
  .optional();

/** Nepovinná zpřesnění – prázdné pole = nepoužito (výsledek se počítá jako dřív). */
export const refinementSchema = z.object({
  foundedYear: z
    .number()
    .int("Zadejte rok, například 2019.")
    .min(1950, "Zadejte rok, například 2019.")
    .refine((year) => year <= new Date().getFullYear(), {
      message: "Rok nemůže být v budoucnosti.",
    })
    .nullable()
    .optional(),
  depreciation: optionalMoney,
  osvcMode: z.union([z.enum(OSVC_MODES), z.literal("")]).optional(),
  ownFunds: optionalMoney,
  collateral: z.union([z.enum(COLLATERAL_OPTIONS), z.literal("")]).optional(),
  previousTurnover: optionalMoney,
});

export type Refinement = z.infer<typeof refinementSchema>;

/** Vstupy kalkulačky – sdílené pro formulář i výpočet. */
export const calculatorInputSchema = z
  .object({
    ico: z
      .string()
      .trim()
      .refine((value) => value === "" || isValidIco(value), {
        message: "Tohle IČO neexistuje. Zkontrolujte ho, nebo pole nechte prázdné.",
      }),
    turnover: money("Zadejte roční obrat.").min(1, "Zadejte roční obrat."),
    profit: money("Zadejte zisk nebo základ daně. Pokud jste byli ve ztrátě, zadejte 0."),
    monthlyPayments: money("Zadejte současné měsíční splátky, nebo 0."),
    purpose: z.enum(LOAN_PURPOSES, { error: "Vyberte, na co peníze potřebujete." }),
    refine: refinementSchema.optional(),
  })
  .refine((input) => input.profit <= input.turnover, {
    path: ["profit"],
    message: "Zisk nemůže být vyšší než obrat. Zkontrolujte prosím obě čísla.",
  });

export type CalculatorInput = z.infer<typeof calculatorInputSchema>;
