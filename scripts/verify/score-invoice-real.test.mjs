import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const samples = JSON.parse(readFileSync('test/fixtures/invoice-samples/samples.json', 'utf8'));
const sample = (id) => structuredClone(samples.find((entry) => entry.id === id));
const row = (id = 'EV-01') => {
  const entry = sample(id);
  return {
    case: id,
    status: 200,
    seconds: 2,
    answer: { parseStatus: 'OK', parsed: entry.parsed, textSource: entry.textSource },
  };
};
const truth = (id = 'EV-01', cells = { 'header.total': { value: '3300000', uncertain: false } }) => ({
  version: 1,
  businessDate: '2026-12-15',
  files: [
    {
      file: `${id}.pdf`,
      case: id,
      locale: sample(id).locale,
      groups: ['legacy'],
      blank: false,
      review: { by: 'test reviewer', method: 'printed text' },
      cells,
    },
  ],
});

function score(rows, expected) {
  const dir = mkdtempSync(join(tmpdir(), 'invoice-real-'));
  try {
    const cases = join(dir, 'cases.jsonl');
    const answers = join(dir, 'truth.json');
    writeFileSync(cases, [{ meta: { aiCommit: 'test-sha' } }, ...rows].map(JSON.stringify).join('\n'));
    writeFileSync(answers, JSON.stringify(expected));
    const result = spawnSync(
      process.execPath,
      ['node_modules/ts-node/dist/bin.js', 'scripts/dev/score-invoice-real.ts', cases, answers],
      { encoding: 'utf8', timeout: 120_000 },
    );
    assert.equal(result.error, undefined);
    assert.match(result.stdout, /^\s*\{/u, result.stderr);
    return { status: result.status, report: JSON.parse(result.stdout) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('real scorer maps using truth locale and reports known, uncertain and unannotated coverage', () => {
  const expected = truth('EV-01', {
    'header.total': { value: '3300000', uncertain: false },
    'header.subtotal': { value: 'wrong but uncertain', uncertain: true },
  });
  const { status, report } = score([row()], expected);
  assert.equal(status, 0);
  assert.equal(report.overall.knownCells, 1);
  assert.equal(report.overall.correctCells, 1);
  assert.equal(report.overall.uncertainCells, 1);
  assert.ok(report.overall.unannotatedCells > 0);
  assert.equal(report.groups.legacy.accuracy, 1);
  assert.equal(report.overall.p50Seconds, 2);
  assert.equal(report.overall.textSource.PDF_TEXT, 1);
  assert.ok(report.cases[0].cells.some((cell) => cell.cell === 'header.total' && cell.correct));
  assert.ok(report.unscoredVerified.length > 0);
  assert.equal(report.verifiedWrong.length, 0);
  assert.equal(report.meta.aiCommit, 'test-sha');
});

test('real scorer flags verified disagreement and every verified cell on blank templates', () => {
  const expected = truth();
  expected.files[0].cells['header.total'].value = '1';
  let result = score([row()], expected);
  assert.ok(result.report.verifiedWrong.some((cell) => cell.cell === 'header.total'));
  assert.ok(result.report.verifiedWrong[0].sourceLines.length > 0);
  expected.files[0].blank = true;
  expected.files[0].cells = {};
  result = score([row()], expected);
  assert.ok(result.report.verifiedWrong.length > 3);
  assert.equal(result.report.overall.accuracy, null);
});

test('real scorer measures downgraded correct cells but exempts OCR reason', () => {
  const regular = row('EV-15');
  regular.answer.parsed.sourceText = regular.answer.parsed.sourceText.replace('1 50.00 50.00', '1 50.00');
  const expected = truth('EV-15', { 'lines[1].unitPrice': { value: '50', uncertain: false } });
  let result = score([regular], expected);
  assert.equal(result.report.downgradedCorrect.length, 1);
  regular.answer.textSource = 'OCR';
  result = score([regular], expected);
  assert.equal(result.report.downgradedCorrect.length, 0);
  assert.equal(result.report.overall.correctCells, 1);
});

test('real scorer never drops cases based on inferred locale and retains failures and skips', () => {
  const english = row('EV-11');
  english.answer.parsed.header.currency = null;
  const expected = truth('EV-11', { 'header.total': { value: '50', uncertain: false } });
  const result = score([english], expected);
  assert.equal(result.report.cases.length, 1);
  assert.equal(result.report.cases[0].locale, 'en');
  assert.ok(result.report.cases[0].cells.length > 0);
  for (const failed of [
    { ...english, status: 503, answer: {}, error: 'HTTP_ERROR' },
    { ...english, answer: { parseStatus: 'OK', parsed: {} } },
    { ...english, status: 0, answer: {}, error: 'SKIPPED_UPLOAD_NOT_ALLOWED' },
  ]) {
    const report = score([failed], expected).report;
    assert.equal(report.overall.correctCells, 0);
    assert.equal(report.overall.knownCells, 1);
    assert.equal(report.overall.httpErrors + report.overall.parseErrors + report.overall.skipped, 1);
  }
});

test('real scorer rejects missing duplicate unknown rows and invalid truth cells', () => {
  for (const rows of [[], [row(), row()], [row(), { ...row(), case: 'unknown' }]]) {
    const result = score(rows, truth());
    assert.equal(result.status, 1);
    assert.equal(result.report.input.completeCases, false);
  }
  const expected = truth('EV-01', { 'header.typ0': { value: '1', uncertain: false } });
  assert.equal(score([row()], expected).status, 1);
  assert.equal(score([row()], truth('EV-01', { 'header.total': { value: '3,300,000', uncertain: false } })).status, 1);
});

test('known null is correct absence and overlapping groups never duplicate overall cells', () => {
  const expected = truth('EV-01', { 'lines[1].quantity': { value: null, uncertain: false } });
  expected.files[0].groups.push('vn_numbered');
  const { report } = score([row()], expected);
  assert.equal(report.overall.knownCells, 1);
  assert.equal(report.overall.knownAbsenceCells, 1);
  assert.equal(report.overall.correctCells, 1);
  assert.equal(report.groups.legacy.correctCells, 1);
  assert.equal(report.groups.vn_numbered.correctCells, 1);
  assert.equal(report.downgradedCorrect.length, 0);
});

test('removed aggregate tax row never assigns its raw span to a remaining mapped row', () => {
  const response = row();
  response.answer.parsed.sourceText += '\nVAT 10 5\nTax total 10\nTotal 3.000.010';
  response.answer.parsed.header.taxTotal = { text: '10' };
  response.answer.parsed.header.total = { text: '3.000.010' };
  response.answer.parsed.header.taxLines = [
    { label: { text: 'Tax total' }, rate: { text: '10' }, amount: { text: '10' } },
    { label: { text: 'VAT' }, rate: { text: '10' }, amount: { text: '5' } },
    { label: { text: 'VAT' }, rate: { text: '10' }, amount: { text: '5' } },
  ];
  const expected = truth('EV-01', { 'taxLines[0].amount': { value: '6', uncertain: false } });
  const { report } = score([response], expected);
  const difference = report.verifiedWrong.find((cell) => cell.cell === 'taxLines[0].amount');
  assert.equal(difference.answer.value, '5');
  assert.equal(difference.span, null);
  assert.equal(difference.spanUnavailableReason, 'AGGREGATE_TAX_ROW_REMOVED');
  assert.deepEqual(
    difference.rawSpanCandidates.map((candidate) => candidate.span.text),
    ['10', '5', '5'],
  );
  assert.ok(difference.sourceLines.some((line) => line.includes('VAT 10 5')));
});
