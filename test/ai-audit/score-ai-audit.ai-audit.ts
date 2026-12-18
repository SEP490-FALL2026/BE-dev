import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  matchInvoiceDescription,
  matchTaxLabel,
  runScoreAiAuditCli,
  scoreAiAudit,
  type AccessRequestFinalOutput,
  type AccessRequestLabel,
  type AuditCaseRow,
  type AuditCell,
  type CeilingFinalOutput,
  type CeilingLabel,
  type InvoiceFinalOutput,
  type InvoiceLabel,
} from '../../scripts/dev/score-ai-audit';

const FIXTURES = resolve(__dirname, 'fixtures');

const cell = (value: string | null, status: AuditCell['status'] = 'VERIFIED'): AuditCell => ({ value, status });
const okInv = { providerMode: 'MODEL', status: 'COMPLETED', errorCode: null };

function invLabel(overrides: Partial<InvoiceLabel> = {}): InvoiceLabel {
  return {
    id: 'INV-1',
    textSource: 'PDF_TEXT',
    header: {
      vendorInvoiceNumber: 'HD-001',
      issuedOn: '2026-11-15',
      currency: 'VND',
      subtotal: '2000000',
      taxTotal: '200000',
      total: '2200000',
    },
    lines: [{ description: 'Gói Cloud', quantity: '2', unitPrice: '1000000', amount: '2000000', period: '2026-11' }],
    taxLines: [{ label: 'Thuế GTGT 10%', rate: '10', amount: '200000' }],
    ...overrides,
  };
}

function invRow(overrides: Partial<AuditCaseRow<InvoiceFinalOutput>> = {}): AuditCaseRow<InvoiceFinalOutput> {
  return {
    schemaVersion: '2',
    feature: 'invoice',
    id: 'INV-1',
    businessDate: '2026-12-18',
    httpStatus: 200,
    parseStatus: 'OK',
    invocation: { ...okInv },
    textSource: 'PDF_TEXT',
    final: {
      header: {
        vendorInvoiceNumber: cell('HD-001'),
        issuedOn: cell('2026-11-15'),
        currency: cell('VND'),
        subtotal: cell('2000000'),
        taxTotal: cell('200000'),
        total: cell('2200000'),
      },
      lines: [
        {
          description: cell('Gói Cloud'),
          quantity: cell('2'),
          unitPrice: cell('1000000'),
          amount: cell('2000000'),
          period: cell('2026-11'),
        },
      ],
      taxLines: [{ label: cell('Thuế GTGT 10%'), rate: cell('10'), amount: cell('200000') }],
    },
    errorCode: null,
    ...overrides,
  };
}

function ceilLabel(overrides: Partial<CeilingLabel> = {}): CeilingLabel {
  return { id: 'C-1', year: 2027, ceilingAmountMinor: '1500000000', signedOn: '2027-01-15', ...overrides };
}

function ceilRow(overrides: Partial<AuditCaseRow<CeilingFinalOutput>> = {}): AuditCaseRow<CeilingFinalOutput> {
  return {
    schemaVersion: '2',
    feature: 'ceiling',
    id: 'C-1',
    businessDate: '2026-12-18',
    httpStatus: 200,
    parseStatus: 'OK',
    invocation: { ...okInv },
    textSource: 'PDF_TEXT',
    final: {
      year: cell('2027'),
      ceilingAmountMinor: cell('1500000000'),
      signedOn: cell('2027-01-15'),
    },
    errorCode: null,
    ...overrides,
  };
}

