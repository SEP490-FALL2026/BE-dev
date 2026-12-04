import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { invoiceParsedV2Schema } from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { emptyInvoice, mapInvoice } from '../../src/modules/ai-assist/invoice-reading/invoice-span.policy';

const headerCells = ['vendorInvoiceNumber', 'issuedOn', 'currency', 'subtotal', 'taxTotal', 'total'] as const;
const lineCells = ['description', 'quantity', 'unitPrice', 'amount', 'period'] as const;
const taxCells = ['label', 'rate', 'amount'] as const;
const cellName =
  /^(?:header\.(?:vendorInvoiceNumber|issuedOn|currency|subtotal|taxTotal|total)|lines\[(?:0|[1-9]\d*)\]\.(?:description|quantity|unitPrice|amount|period)|taxLines\[(?:0|[1-9]\d*)\]\.(?:label|rate|amount))$/u;
const locale = z.enum(['vi', 'en']);
const truthSchema = z.object({
  version: z.literal(1),
  businessDate: z.iso.date(),
  files: z
    .array(
      z.object({
        file: z.string().min(1),
        case: z.string().min(1),
        locale,
        groups: z.array(z.string().min(1)).min(1),
        blank: z.boolean(),
        review: z.object({ by: z.string().min(1), method: z.string().min(1) }),
        cells: z.record(
          z.string().regex(cellName),
          z.object({ value: z.string().min(1).nullable(), uncertain: z.boolean() }),
        ),
      }),
    )
    .min(1),
});

function validateTruthValues(truth: z.output<typeof truthSchema>) {
  for (const sample of truth.files) {
    for (const [name, cell] of Object.entries(sample.cells)) {
      const value = cell.value;
      if (cell.uncertain || value === null) continue;
      let valid = value.trim() === value;
      if (/\.(?:subtotal|taxTotal|total|quantity|unitPrice|amount|rate)$/u.test(name)) {
        valid = /^-?(?:0|[1-9]\d*)(?:\.\d*[1-9])?$/u.test(value) && value !== '-0';
      } else if (name === 'header.issuedOn') valid = z.iso.date().safeParse(value).success;
      else if (name === 'header.currency') valid = /^[A-Z]{3}$/u.test(value);
      else if (name.endsWith('.period')) valid = /^\d{4}-(?:0[1-9]|1[0-2])$/u.test(value);
      if (!valid) throw new Error('TRUTH_VALUE_NOT_NORMALIZED');
    }
  }
}

const rowSchema = z.object({
  case: z.string().min(1),
  status: z.number().int().min(0).max(599),
  seconds: z.number().finite().nonnegative(),
  locale: locale.optional(),
  answer: z.record(z.string(), z.unknown()),
  error: z.string().optional(),
});
type Mapped = ReturnType<typeof mapInvoice>;
type Field = Mapped['fields']['vendorInvoiceNumber'];
type Row = z.output<typeof rowSchema>;

