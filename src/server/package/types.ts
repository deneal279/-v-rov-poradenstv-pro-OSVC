import type { AnalysisInput, AnalysisResult } from "@/lib/analysis";
import type { EsgAnswers } from "@/lib/esg/questions";
import type { RepaymentYear } from "@/lib/package/cashflow";

export type PackageAttachment = {
  no: number;
  title: string;
  docType: string;
  period: string | null;
  filename: string;
  pages: number;
  startPage: number;
};

export type PackageData = {
  version: number;
  generatedAt: string;
  company: {
    name: string;
    ico: string;
    dic: string | null;
    legalForm: string;
    address: string | null;
    foundedOn: string | null;
    isNaturalPerson: boolean;
    nace: string[];
  };
  request: { purposeLabel: string; amount: number | null; description: string | null };
  texts: { companySummary: string; purposeText: string };
  analysis: { result: AnalysisResult; input: AnalysisInput; rulesVersion: number | null };
  usage: Array<{ item: string; amount: number }>;
  plan: {
    years: RepaymentYear[];
    amount: number;
    termMonths: number;
    annualRate: number;
    ebitda: number;
    existingMonthly: number;
  } | null;
  esg: { answers: EsgAnswers; complete: boolean } | null;
  attachments: PackageAttachment[];
};

export const SECTION_KEYS = ["firma", "ucel", "cashflow", "ukazatele", "esg", "prilohy"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
export type PageMap = Partial<Record<SectionKey, number>>;
