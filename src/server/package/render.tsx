import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { renderToBuffer } from "@react-pdf/renderer";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { PackageDocument, TableAttachment } from "./document";
import { FONT_DIR, registerPdfFonts } from "./fonts";
import type { PackageAttachment, PackageData, PageMap } from "./types";

export type AttachmentSource = {
  title: string;
  docType: string;
  period: string | null;
  filename: string;
  mime: string;
  bytes: Uint8Array;
  /** Text pro CSV/XLSX (už převedený). */
  text?: string;
};

const A4: [number, number] = [595.28, 841.89];

async function attachmentPdf(
  a: AttachmentSource,
  font: () => Promise<{ doc: PDFDocument; font: PDFFont }>,
): Promise<PDFDocument> {
  if (a.mime === "application/pdf") {
    try {
      const doc = await PDFDocument.load(a.bytes);
      if (doc.getPageCount() > 0) return doc;
      throw new Error("prázdné PDF");
    } catch {
      const { doc, font: f } = await font();
      const page = doc.addPage(A4);
      page.drawText("Tuto přílohu nešlo vložit (soubor je zaheslovaný nebo poškozený).", {
        x: 50,
        y: 760,
        size: 11,
        font: f,
      });
      page.drawText(`Soubor: ${a.filename} – poradce ho dostane samostatně.`, {
        x: 50,
        y: 740,
        size: 10,
        font: f,
        color: rgb(0.4, 0.45, 0.48),
      });
      return doc;
    }
  }
  if (a.mime === "image/png" || a.mime === "image/jpeg") {
    const doc = await PDFDocument.create();
    const img = a.mime === "image/png" ? await doc.embedPng(a.bytes) : await doc.embedJpg(a.bytes);
    const page = doc.addPage(A4);
    const maxW = A4[0] - 80;
    const maxH = A4[1] - 120;
    const scale = Math.min(maxW / img.width, maxH / img.height, 1.5);
    const w = img.width * scale;
    const h = img.height * scale;
    page.drawImage(img, { x: (A4[0] - w) / 2, y: A4[1] - 70 - h, width: w, height: h });
    return doc;
  }
  const buf = await renderToBuffer(<TableAttachment title={a.filename} text={a.text ?? ""} />);
  return PDFDocument.load(buf);
}

function stamp(
  page: PDFPage,
  font: PDFFont,
  text: string,
  where: "top" | "bottom",
  align: "left" | "right" = "right",
) {
  const size = 7.5;
  const width = font.widthOfTextAtSize(text, size);
  const { width: pw, height: ph } = page.getSize();
  const x = align === "right" ? pw - 40 - width : 40;
  const y = where === "top" ? ph - 22 : 22;
  page.drawRectangle({
    x: x - 4,
    y: y - 3,
    width: width + 8,
    height: size + 6,
    color: rgb(1, 1, 1),
    opacity: 0.9,
  });
  page.drawText(text, { x, y, size, font, color: rgb(0.41, 0.46, 0.48) });
}

/**
 * Sestaví celý balíček: hlavní část (react-pdf) s obsahem a čísly stran, přílohy spojené za ní (pdf-lib),
 * číslování „Strana X z Y“ přes celý soubor a označení příloh.
 */
export async function renderPackagePdf(
  data: Omit<PackageData, "attachments">,
  sources: AttachmentSource[],
) {
  registerPdfFonts();
  const fontBytes = readFileSync(join(FONT_DIR, "Manrope-Regular.ttf"));
  const scratchFont = async () => {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    return { doc, font: await doc.embedFont(fontBytes, { subset: true }) };
  };

  const attachmentDocs: PDFDocument[] = [];
  for (const a of sources) attachmentDocs.push(await attachmentPdf(a, scratchFont));

  // Průchod 1–3: obsah potřebuje čísla stran sekcí i příloh (počet stran hlavní části se může po doplnění obsahu změnit).
  let mainPages = 0;
  let pageMap: PageMap = {};
  let mainBytes: Uint8Array | null = null;
  let attachments: PackageAttachment[] = [];
  for (let pass = 0; pass < 3; pass++) {
    let start = mainPages + 1;
    attachments = sources.map((a, i) => {
      const pages = attachmentDocs[i].getPageCount();
      const item = {
        no: i + 1,
        title: a.title,
        docType: a.docType,
        period: a.period,
        filename: a.filename,
        pages,
        startPage: start,
      };
      start += pages;
      return item;
    });
    const collect: PageMap = {};
    const buf = await renderToBuffer(
      <PackageDocument data={{ ...data, attachments }} pageMap={pageMap} collect={collect} />,
    );
    const count = (await PDFDocument.load(buf)).getPageCount();
    const stable = count === mainPages && JSON.stringify(collect) === JSON.stringify(pageMap);
    mainPages = count;
    pageMap = collect;
    mainBytes = buf;
    if (stable) break;
  }

  const out = await PDFDocument.create();
  out.registerFontkit(fontkit);
  const font = await out.embedFont(fontBytes, { subset: true });
  out.setTitle(`Podklady k úvěru – ${data.company.name} (verze ${data.version})`);
  out.setAuthor(data.company.name);
  out.setCreator("Úvěrová připravenost");
  out.setProducer("Úvěrová připravenost");
  out.setLanguage("cs");
  const main = await PDFDocument.load(mainBytes!);
  for (const p of await out.copyPages(main, main.getPageIndices())) out.addPage(p);
  for (const [i, doc] of attachmentDocs.entries()) {
    const pages = await out.copyPages(doc, doc.getPageIndices());
    pages.forEach((p, j) => {
      out.addPage(p);
      stamp(
        p,
        font,
        `Příloha č. ${i + 1}${j === 0 ? ` – ${attachments[i].title}` : ""}`,
        "top",
        "left",
      );
    });
  }
  const total = out.getPageCount();
  out.getPages().forEach((p, i) => {
    if (i > 0) stamp(p, font, `Strana ${i + 1} z ${total}`, "bottom");
  });
  const bytes = await out.save();
  return { bytes, pageCount: total, attachments, sections: pageMap };
}
