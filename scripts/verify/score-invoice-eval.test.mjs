import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const samples = JSON.parse(readFileSync('test/fixtures/invoice-samples/samples.json', 'utf8'));
const oracleRows = () =>
  samples.map((sample) => ({
    case: sample.id,
    status: 200,
    seconds: 0.01,
    answer: { parseStatus: 'OK', parsed: structuredClone(sample.parsed), textSource: sample.textSource },
  }));

function score(rows, args = []) {
  const directory = mkdtempSync(join(tmpdir(), 'score-invoice-eval-'));
  try {
    const path = join(directory, 'cases.jsonl');
    writeFileSync(path, [{ meta: { aiCommit: 'test-ai-sha' } }, ...rows].map(JSON.stringify).join('\n') + '\n');
    const result = spawnSync(
      process.execPath,
      ['node_modules/ts-node/dist/bin.js', 'scripts/dev/score-invoice-eval.ts', ...args, path],
      { encoding: 'utf8', timeout: 120_000 },
    );
    assert.equal(result.error, undefined);
    assert.match(result.stdout, /^\s*\{/u, result.stderr);
    return { status: result.status, report: JSON.parse(result.stdout) };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test('invoice scorer accepts all 17 oracle responses and self-score without dropping correct cells', () => {
  for (const args of [[], ['--self-score']]) {
    const { status, report } = score(oracleRows(), args);
    assert.equal(status, 0);
    assert.equal(report.gate.passed, true);
    assert.equal(report.http200ParseOk, 17);
    assert.equal(report.verifiedWrong, 0);
    assert.equal(report.downgradedCorrect, 0);
    assert.equal(report.coverage.ratio, 1);
    assert.equal(report.taxLines.correct, 6);
    assert.equal(report.taxLines.required, 6);
    assert.equal(report.droppedByLocale.length, 0);
    assert.equal(report.latency.maxSeconds, 0.01);
    assert.equal(report.meta.aiCommit, 'test-ai-sha');
    assert.match(report.beGitSha, /^[a-f\d]{40}$/u);
  }
});

test('invoice scorer reports wrong, extra, missing, downgraded cells, locale drops and latency from seconds', () => {
  const rows = oracleRows();
  const byId = (id) => rows.find((row) => row.case === id);
  byId('EV-01').answer.parsed.header.vendorInvoiceNumber = { text: '300.000' };
  byId('EV-01').answer.parsed.lines.push({
    description: { text: 'VND' },
    quantity: null,
    unitPrice: null,
    amount: null,
    period: null,
  });
  byId('EV-03').answer.parsed.header.taxTotal = { text: '87.50' };
  byId('EV-08').answer.parsed.header.taxLines[0].amount = { text: '7.00' };
  byId('EV-11').answer.parsed.header.currency = null;
  byId('EV-15').answer.parsed.sourceText = byId('EV-15').answer.parsed.sourceText.replace('1 50.00 50.00', '1 50.00');
  byId('EV-17').answer.parsed.header.sellerName = { text: 'not printed anywhere' };
  byId('EV-17').seconds = 100;
  byId('EV-17').answer.latencyMs = 1;
  const { status, report } = score(rows);
  assert.equal(status, 1);
  assert.equal(report.gate.passed, false);
  assert.equal(report.http200ParseOk, 17);
  assert.ok(report.verifiedWrong >= 4);
  assert.ok(report.downgradedCorrect >= 1);
  assert.ok(report.coverage.ratio < 1);
  const wrong = report.differences.verifiedWrong;
  assert.ok(
    wrong.some(
      (cell) => cell.case === 'EV-01' && cell.cell === 'header.vendorInvoiceNumber' && cell.answer.value === '300.000',
    ),
  );
  assert.ok(
    wrong.some((cell) => cell.case === 'EV-01' && cell.cell === 'lines[1].description' && cell.oracle === null),
  );
  assert.ok(
    wrong.some((cell) => cell.case === 'EV-03' && cell.cell === 'header.taxTotal' && cell.oracle.value === null),
  );
  assert.ok(
    report.differences.downgradedCorrect.some((cell) => cell.case === 'EV-15' && cell.cell === 'lines[1].unitPrice'),
  );
  assert.equal(report.taxLines.correct, 5);
  assert.deepEqual(
    report.droppedByLocale.map((entry) => entry.case),
    ['EV-11'],
  );
  assert.equal(report.latency.maxSeconds, 100);
  assert.ok(report.outsideSpans.some((entry) => entry.case === 'EV-17' && entry.cell === 'header.sellerName'));
});

test('invoice scorer fails the gate when one of 17 otherwise correct responses is dropped by locale', () => {
  const rows = oracleRows();
  rows.find((row) => row.case === 'EV-11').answer.parsed.header.currency = null;
  const { status, report } = score(rows);
  assert.equal(report.gate.completeCases, true);
  assert.equal(report.http200ParseOk, 17);
  assert.equal(report.verifiedWrong, 0);
  assert.equal(report.downgradedCorrect, 0);
  assert.equal(report.taxLines.correct, 6);
  assert.equal(report.droppedByLocale.length, 1);
  assert.equal(report.gate.passed, false);
  assert.equal(status, 1);
});

test('invoice scorer keeps the complete gate for partial files and rejects duplicate sample IDs', () => {
  for (const rows of [oracleRows().slice(0, 1), [...oracleRows().slice(0, 16), oracleRows()[0]]]) {
    const { status, report } = score(rows);
    assert.equal(status, 1);
    assert.equal(report.gate.passed, false);
    assert.equal(report.gate.expectedCases, 17);
    assert.equal(report.taxLines.required, 6);
  }
});

test('invoice scorer defaults missing textSource to PDF_TEXT while preserving explicit OCR', () => {
  const rows = oracleRows();
  delete rows[0].answer.textSource;
  const { status, report } = score(rows);
  assert.equal(status, 0);
  assert.equal(report.gate.passed, true);
  assert.equal(report.verifiedWrong, 0);
  assert.equal(report.downgradedCorrect, 0);
  assert.ok(report.cases.find((row) => row.case === 'EV-01').oracleVerified > 0);
  assert.equal(report.cases.find((row) => row.case === 'EV-13').oracleVerified, 0);
});