function cellsOf(mapped: Mapped) {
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

function spanOf(parsed: z.output<typeof invoiceParsedV2Schema> | undefined, cell: string) {
  if (!parsed) return null;
  const indexed = /^(lines|taxLines)\[(\d+)\]\.(\w+)$/u.exec(cell);
  if (indexed?.[1] === 'lines') {
    return parsed.lines[Number(indexed[2])]?.[indexed[3] as (typeof lineCells)[number]] ?? null;
  }
  if (indexed?.[1] === 'taxLines') {
    const taxes = 'taxLines' in parsed.header ? parsed.header.taxLines : [];
    return taxes[Number(indexed[2])]?.[indexed[3] as (typeof taxCells)[number]] ?? null;
  }
  return parsed.header[cell.slice(7) as (typeof headerCells)[number]] ?? null;
}

function scoreCase(sample: z.output<typeof truthSchema>['files'][number], row: Row | undefined, businessDate: string) {
  const parsed = invoiceParsedV2Schema.safeParse(row?.answer.parsed);
  const textSource = z.enum(['PDF_TEXT', 'OCR']).safeParse(row?.answer.textSource);
  const skipped = row?.error === 'SKIPPED_UPLOAD_NOT_ALLOWED';
  const httpError = !!row && !skipped && row.status !== 200;
  const usable = !!row && row.status === 200 && row.answer.parseStatus === 'OK' && parsed.success && textSource.success;
  const parseError = !!row && !skipped && row.status === 200 && !usable;
  const mapped = usable ? mapInvoice(parsed.data, sample.locale, businessDate, textSource.data) : emptyInvoice();
  const rawTaxLines = parsed.success && 'taxLines' in parsed.data.header ? parsed.data.header.taxLines : [];
  const actual = cellsOf(mapped);
  const cells = [...new Set([...Object.keys(sample.cells), ...actual.keys()])].map((cell) => {
    const want = sample.cells[cell];
    const got = usable ? (actual.get(cell) ?? null) : null;
    const known = !!want && !want.uncertain;
    const correct = known && usable && want.value === (got?.value ?? null);
    const verifiedWrong = got?.status === 'VERIFIED' && (sample.blank || (known && !correct));
    const downgradedCorrect =
      correct && want.value !== null && got !== null && got.status !== 'VERIFIED' && got.reason !== 'OCR';
    const taxRowRemoved = cell.startsWith('taxLines[') && rawTaxLines.length !== (mapped.taxLines?.length ?? 0);
    const rawSpanCandidates = taxRowRemoved
      ? rawTaxLines.map((_, index) => {
          const rawCell = cell.replace(/\[\d+\]/u, `[${index}]`);
          return { cell: rawCell, span: spanOf(parsed.success ? parsed.data : undefined, rawCell) };
        })
      : [];
    const span = taxRowRemoved ? null : spanOf(parsed.success ? parsed.data : undefined, cell);
    return {
      cell,
      truth: want ?? null,
      answer: got,
      known,
      correct,
      verifiedWrong,
      downgradedCorrect,
      unscoredVerified: !sample.blank && !known && got?.status === 'VERIFIED',
      ...(verifiedWrong
        ? {
            span,
            ...(taxRowRemoved ? { spanUnavailableReason: 'AGGREGATE_TAX_ROW_REMOVED', rawSpanCandidates } : {}),
            sourceLines: parsed.success
              ? parsed.data.sourceText
                  .split(/\r?\n/u)
                  .filter((line) =>
                    span
                      ? line.includes(span.text)
                      : rawSpanCandidates.some((candidate) => candidate.span && line.includes(candidate.span.text)),
                  )
              : [],
          }
        : {}),
    };
  });
  return {
    case: sample.case,
    file: sample.file,
    locale: sample.locale,
    groups: [...new Set(sample.groups)],
    blank: sample.blank,
    status: row?.status ?? null,
    seconds: row?.seconds ?? null,
    parseStatus: row?.answer.parseStatus ?? null,
    promptVersion: row?.answer.promptVersion ?? null,
    textSource: textSource.success ? textSource.data : null,
    error: !row
      ? 'MISSING_CASE'
      : skipped
        ? 'SKIPPED_UPLOAD_NOT_ALLOWED'
        : httpError
          ? 'HTTP_ERROR'
          : parseError
            ? 'PARSE_ERROR'
            : null,
    usable,
    skipped,
    httpError,
    parseError,
    cells,
  };
}

type Case = ReturnType<typeof scoreCase>;

function summarize(cases: Case[]) {
  const cells = cases.flatMap((entry) => entry.cells);
  const knownCells = cells.filter((cell) => cell.known).length;
  const correctCells = cells.filter((cell) => cell.correct).length;
  const answeredKnownCells = cases
    .filter((entry) => entry.usable)
    .flatMap((entry) => entry.cells)
    .filter((cell) => cell.known).length;
  const seconds = cases
    .filter((entry) => entry.seconds !== null && !entry.skipped)
    .map((entry) => entry.seconds!)
    .sort((a, b) => a - b);
  const middle = Math.floor(seconds.length / 2);
  const p50Seconds = seconds.length
    ? seconds.length % 2
      ? seconds[middle]
      : (seconds[middle - 1] + seconds[middle]) / 2
    : null;
  return {
    cases: cases.length,
    usableCases: cases.filter((entry) => entry.usable).length,
    knownCells,
    knownValueCells: cells.filter((cell) => cell.known && cell.truth?.value !== null).length,
    knownAbsenceCells: cells.filter((cell) => cell.known && cell.truth?.value === null).length,
    answeredKnownCells,
    correctCells,
    accuracy: knownCells ? correctCells / knownCells : null,
    answeredAccuracy: answeredKnownCells ? correctCells / answeredKnownCells : null,
    uncertainCells: cells.filter((cell) => cell.truth?.uncertain).length,
    unannotatedCells: cells.filter((cell) => cell.truth === null).length,
    verifiedWrong: cells.filter((cell) => cell.verifiedWrong).length,
    downgradedCorrect: cells.filter((cell) => cell.downgradedCorrect).length,
    unscoredVerified: cells.filter((cell) => cell.unscoredVerified).length,
    httpErrors: cases.filter((entry) => entry.httpError).length,
    parseErrors: cases.filter((entry) => entry.parseError).length,
    skipped: cases.filter((entry) => entry.skipped).length,
    missing: cases.filter((entry) => entry.status === null).length,
    p50Seconds,
    maxSeconds: seconds.length ? seconds[seconds.length - 1] : null,
    textSource: {
      PDF_TEXT: cases.filter((entry) => entry.textSource === 'PDF_TEXT').length,
      OCR: cases.filter((entry) => entry.textSource === 'OCR').length,
      unknown: cases.filter((entry) => entry.textSource === null).length,
    },
  };
}

function main() {
  const paths = process.argv.slice(2);
  if (paths.length !== 2 || paths.some((path) => path.startsWith('--'))) throw new Error('INVALID_ARGUMENTS');
  const truth = truthSchema.parse(JSON.parse(readFileSync(paths[1], 'utf8').replace(/^\uFEFF/u, '')));
  validateTruthValues(truth);
  if (
    new Set(truth.files.map((file) => file.case)).size !== truth.files.length ||
    new Set(truth.files.map((file) => file.file)).size !== truth.files.length
  )
    throw new Error('DUPLICATE_TRUTH');
  const rows: Row[] = [];
  let meta: Record<string, unknown> = {};
  readFileSync(paths[0], 'utf8')
    .replace(/^\uFEFF/u, '')
    .split(/\r?\n/u)
    .filter((line) => line.trim())
    .forEach((line, index) => {
      const input: unknown = JSON.parse(line);
      if (index === 0 && input && typeof input === 'object' && 'meta' in input) {
        meta = z.record(z.string(), z.unknown()).parse(input.meta);
      } else rows.push(rowSchema.parse(input));
    });
  const knownCases = new Set(truth.files.map((file) => file.case));
  const byCase = new Map<string, Row>();
  const invalidCases: { case: string; error: string }[] = [];
  for (const row of rows) {
    if (!knownCases.has(row.case)) invalidCases.push({ case: row.case, error: 'UNKNOWN_CASE' });
    else if (byCase.has(row.case)) invalidCases.push({ case: row.case, error: 'DUPLICATE_CASE' });
    else byCase.set(row.case, row);
  }
  const missingCases = truth.files.filter((file) => !byCase.has(file.case)).map((file) => file.case);
  for (const file of truth.files) {
    const row = byCase.get(file.case);
    if (row?.locale && row.locale !== file.locale) invalidCases.push({ case: file.case, error: 'LOCALE_MISMATCH' });
  }
  const cases = truth.files.map((sample) => scoreCase(sample, byCase.get(sample.case), truth.businessDate));
  const differences = (name: 'verifiedWrong' | 'downgradedCorrect' | 'unscoredVerified') =>
    cases.flatMap((entry) => entry.cells.filter((cell) => cell[name]).map((cell) => ({ case: entry.case, ...cell })));
  const completeCases = invalidCases.length === 0 && missingCases.length === 0;
  console.log(
    JSON.stringify(
      {
        beGitSha: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
        beWorkingTreeDirty:
          execFileSync('git', ['status', '--porcelain'], {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
          }).trim() !== '',
        meta,
        businessDate: truth.businessDate,
        promptVersions: [
          ...new Set(cases.map((entry) => entry.promptVersion).filter((value) => typeof value === 'string')),
        ],
        input: { completeCases, expectedCases: truth.files.length, rows: rows.length, invalidCases, missingCases },
        coverageDefinition:
          'Known = explicit non-uncertain truth (including null); accuracy = correct/known across all expected cases. answeredAccuracy excludes unusable cases. Unknown/uncertain cells are unscored; blank VERIFIED cells are always wrong.',
        overall: summarize(cases),
        groups: Object.fromEntries(
          [...new Set(cases.flatMap((entry) => entry.groups))].map((group) => [
            group,
            summarize(cases.filter((entry) => entry.groups.includes(group))),
          ]),
        ),
        verifiedWrong: differences('verifiedWrong'),
        downgradedCorrect: differences('downgradedCorrect'),
        unscoredVerified: differences('unscoredVerified'),
        cases,
      },
      null,
      2,
    ),
  );
  process.exitCode = completeCases ? 0 : 1;
}

try {
  main();
} catch {
  console.log(JSON.stringify({ input: { completeCases: false }, error: 'INVALID_INPUT_OR_ARGUMENTS' }));
  process.exitCode = 1;
}
