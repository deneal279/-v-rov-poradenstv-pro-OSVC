import { unzipSync } from "fflate";
import type { AllowedMime } from "./types";

/**
 * Typ souboru podle OBSAHU (magická čísla), ne podle přípony ani podle typu z prohlížeče.
 */
export type SniffResult = { ok: true; mime: AllowedMime } | { ok: false; reason: string };

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((b, i) => bytes[offset + i] === b);

function looksLikeText(bytes: Uint8Array) {
  const sample = bytes.subarray(0, Math.min(bytes.length, 64 * 1024));
  if (sample.includes(0)) return false;
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(
      sample.length < bytes.length
        ? sample.subarray(0, sample.lastIndexOf(10) + 1 || sample.length)
        : sample,
    );
  } catch {
    // Starší exporty z bank bývají ve windows-1250 – ověříme, že jde o tisknutelné znaky.
    text = new TextDecoder("windows-1250").decode(sample);
  }
  const printable = [...text].filter(
    (c) => c === "\n" || c === "\r" || c === "\t" || c >= " ",
  ).length;
  return printable / Math.max(text.length, 1) > 0.97;
}

export function sniffFileType(bytes: Uint8Array): SniffResult {
  if (bytes.length < 4) return { ok: false, reason: "Soubor je prázdný nebo poškozený." };
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]))
    return { ok: true, mime: "application/pdf" }; // %PDF-
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { ok: true, mime: "image/jpeg" };
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return { ok: true, mime: "image/png" };
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    // ZIP: XLSX musí obsahovat workbook. Jiné ZIPy (DOCX, archivy) odmítneme.
    try {
      const entries = unzipSync(bytes, {
        filter: (f) => f.name === "xl/workbook.xml" || f.name === "[Content_Types].xml",
      });
      if (entries["xl/workbook.xml"])
        return {
          ok: true,
          mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        };
    } catch {
      return { ok: false, reason: "Soubor je poškozený archiv." };
    }
    return {
      ok: false,
      reason: "Tenhle typ souboru neumíme přečíst. Nahrajte PDF, fotku (JPG, PNG), XLSX nebo CSV.",
    };
  }
  // Zakázané binární formáty rozpoznáme explicitně (spustitelné soubory, staré Office).
  if (
    startsWith(bytes, [0x4d, 0x5a]) ||
    startsWith(bytes, [0x7f, 0x45, 0x4c, 0x46]) ||
    startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])
  ) {
    return {
      ok: false,
      reason: "Tenhle typ souboru neumíme přečíst. Nahrajte PDF, fotku (JPG, PNG), XLSX nebo CSV.",
    };
  }
  if (looksLikeText(bytes)) {
    const head = new TextDecoder("utf-8").decode(bytes.subarray(0, 2048)).toLowerCase();
    if (head.includes("<html") || head.includes("<script") || head.includes("<svg")) {
      return {
        ok: false,
        reason: "Webové stránky a obrázky SVG nahrávat nejde. Uložte dokument jako PDF.",
      };
    }
    if (/[;,\t]/.test(head)) return { ok: true, mime: "text/csv" };
  }
  return {
    ok: false,
    reason: "Tenhle typ souboru neumíme přečíst. Nahrajte PDF, fotku (JPG, PNG), XLSX nebo CSV.",
  };
}

/** Počet stran PDF (orientačně, z objektů /Type /Page). */
export function pdfPageCount(bytes: Uint8Array) {
  const text = new TextDecoder("latin1").decode(bytes);
  const matches = text.match(/\/Type\s*\/Page(?!s)/g);
  return matches ? matches.length : null;
}
