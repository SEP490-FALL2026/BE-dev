import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { invoiceParsedV2Schema } from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { invoiceLocale } from '../../src/modules/ai-assist/invoice-reading/invoice-reading-run.service';
import { emptyInvoice, mapInvoice } from '../../src/modules/ai-assist/invoice-reading/invoice-span.policy';

const headerCells = ['vendorInvoiceNumber', 'issuedOn', 'currency', 'subtotal', 'taxTotal', 'total'] as const;
const lineCells = ['description', 'quantity', 'unitPrice', 'amount', 'period'] as const;
const taxCells = ['label', 'rate', 'amount'] as const;
const taxCases = ['EV-01', 'EV-02', 'EV-06', 'EV-08', 'EV-12', 'EV-13'];
const expectedCases = Array.from({ length: 17 }, (_, index) => `EV-${String(index + 1).padStart(2, '0')}`);
const textSourceSchema = z.enum(['PDF_TEXT', 'OCR']);
const rowSchema = z.object({
  case: z.string(),
  status: z.number().int(),
  seconds: z.number().finite().nonnegative(),
  answer: z.object({
    parseStatus: z.string().optional(),
    parsed: invoiceParsedV2Schema.nullish(),
    textSource: textSourceSchema.default('PDF_TEXT'),
  }),
});
type Row = z.output<typeof rowSchema>;
type Mapped = ReturnType<typeof mapInvoice>;
type Field = Mapped['fields']['vendorInvoiceNumber'];
type Difference = { case: string; cell: string; answer: Field | null; oracle: Field | null };

function cellsOf(mapped: Mapped): Map<string, Field | undefined> {
  const cells = new Map<string, Field | undefined>();
  for (const name of headerCells) cells.set(`header.${name}`, mapped.fields[name]);
  mapped.lines.forEach((line, index) => {
    for (const name of lineCells) cells.set(`lines[${index}].${name}`, line[name]);
  });
  mapped.taxLines?.forEach((line, index) => {
    for (const name of taxCells) cells.set(`taxLines[${index}].${name}`, line[name]);
  });
  return cells;
}

function outsideSpansOf(parsed: z.output<typeof invoiceParsedV2Schema>) {
  const spans: { cell: string; text: string }[] = [];
  const add = (cell: string, span: { text: string } | null) => {
    if (span && !parsed.sourceText.includes(span.text)) spans.push({ cell, text: span.text });
  };
  for (const name of [...headerCells, 'sellerName'] as const) add(`header.${name}`, parsed.header[name]);
  parsed.lines.forEach((line, index) => {
    for (const name of lineCells) add(`lines[${index}].${name}`, line[name]);
  });
  const taxLines = 'taxLines' in parsed.header ? parsed.header.taxLines : [];
  taxLines.forEach((line, index) => {
    for (const name of taxCells) add(`taxLines[${index}].${name}`, line[name]);
  });
  return spans;
}

function taxValuesOf(mapped: Mapped) {
  return (mapped.taxLines ?? []).map((line) => taxCells.map((name) => line[name].value));
}

