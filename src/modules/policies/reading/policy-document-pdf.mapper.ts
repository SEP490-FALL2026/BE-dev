import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PageSizes, type PDFFont } from 'pdf-lib';
import { loadNotoSans } from '../../../infrastructure/pdf/pdf-font';
import { renderPolicyMarkdown, type PolicyDocumentInput } from './policy-document.policy';

const MARGIN = 48;

function plainText(text: string): string {
  return text.replace(
    /\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|[*_]/gu,
    (_match: string, label: string | undefined, url: string | undefined, code: string | undefined) =>
      code ?? (label === undefined ? '' : `${label.replace(/[*_]/gu, '')} (${url})`),
  );
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  // Repeated candidates need not repeat expensive font shaping within the same paragraph.
  const widths = new Map<string, number>();
  const widthOf = (value: string): number => {
    const measured = widths.get(value) ?? font.widthOfTextAtSize(value, size);
    widths.set(value, measured);

    return measured;
  };
  let line = '';
  for (const word of text.split(/\s+/u)) {
    const next = line ? `${line} ${word}` : word;
    if (widthOf(next) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (line && widthOf(line + character) > width) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  if (line) lines.push(line);

  return lines;
}

export async function renderPolicyPdf(detail: PolicyDocumentInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  // Keep precomposed Vietnamese glyphs searchable, as the seed PDF renderer does.
  const font = await pdf.embedFont(loadNotoSans(), { subset: true, features: { ccmp: false } });
  pdf.setTitle(`${detail.code} (v${detail.versionNumber}) — ${detail.title}`);
  const [width, height] = PageSizes.A4;
  let page = pdf.addPage(PageSizes.A4);
  let y = height - MARGIN;

  for (const raw of renderPolicyMarkdown(detail).split(/\r?\n/u)) {
    if (raw.trim() === '') {
      y -= 8;
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/u.exec(raw);
    const size = heading ? (heading[1].length === 1 ? 18 : 14) : 11;
    const text = plainText(heading ? heading[2] : raw);
    for (const line of wrap(text, font, size, width - 2 * MARGIN)) {
      if (y - size < MARGIN) {
        page = pdf.addPage(PageSizes.A4);
        y = height - MARGIN;
      }
      page.drawText(line, { x: MARGIN, y: y - size, size, font });
      y -= size * 1.4;
    }
  }

  const pages = pdf.getPages();
  pages.forEach((sheet, index) => {
    const number = `${index + 1} / ${pages.length}`;
    sheet.drawText(number, {
      x: (width - font.widthOfTextAtSize(number, 9)) / 2,
      y: MARGIN / 2,
      size: 9,
      font,
    });
  });

  return pdf.save();
}
