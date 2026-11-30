import "server-only";
import { join } from "node:path";
import { Font } from "@react-pdf/renderer";

export const FONT_DIR = join(process.cwd(), "assets/fonts");
let registered = false;

/** Manrope (OFL) – stejné písmo jako aplikace, statické řezy s plnou češtinou. */
export function registerPdfFonts() {
  if (registered) return;
  Font.register({
    family: "Manrope",
    fonts: [
      { src: join(FONT_DIR, "Manrope-Regular.ttf"), fontWeight: 400 },
      { src: join(FONT_DIR, "Manrope-SemiBold.ttf"), fontWeight: 600 },
      { src: join(FONT_DIR, "Manrope-Bold.ttf"), fontWeight: 700 },
    ],
  });
  // Bez dělení slov (české dělení by react-pdf dělal špatně).
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}