function main() {
  const args = process.argv.slice(2);
  const selfScore = args.includes('--self-score');
  const paths = args.filter((arg) => arg !== '--self-score');
  if (paths.length > 1 || paths.some((arg) => arg.startsWith('--')) || (!selfScore && paths.length !== 1)) {
    throw new Error('Usage: pnpm exec ts-node scripts/dev/score-invoice-eval.ts [--self-score] [cases.jsonl]');
  }
  const samples = z
    .array(
      z.object({
        id: z.string(),
        locale: z.enum(['vi', 'en']),
        textSource: textSourceSchema,
        parsed: invoiceParsedV2Schema,
      }),
    )
    .parse(JSON.parse(readFileSync('test/fixtures/invoice-samples/samples.json', 'utf8')));
  const samplesById = new Map(samples.map((sample) => [sample.id, sample]));
  const meta: Record<string, unknown> = {};
  const rows: Row[] = [];
  if (paths.length) {
    const lines = readFileSync(paths[0], 'utf8')
      .replace(/^\uFEFF/u, '')
      .split(/\r?\n/u)
      .filter((line) => line.trim());
    lines.forEach((line, index) => {
      const input: unknown = JSON.parse(line);
      if (index === 0 && typeof input === 'object' && input !== null && 'meta' in input) {
        Object.assign(meta, z.record(z.string(), z.unknown()).parse(input.meta));
      } else rows.push(rowSchema.parse(input));
    });
  } else {
    rows.push(
      ...samples.map((sample) => ({
        case: sample.id,
        status: 200,
        seconds: 0,
        answer: { parseStatus: 'OK', parsed: sample.parsed, textSource: sample.textSource },
      })),
    );
  }

  const verifiedWrong: Difference[] = [];
  const downgradedCorrect: Difference[] = [];
  const droppedByLocale: { case: string; expected: string; actual: string }[] = [];
  const outsideSpans: { case: string; cell: string; text: string }[] = [];
  const seen = new Set<string>();
  const invalidCases: string[] = [];
  let http200ParseOk = 0;
  let oracleVerified = 0;
  let correctVerified = 0;
  const cases = rows.map((row) => {
    const sample = samplesById.get(row.case);
    if (!sample || seen.has(row.case)) {
      invalidCases.push(row.case);
      return { case: row.case, error: sample ? 'DUPLICATE_CASE' : 'UNKNOWN_CASE' };
    }
    seen.add(row.case);
    const answer = selfScore ? { ...row.answer, parsed: sample.parsed, parseStatus: 'OK' } : row.answer;
    const oracle = mapInvoice(sample.parsed, sample.locale, '2026-12-15', answer.textSource);
    const usable = row.status === 200 && answer.parseStatus === 'OK' && !!answer.parsed;
    if (usable) http200ParseOk++;
    let mapped = emptyInvoice();
    let dropped = false;
    if (usable && answer.parsed) {
      outsideSpans.push(...outsideSpansOf(answer.parsed).map((span) => ({ case: row.case, ...span })));
      const locale = invoiceLocale(answer.parsed);
      dropped = locale !== sample.locale;
      if (dropped) droppedByLocale.push({ case: row.case, expected: sample.locale, actual: locale });
      else mapped = mapInvoice(answer.parsed, sample.locale, '2026-12-15', answer.textSource);
    }
    const expected = cellsOf(oracle);
    const actual = cellsOf(mapped);
    const wrong: Difference[] = [];
    const downgraded: Difference[] = [];
    let caseOracleVerified = 0;
    let caseCorrectVerified = 0;
    for (const cell of new Set([...expected.keys(), ...actual.keys()])) {
      const want = expected.get(cell) ?? null;
      const got = actual.get(cell) ?? null;
      if (want?.status === 'MANUAL_ONLY' || got?.status === 'MANUAL_ONLY') continue;
      const same = (want?.value ?? null) === (got?.value ?? null);
      const difference = { case: row.case, cell, answer: got, oracle: want };
      if (got?.status === 'VERIFIED' && !same) wrong.push(difference);
      if (want?.status === 'VERIFIED') {
        caseOracleVerified++;
        if (got?.status === 'VERIFIED' && same) caseCorrectVerified++;
        else if (same) downgraded.push(difference);
      }
    }
    oracleVerified += caseOracleVerified;
    correctVerified += caseCorrectVerified;
    verifiedWrong.push(...wrong);
    downgradedCorrect.push(...downgraded);
    const taxLinesCorrect = taxCases.includes(row.case)
      ? usable && !dropped && JSON.stringify(taxValuesOf(mapped)) === JSON.stringify(taxValuesOf(oracle))
      : null;
    return {
      case: row.case,
      status: row.status,
      parseStatus: answer.parseStatus ?? null,
      seconds: row.seconds,
      verifiedWrong: wrong.length,
      downgradedCorrect: downgraded.length,
      oracleVerified: caseOracleVerified,
      correctVerified: caseCorrectVerified,
      taxLinesCorrect,
    };
  });
  const maxSeconds = rows.length ? Math.max(...rows.map((row) => row.seconds)) : null;
  const taxCorrect = cases.filter((row) => 'taxLinesCorrect' in row && row.taxLinesCorrect === true).length;
  const completeCases = rows.length === 17 && invalidCases.length === 0 && expectedCases.every((id) => seen.has(id));
  const passed =
    completeCases &&
    http200ParseOk === 17 &&
    verifiedWrong.length === 0 &&
    downgradedCorrect.length === 0 &&
    droppedByLocale.length === 0 &&
    taxCorrect === 6 &&
    maxSeconds !== null &&
    maxSeconds < 100;
  const report = {
    beGitSha: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    beWorkingTreeDirty:
      execFileSync('git', ['status', '--porcelain'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim() !== '',
    meta,
    selfScore,
    http200ParseOk,
    verifiedWrong: verifiedWrong.length,
    downgradedCorrect: downgradedCorrect.length,
    coverage: { correctVerified, oracleVerified, ratio: oracleVerified ? correctVerified / oracleVerified : null },
    taxLines: { correct: taxCorrect, required: 6 },
    latency: { maxSeconds },
    outsideSpans,
    droppedByLocale,
    differences: { verifiedWrong, downgradedCorrect },
    cases,
    gate: {
      passed,
      expectedCases: 17,
      completeCases,
      invalidCases,
      missingCases: expectedCases.filter((id) => !seen.has(id)),
    },
  };
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = passed ? 0 : 1;
}

try {
  main();
} catch (error) {
  console.log(
    JSON.stringify({ gate: { passed: false }, error: error instanceof Error ? error.message : String(error) }),
  );
  process.exitCode = 1;
}