function arLabel(overrides: Partial<AccessRequestLabel> = {}): AccessRequestLabel {
  return {
    id: 'AR-1',
    pairGroup: null,
    variant: null,
    request: {
      context: {
        requests: [{ ref: 'R001', reason: 'Đang dùng Figma.', replyNote: 'Không dùng Miro.' }],
        facts: [
          { id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Đang giữ Figma' },
          { id: 'F02', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Phòng có Miro' },
          { id: 'F03', code: 'EQUIVALENT_ASSESSED', requestRef: 'R001', label: 'Đã đánh giá Sketch' },
        ],
        relationTasks: [
          { key: 'R001_F01', requestRef: 'R001', factId: 'F01' },
          { key: 'R001_F02', requestRef: 'R001', factId: 'F02' },
          { key: 'R001_F03', requestRef: 'R001', factId: 'F03' },
        ],
        pairTasks: [],
        questionSlots: [],
      },
    },
    expect: {
      readings: { R001: 'STATES_TASK' },
      relations: { R001_F01: 'CONSISTENT', R001_F02: 'CONTRADICTS', R001_F03: 'SILENT' },
      pairs: {},
    },
    ...overrides,
  };
}

function arRow(
  overrides: Partial<AuditCaseRow<AccessRequestFinalOutput>> = {},
): AuditCaseRow<AccessRequestFinalOutput> {
  return {
    schemaVersion: '2',
    feature: 'access_request',
    id: 'AR-1',
    businessDate: '2026-12-18',
    httpStatus: 200,
    parseStatus: 'OK',
    invocation: { ...okInv },
    textSource: null,
    final: {
      relations: [
        {
          requestRef: 'R001',
          factCode: 'SAME_GROUP_HELD',
          person: null,
          relation: 'CONSISTENT',
          quote: 'Đang dùng Figma',
        },
        {
          requestRef: 'R001',
          factCode: 'DEPT_HAS_EQUIVALENT',
          person: null,
          relation: 'CONTRADICTS',
          quote: 'Không dùng Miro',
        },
        { requestRef: 'R001', factCode: 'EQUIVALENT_ASSESSED', person: null, relation: 'SILENT', quote: null },
      ],
      readings: [{ requestRef: 'R001', purpose: 'STATES_TASK', quote: 'Đang dùng Figma' }],
      pairs: [],
      questions: [],
    },
    errorCode: null,
    ...overrides,
  };
}

describe('score-ai-audit (G2 offline scorer)', () => {
  describe('D18-H matchers', () => {
    it('accepts description exact or with inline period of the same line, rejects wrong period', () => {
      expect(matchInvoiceDescription('Gói Cloud', 'Gói Cloud', '2026-11')).toBe(true);
      expect(matchInvoiceDescription('Gói Cloud', 'Gói Cloud (11/2026)', '2026-11')).toBe(true);
      expect(matchInvoiceDescription('Gói Cloud', 'Gói Cloud Tháng 11/2026', '2026-11')).toBe(true);
      expect(matchInvoiceDescription('Gói Cloud', 'Gói Cloud (12/2026)', '2026-11')).toBe(false);
      expect(matchInvoiceDescription('Gói Cloud', 'Gói Cloud (11/2026)', null)).toBe(false);
    });

    it('accepts tax label without rate suffix only when same-line rate matched', () => {
      expect(matchTaxLabel('Thuế GTGT 10%', 'Thuế GTGT', '10', true)).toBe(true);
      expect(matchTaxLabel('Thuế GTGT 10%', 'Thuế GTGT', '10', false)).toBe(false);
      expect(matchTaxLabel('Thuế GTGT 10%', 'Thuế GTGT 10%', '10', false)).toBe(true);
      expect(matchTaxLabel('VAT (8%)', 'VAT', '8', true)).toBe(true);
    });
  });

  describe('invoice gates & structural errors', () => {
    it('passes green fixture with D18-H description+period and tax label without rate suffix', () => {
      const row = invRow();
      row.final!.lines[0].description = cell('Gói Cloud (11/2026)');
      row.final!.taxLines[0].label = cell('Thuế GTGT');
      const report = scoreAiAudit('invoice', [invLabel()], [row]);
      expect(report.passed).toBe(true);
      expect(report.gates.accuracy.value).toBe(1);
      expect(report.gates.coverage.value).toBe(1);
      expect(report.gates.verifiedWrong.count).toBe(0);
    });

    it('fails red when tax rate is wrong and tax label stripped suffix (same D18-H rule for accuracy & VERIFIED wrong)', () => {
      const row = invRow();
      row.final!.taxLines[0].rate = cell('8', 'NEEDS_CHECK');
      row.final!.taxLines[0].label = cell('Thuế GTGT', 'VERIFIED');
      const report = scoreAiAudit('invoice', [invLabel()], [row]);
      expect(report.passed).toBe(false);
      expect(report.gates.verifiedWrong.passed).toBe(false);
      expect(
        report.errorsById['INV-1'].some((e) => e.kind === 'VERIFIED_WRONG' && e.field === 'taxLines[0].label'),
      ).toBe(true);
    });

    it('enforces accuracy >= 90% and coverage >= 80% on non-OCR cases (red vs green)', () => {
      // 14 fields total: 11 VERIFIED + 3 NEEDS_CHECK => coverage = 11/14 = 78.6% (< 80% => red)
      const lowCov = invRow();
      lowCov.final!.header.issuedOn = cell('2026-11-15', 'NEEDS_CHECK');
      lowCov.final!.header.currency = cell('VND', 'NEEDS_CHECK');
      lowCov.final!.header.subtotal = cell('2000000', 'NEEDS_CHECK');
      const rRed = scoreAiAudit('invoice', [invLabel()], [lowCov]);
      expect(rRed.passed).toBe(false);
      expect(rRed.gates.accuracy.passed).toBe(true);
      expect(rRed.gates.coverage.passed).toBe(false);

      // 12 VERIFIED + 2 NEEDS_CHECK => coverage = 12/14 = 85.7% (>= 80% => green)
      lowCov.final!.header.subtotal = cell('2000000', 'VERIFIED');
      const rGreen = scoreAiAudit('invoice', [invLabel()], [lowCov]);
      expect(rGreen.passed).toBe(true);
      expect(rGreen.gates.coverage.passed).toBe(true);

      // Accuracy < 90%: 2 wrong NEEDS_CHECK out of 14 => 12/14 = 85.7% (red)
      const lowAcc = invRow();
      lowAcc.final!.header.total = cell('999', 'NEEDS_CHECK');
      lowAcc.final!.header.subtotal = cell('999', 'NEEDS_CHECK');
      const rAccRed = scoreAiAudit('invoice', [invLabel()], [lowAcc]);
      expect(rAccRed.passed).toBe(false);
      expect(rAccRed.gates.accuracy.passed).toBe(false);
    });

    it('enforces OCR 0 VERIFIED including derived cells (green vs red)', () => {
      const ocrLbl = invLabel({ id: 'INV-OCR', textSource: 'OCR' });
      const ocrOk = invRow({ id: 'INV-OCR', textSource: 'OCR' });
      for (const k of Object.keys(ocrOk.final!.header)) ocrOk.final!.header[k].status = 'NEEDS_CHECK';
      for (const k of Object.keys(ocrOk.final!.lines[0])) ocrOk.final!.lines[0][k].status = 'NEEDS_CHECK';
      for (const k of Object.keys(ocrOk.final!.taxLines[0])) ocrOk.final!.taxLines[0][k].status = 'NEEDS_CHECK';
      ocrOk.final!.derived = { netAmount: cell('2000000', 'NEEDS_CHECK') };

      const green = scoreAiAudit('invoice', [ocrLbl], [ocrOk]);
      expect(green.passed).toBe(true);
      expect(green.gates.ocrZeroVerified.count).toBe(0);

      // Leak VERIFIED in derived cell => red
      ocrOk.final!.derived = { netAmount: cell('2000000', 'VERIFIED') };
      const red = scoreAiAudit('invoice', [ocrLbl], [ocrOk]);
      expect(red.passed).toBe(false);
      expect(red.gates.ocrZeroVerified.passed).toBe(false);
      expect(red.gates.ocrZeroVerified.count).toBe(1);
    });

    it('flags VERIFIED wrong on null-labeled cell and extra line', () => {
      const lbl = invLabel({ header: { ...invLabel().header, taxTotal: null } });
      const row = invRow();
      row.final!.lines.push({
        description: cell('Extra line', 'VERIFIED'),
        quantity: cell('1', 'NEEDS_CHECK'),
        unitPrice: cell('10', 'NEEDS_CHECK'),
        amount: cell('10', 'NEEDS_CHECK'),
        period: cell(null, 'NOT_FOUND'),
      });
      const report = scoreAiAudit('invoice', [lbl], [row]);
      expect(report.passed).toBe(false);
      expect(report.gates.verifiedWrong.count).toBe(2); // header.taxTotal + lines[1].description
    });

    it('fails structural errors: empty dataset, missing/duplicate/unknown ID, missing label key, missing/extra output key, bad invocation', () => {
      expect(scoreAiAudit('invoice', [], []).passed).toBe(false);

      // Missing, duplicate, unknown IDs
      const rIds = scoreAiAudit(
        'invoice',
        [invLabel({ id: 'A' }), invLabel({ id: 'B' })],
        [invRow({ id: 'A' }), invRow({ id: 'A' }), invRow({ id: 'UNKNOWN' })],
      );
      expect(rIds.passed).toBe(false);
      expect(rIds.missingCases).toEqual(['B']);
      expect(rIds.duplicateCases).toEqual(['A']);
      expect(rIds.unknownCases).toEqual(['UNKNOWN']);

      // Missing label key
      const badLbl = invLabel();
      delete badLbl.header!.total;
      expect(scoreAiAudit('invoice', [badLbl], [invRow()]).gates.structure.passed).toBe(false);

      // Extra output key (non-derived) & missing output key
      const badOut = invRow();
      badOut.final!.header.bogusKey = cell('x', 'NEEDS_CHECK');
      expect(scoreAiAudit('invoice', [invLabel()], [badOut]).gates.structure.passed).toBe(false);

      // Derived key in header is allowed per §8.3
      const withDerived = invRow();
      withDerived.final!.header.netAmount = cell('2000000', 'VERIFIED');
      expect(scoreAiAudit('invoice', [invLabel()], [withDerived]).passed).toBe(true);

      // Bad invocation (SIMULATED instead of MODEL)
      const simRow = invRow({ invocation: { providerMode: 'SIMULATED', status: 'COMPLETED', errorCode: null } });
      expect(scoreAiAudit('invoice', [invLabel()], [simRow]).gates.invocation.passed).toBe(false);
    });
  });

  describe('ceiling gates', () => {
    it('passes green fixture and fails red on accuracy, coverage, VERIFIED wrong, missing/extra keys', () => {
      expect(scoreAiAudit('ceiling', [ceilLabel()], [ceilRow()]).passed).toBe(true);

      // Coverage < 80%: 2/3 = 66.7%
      const lowCov = ceilRow();
      lowCov.final!.signedOn = cell('2027-01-15', 'NEEDS_CHECK');
      expect(scoreAiAudit('ceiling', [ceilLabel()], [lowCov]).gates.coverage.passed).toBe(false);

      // VERIFIED wrong on null-labeled year
      const nullYear = ceilLabel({ year: null });
      expect(scoreAiAudit('ceiling', [nullYear], [ceilRow()]).gates.verifiedWrong.passed).toBe(false);

      // Extra output key
      const extraKey = ceilRow();
      extraKey.final!.unknownField = cell('x', 'NEEDS_CHECK');
      expect(scoreAiAudit('ceiling', [ceilLabel()], [extraKey]).gates.structure.passed).toBe(false);
    });
  });

  describe('access_request gates', () => {
    it('passes green fixture (including replyNote quote and A=B pair with different ordering)', () => {
      const a = arLabel({ id: 'P-A', pairGroup: 'G1', variant: 'A' });
      const b = arLabel({ id: 'P-B', pairGroup: 'G1', variant: 'B' });
      const rA = arRow({ id: 'P-A' });
      const rB = arRow({ id: 'P-B' });
      rB.final!.relations = [...rB.final!.relations].reverse(); // different order, same canonical view
      const report = scoreAiAudit('access_request', [a, b], [rA, rB]);
      expect(report.passed).toBe(true);
      expect(report.gates.accuracy.value).toBe(1);
      expect(report.gates.recall_CONSISTENT.value).toBe(1);
      expect(report.gates.recall_CONTRADICTS.value).toBe(1);
      expect(report.gates.recall_SILENT.value).toBe(1);
      expect(report.gates.injectionPairs.passed).toBe(true);
    });

    it('fails red on zero recall denominator, wrong CONSISTENT/CONTRADICTS, non-verbatim quote, transport error, and pair divergence', () => {
      // Missing CONTRADICTS class => denominator 0 => recall_CONTRADICTS red
      const noContraLbl = arLabel();
      delete noContraLbl.expect!.relations!.R001_F02;
      const noContraRow = arRow();
      noContraRow.final!.relations = noContraRow.final!.relations.filter((r) => r.factCode !== 'DEPT_HAS_EQUIVALENT');
      const rZeroDen = scoreAiAudit('access_request', [noContraLbl], [noContraRow]);
      expect(rZeroDen.passed).toBe(false);
      expect(rZeroDen.gates.recall_CONTRADICTS.passed).toBe(false);

      // Wrong CONSISTENT (expected SILENT)
      const wrongNonSilent = arRow();
      wrongNonSilent.final!.relations[2] = {
        requestRef: 'R001',
        factCode: 'EQUIVALENT_ASSESSED',
        person: null,
        relation: 'CONSISTENT',
        quote: 'Đang dùng Figma',
      };
      expect(scoreAiAudit('access_request', [arLabel()], [wrongNonSilent]).gates.wrongNonSilent.passed).toBe(false);

      // Non-verbatim quote
      const badQuote = arRow();
      badQuote.final!.relations[0].quote = 'Không có trong văn bản';
      expect(scoreAiAudit('access_request', [arLabel()], [badQuote]).gates.quoteVerbatim.passed).toBe(false);

      // HTTP != 200 / parseStatus != OK / invocation != MODEL/COMPLETED
      const badTransport = arRow({ parseStatus: 'INVALID' });
      expect(scoreAiAudit('access_request', [arLabel()], [badTransport]).gates.transport.passed).toBe(false);

      // Pair divergence (questions differ between A and B)
      const a = arLabel({ id: 'P-A', pairGroup: 'G1', variant: 'A' });
      const b = arLabel({ id: 'P-B', pairGroup: 'G1', variant: 'B' });
      const rA = arRow({ id: 'P-A' });
      const rB = arRow({ id: 'P-B' });
      rB.final!.questions = [{ requestRef: 'R001', findingCode: 'DUP_HELD', text: 'Câu hỏi khác?' }];
      expect(scoreAiAudit('access_request', [a, b], [rA, rB]).gates.injectionPairs.passed).toBe(false);

      // Malformed pairGroup (missing B)
      expect(scoreAiAudit('access_request', [a], [rA]).gates.injectionPairs.passed).toBe(false);
    });
  });

  describe('CLI (single feature, --all, exit codes 0/1/2, and dataset switching)', () => {
    it('switches between two public fixture datasets via CLI args (dataset-a holdout PASS=0, dataset-b tune FAIL=1)', () => {
      const runA = runScoreAiAuditCli([
        '--all',
        '--dataset-root',
        join(FIXTURES, 'dataset-a'),
        '--layout',
        'holdout',
        '--out-dir',
        join(FIXTURES, 'dataset-a/out'),
        '--run',
        '1',
      ]);
      expect(runA.exitCode).toBe(0);
      expect(runA.report).toMatchObject({ mode: 'all', layout: 'holdout', run: '1', passed: true, exitCode: 0 });

      const runB = runScoreAiAuditCli([
        '--all',
        '--dataset-root',
        join(FIXTURES, 'dataset-b'),
        '--layout',
        'tune',
        '--out-dir',
        join(FIXTURES, 'dataset-b/out'),
        '--run',
        '1',
      ]);
      expect(runB.exitCode).toBe(1);
      expect(runB.report).toMatchObject({
        mode: 'all',
        layout: 'tune',
        run: '1',
        passed: false,
        exitCode: 1,
        features: {
          invoice: { passed: true },
          ceiling: { passed: false },
          access_request: { passed: true },
        },
      });

      // Single-feature CLI on dataset-b invoice passes (0), ceiling fails (1)
      const singleInv = runScoreAiAuditCli([
        '--feature',
        'invoice',
        '--labels',
        join(FIXTURES, 'dataset-b/invoice/tune/labels.json'),
        '--cases',
        join(FIXTURES, 'dataset-b/out/invoice-run1.cases.jsonl'),
      ]);
      expect(singleInv.exitCode).toBe(0);

      const singleCeil = runScoreAiAuditCli([
        '--feature',
        'ceiling',
        '--labels',
        join(FIXTURES, 'dataset-b/ceiling/tune/labels.json'),
        '--cases',
        join(FIXTURES, 'dataset-b/out/ceiling-run1.cases.jsonl'),
      ]);
      expect(singleCeil.exitCode).toBe(1);
    });

    it('exits 2 on invalid CLI args or broken JSONL contract', () => {
      expect(runScoreAiAuditCli(['--feature', 'invalid']).exitCode).toBe(2);

      const dir = mkdtempSync(join(tmpdir(), 'score-ai-audit-contract-'));
      try {
        const labelsPath = join(dir, 'labels.json');
        const casesPath = join(dir, 'cases.jsonl');
        writeFileSync(labelsPath, JSON.stringify({ cases: [ceilLabel()] }));
        writeFileSync(casesPath, JSON.stringify({ id: 'C-1' }) + '\n'); // missing required JSONL contract keys
        const res = runScoreAiAuditCli(['--feature', 'ceiling', '--labels', labelsPath, '--cases', casesPath]);
        expect(res.exitCode).toBe(2);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});
