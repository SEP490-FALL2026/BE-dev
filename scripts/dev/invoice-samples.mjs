import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PDFDict, PDFDocument, PDFName, PDFString, StandardFonts } from 'pdf-lib';

const MARKER_PREFIX = 'SLM-SIM-INVOICE:v1:';

function writeMarker(doc, payload) {
  const { context } = doc;
  let info = context.lookupMaybe(context.trailerInfo.Info, PDFDict);
  if (!info) {
    info = context.obj({});
    context.trailerInfo.Info = context.register(info);
  }
  const encoded = MARKER_PREFIX + Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  info.set(PDFName.of('Keywords'), PDFString.of(encoded));
}

function toAscii(line) {
  return line.replace(/[^\x20-\x7e]/g, ' ');
}

async function main() {
  const outDir = resolve(process.argv[2] ?? 'tmp/invoice-samples');
  mkdirSync(outDir, { recursive: true });
  const samples = JSON.parse(readFileSync(resolve('test/fixtures/invoice-samples/samples.json'), 'utf8'));

  for (const sample of samples) {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const lines = [`${sample.id} - ${sample.vendor} (${sample.description})`, '', ...String(sample.text).split('\n')];
    let y = 790;
    for (const line of lines) {
      page.drawText(toAscii(line).slice(0, 95), { x: 40, y, size: 11, font });
      y -= 16;
      if (y < 40) break;
    }
    writeMarker(doc, { outcome: 'OK', parsed: sample.parsed });
    const bytes = await doc.save({ useObjectStreams: false });
    writeFileSync(join(outDir, `${sample.id}.pdf`), bytes);
  }
  console.log(`Exported ${samples.length} invoice sample PDFs to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
