import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Spojí Tailwind třídy a vyřeší konflikty (shadcn konvence). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
