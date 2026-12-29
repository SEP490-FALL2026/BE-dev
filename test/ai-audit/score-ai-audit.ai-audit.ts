import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  matchInvoiceDescription,
  matchTaxLabel,
  runScoreAiAuditCli,
  scoreAiAudit,
  type AccessRequestFinalOutput,
  type AccessRequestLabel,
  type AuditCall,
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

type FixtureLabel = InvoiceLabel | CeilingLabel | AccessRequestLabel;

function writeFixture(dir: string, feature: AuditCaseRow['feature'], labels: FixtureLabel[], rows: AuditCaseRow[]) {
  const featureDir = join(dir, feature);
  mkdirSync(featureDir, { recursive: true });
  writeFileSync(join(featureDir, 'labels.json'), JSON.stringify({ businessDate: '2026-12-18', cases: labels }));
  writeFileSync(
    join(dir, `${feature}-run1.cases.jsonl`),
    rows.map((row) => JSON.stringify({ calls: [], ...row })).join('\n'),
  );
}

function gradeFixture(
  feature: AuditCaseRow['feature'],
  labels: FixtureLabel[],
  rows: AuditCaseRow[],
  options: string[],
  caseMap?: Record<string, unknown>,
) {
  const dir = mkdtempSync(join(tmpdir(), 'score-g4-'));
  try {
    writeFixture(dir, feature, labels, rows);
    if (caseMap) writeFileSync(join(dir, feature, 'case-map.json'), JSON.stringify({ schema: 1, cases: caseMap }));
    return runScoreAiAuditCli([
      '--dataset-root',
      dir,
      '--layout',
      'holdout',
      '--out-dir',
      dir,
      '--run',
      '1',
      ...options.map((option) => (option === '@fixture' ? dir : option)),
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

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

function emptyReasonFixture(id: string) {
  const label = arLabel({ id, case: 'ERROR', errorKind: 'EMPTY_REASON' });
  label.request!.context!.requests![0].reason = ' ';
  label.request!.context!.requests![0].replyNote = null;
  label.expect!.relations = { R001_F01: 'SILENT', R001_F02: 'SILENT', R001_F03: 'SILENT' };
  const row = arRow({ id });
  row.final!.relations = row.final!.relations.map((relation) => ({ ...relation, relation: 'SILENT', quote: null }));
  row.final!.readings = [];
  return { label, row };
}

function invoiceTimeout(id: string, errorCode = 'AI.PROVIDER_TIMEOUT') {
  return invRow({ id, final: null, invocation: { ...okInv, status: 'FAILED', errorCode } });
}

function gateFixture() {
  const invoiceLabels: InvoiceLabel[] = [];
  const invoiceRows: Array<AuditCaseRow<InvoiceFinalOutput>> = [];
  const ceilingLabels: CeilingLabel[] = [];
  const ceilingRows: Array<AuditCaseRow<CeilingFinalOutput>> = [];
  const analysisLabels: AccessRequestLabel[] = [];
  const analysisRows: Array<AuditCaseRow<AccessRequestFinalOutput>> = [];

  for (const stratum of ['NEW', 'REUSED'] as const) {
    const happy = `${stratum}-happy`;
    const error = `${stratum}-error`;
    invoiceLabels.push(
      invLabel({ id: happy, stratum, case: 'HAPPY' }),
      invLabel({ id: error, stratum, case: 'ERROR', errorKind: 'AI_TIMEOUT' }),
    );
    invoiceRows.push(invRow({ id: happy }), invoiceTimeout(error));

    ceilingLabels.push(
      ceilLabel({ id: happy, stratum, case: 'HAPPY' }),
      ceilLabel({ id: error, stratum, case: 'ERROR', errorKind: 'AI_TIMEOUT' }),
    );
    ceilingRows.push(
      ceilRow({ id: happy }),
      ceilRow({
        id: error,
        final: null,
        httpStatus: 503,
        invocation: { ...okInv, status: 'FAILED', errorCode: 'AI.PROVIDER_TIMEOUT' },
      }),
    );

    const analysisError = emptyReasonFixture(error);
    analysisLabels.push({ ...analysisError.label, stratum });
    analysisRows.push(analysisError.row);
    // Ten relations keep accuracy passing when one of the four NEW contradictions becomes SILENT.
    for (let index = 0; index < (stratum === 'NEW' ? 4 : 1); index += 1) {
      const id = `${happy}-${index}`;
      const label = arLabel({ id, stratum, case: 'HAPPY' });
      const row = arRow({ id });
      if (index >= 2) {
        label.request!.context!.facts!.pop();
        label.request!.context!.relationTasks!.pop();
        delete label.expect!.relations!.R001_F03;
        row.final!.relations.pop();
      }
      analysisLabels.push(label);
      analysisRows.push(row);
    }
  }

  return {
    invoiceLabels,
    invoiceRows,
    ceilingLabels,
    ceilingRows,
    analysisLabels,
    analysisRows,
    legacyRows: [ceilRow()],
  };
}

type GateFixture = ReturnType<typeof gateFixture>;

function gradeGateFixture(fixture: GateFixture) {
  const dir = mkdtempSync(join(tmpdir(), 'score-g4-gate-'));
  try {
    writeFixture(dir, 'invoice', fixture.invoiceLabels, fixture.invoiceRows);
    writeFixture(dir, 'ceiling', fixture.ceilingLabels, fixture.ceilingRows);
    writeFixture(dir, 'access_request', fixture.analysisLabels, fixture.analysisRows);
    const legacy = join(dir, 'legacy');
    writeFixture(legacy, 'ceiling', [ceilLabel()], fixture.legacyRows);
    const result = runScoreAiAuditCli([
      '--mode',
      'GATE',
      '--all',
      '--layout',
      'holdout',
      '--run',
      '1',
      '--dataset-root',
      dir,
      '--out-dir',
      dir,
      '--legacy-dataset-root',
      legacy,
      '--legacy-out-dir',
      legacy,
    ]);
    if (!('features' in result.report)) throw new Error(JSON.stringify(result.report));
    return { exitCode: result.exitCode, features: result.report.features };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function failedGates(features: ReturnType<typeof gradeGateFixture>['features']): string[] {
  const failed: string[] = [];
  for (const [feature, report] of Object.entries(features)) {
    if (!('cells' in report)) throw new Error(JSON.stringify(report));
    if (!report.gates.structure.passed) failed.push(`${feature}/structure`);
    const scopes = Object.entries(report.cells).map(([name, { gates }]) => [name, gates] as const);
    for (const [name, gates] of [...scopes, ['legacy', report.legacy ?? {}] as const]) {
      for (const [gate, check] of Object.entries(gates)) {
        if (!check.passed) failed.push(`${feature}/${name}/${gate}`);
      }
    }
  }
  return failed;
}

describe('G4 round 1', () => {
  it('G4-T-VD-1h passes all three features and all four cells', () => {
    const result = gradeGateFixture(gateFixture());
    expect(failedGates(result.features)).toEqual([]);
    expect(result.exitCode).toBe(0);
  });

  it.each<[string, (fixture: GateFixture) => void]>([
    [
      'invoice/NEW/HAPPY/unexpectedCalls',
      ({ invoiceRows }) => {
        invoiceRows[0].calls = [
          { pass: 'vi', httpStatus: 503, errorCode: 'PROVIDER_UNAVAILABLE', parseStatus: null, injected: false },
        ];
      },
    ],
    [
      'ceiling/legacy/coverage',
      ({ legacyRows }) => {
        legacyRows[0].final!.year!.status = 'NEEDS_CHECK';
      },
    ],
    [
      'invoice/structure',
      ({ invoiceRows }) => {
        delete invoiceRows[0].final!.header.taxTotal;
      },
    ],
    [
      'access_request/NEW/HAPPY/recall_CONTRADICTS',
      ({ analysisRows }) => {
        const relation = analysisRows[1].final!.relations[1];
        relation.relation = 'SILENT';
        relation.quote = null;
      },
    ],
  ])('G4-T-VD-1h fails only %s', (gate, vary) => {
    const fixture = gateFixture();
    vary(fixture);
    const result = gradeGateFixture(fixture);
    expect(failedGates(result.features)).toEqual([gate]);
    expect(result.exitCode).toBe(1);
    if (gate.endsWith('recall_CONTRADICTS')) {
      expect(result.features.access_request).toMatchObject({
        cells: { 'NEW/HAPPY': { gates: { recall_CONTRADICTS: { numerator: 3, denominator: 4 } } } },
      });
    }
  });

  it('G4-T-VD-1i rejects an A/B pair split across strata', () => {
    const labels = [
      arLabel({ id: 'A', stratum: 'NEW', case: 'HAPPY', pairGroup: 'AB', variant: 'A' }),
      arLabel({ id: 'B', stratum: 'REUSED', case: 'HAPPY', pairGroup: 'AB', variant: 'B' }),
    ];
    const result = gradeFixture(
      'access_request',
      labels,
      [arRow({ id: 'A' }), arRow({ id: 'B' })],
      ['--mode', 'GATE', '--features', 'access_request'],
    );
    expect(result.exitCode).toBe(2);
    expect(result.report).toMatchObject({
      features: { access_request: { error: 'A/B stratum or case mismatch in AB' } },
    });
  });

  it('G4-T-VD-1i rejects TUNE labels in GATE', () => {
    const result = gradeFixture(
      'invoice',
      [invLabel({ stratum: 'TUNE', case: 'HAPPY' })],
      [invRow()],
      ['--mode', 'GATE', '--features', 'invoice'],
    );
    expect(result.exitCode).toBe(2);
    expect(result.report).toMatchObject({
      features: { invoice: { error: 'Invalid GATE stratum for INV-1' } },
    });
  });

  it('G4-T-VD-2g accepts SCAN and HYBRID invoices with missing lines', () => {
    const fixture = gateFixture();
    const scan = invRow({ id: 'NEW-error' });
    scan.final!.header = Object.fromEntries(
      Object.keys(scan.final!.header).map((key) => [key, cell(null, 'NOT_FOUND')]),
    );
    scan.final!.lines = [];
    scan.final!.taxLines = [];
    fixture.invoiceLabels[1].errorKind = 'SCAN';
    fixture.invoiceRows[1] = scan;

    const hybrid = invRow({ id: 'REUSED-error' });
    hybrid.final!.lines = [];
    fixture.invoiceLabels[3].errorKind = 'HYBRID';
    fixture.invoiceLabels[3].imageOnlyFields = Object.keys(invRow().final!.lines[0]).map((key) => `lines[0].${key}`);
    fixture.invoiceRows[3] = hybrid;

    const result = gradeGateFixture(fixture);
    expect(result.features.invoice).toMatchObject({
      gates: { structure: { count: 0 } },
      cells: {
        'NEW/ERROR': { gates: { errorAccuracy: { numerator: 1, denominator: 1 } } },
        'REUSED/ERROR': { gates: { errorAccuracy: { numerator: 1, denominator: 1 } } },
      },
    });
    expect(result.exitCode).toBe(0);
  });

  it.each([
    ['AI.PROVIDER_TIMEOUT', 1],
    ['AI.PROVIDER_UNAVAILABLE', 0],
  ])('G4-T-VD-2h scores AI_TIMEOUT with invocation %s', (errorCode, correct) => {
    const result = gradeFixture(
      'invoice',
      [invLabel()],
      [invoiceTimeout('INV-1', errorCode)],
      ['--mode', 'REPORT', '--features', 'invoice'],
      {
        'INV-1': { case: 'ERROR', errorKind: 'AI_TIMEOUT' },
      },
    );
    expect(result.report).toMatchObject({
      features: {
        invoice: { cells: { 'TUNE/ERROR': { gates: { errorAccuracy: { numerator: correct, denominator: 1 } } } } },
      },
    });
  });

  it.each(['SCAN', 'NOT_DOCUMENT'] as const)('G4-T-VD-2h rejects invalid %s output', (errorKind) => {
    const row = invRow();
    const { header, lines } = row.final!;
    const blank = (cells: Record<string, AuditCell>) =>
      Object.fromEntries(Object.keys(cells).map((key) => [key, cell(null, 'NOT_FOUND')]));
    row.final = { header: blank(header), lines: [], taxLines: [] };
    if (errorKind === 'SCAN') row.final.header.total = cell('2200000');
    else row.final.lines.push(blank(lines[0]));
    const result = gradeFixture('invoice', [invLabel()], [row], ['--mode', 'REPORT', '--features', 'invoice'], {
      'INV-1': { case: 'ERROR', errorKind },
    });
    expect(result.report).toMatchObject({
      features: {
        invoice: { cells: { 'TUNE/ERROR': { gates: { errorAccuracy: { numerator: 0, denominator: 1 } } } } },
      },
    });
  });

  it('G4-T-VD-2h rejects EMPTY_REASON with no relations', () => {
    const { label, row } = emptyReasonFixture('AR-1');
    row.final!.relations = [];
    const result = gradeFixture(
      'access_request',
      [label],
      [row],
      ['--mode', 'REPORT', '--features', 'access_request'],
      {
        'AR-1': { case: 'ERROR', errorKind: 'EMPTY_REASON' },
      },
    );
    expect(result.report).toMatchObject({
      features: {
        access_request: { cells: { 'TUNE/ERROR': { gates: { errorAccuracy: { numerator: 0, denominator: 1 } } } } },
      },
    });
  });

  it('G4-T-VD-2i counts the wrong timeout code only against error accuracy', () => {
    const fixture = gateFixture();
    for (let index = 0; index < 9; index += 1) {
      const id = `NEW-error-${index}`;
      fixture.invoiceLabels.push(invLabel({ id, stratum: 'NEW', case: 'ERROR', errorKind: 'AI_TIMEOUT' }));
      fixture.invoiceRows.push(invoiceTimeout(id));
    }
    fixture.invoiceRows[1] = invoiceTimeout('NEW-error', 'AI.PROVIDER_UNAVAILABLE');
    const result = gradeGateFixture(fixture);
    expect(result.features.invoice).toMatchObject({
      gates: { structure: { count: 0 } },
      cells: { 'NEW/ERROR': { gates: { errorAccuracy: { numerator: 9, denominator: 10 } } } },
    });
    expect(result.exitCode).toBe(0);
  });

  it.each([
    ['missing', 9, 0],
    ['extra NEEDS_CHECK', 14, 0],
    ['extra VERIFIED', 14, 1],
  ])('G4-T-VD-3b scores a %s invoice line without a structure error', (variant, correct, verifiedWrong) => {
    const row = invRow();
    const line = row.final!.lines[0];
    if (variant === 'missing') row.final!.lines = [];
    else {
      const extra = Object.fromEntries(
        Object.entries(line).map(([name, item]) => [name, { ...item, status: 'NEEDS_CHECK' as const }]),
      );
      row.final!.lines.push(variant === 'extra VERIFIED' ? { ...extra, amount: line.amount } : extra);
    }
    const { gates } = scoreAiAudit('invoice', [invLabel()], [row], 'GATE');
    expect(gates).toMatchObject({
      accuracy: { numerator: correct, denominator: 14 },
      structure: { count: 0 },
      verifiedWrong: { count: verifiedWrong },
    });
  });

  it('G4-T-VD-3c includes blank invoice labels for accuracy and excludes them from coverage', () => {
    const label = invLabel({ lines: [], taxLines: [] });
    const row = invRow();
    for (const key of Object.keys(label.header!)) {
      if (key === 'total') continue;
      label.header![key] = null;
      row.final!.header[key] = cell(null, 'NOT_FOUND');
    }
    row.final!.lines = [];
    row.final!.taxLines = [];
    expect(scoreAiAudit('invoice', [label], [row], 'GATE').gates).toMatchObject({
      accuracy: { numerator: 6, denominator: 6 },
      coverage: { numerator: 1, denominator: 1, passed: true },
    });
  });

  it('G4-T-VD-3c includes blank ceiling labels for accuracy and excludes them from coverage', () => {
    const blank = cell(null, 'NOT_FOUND');
    const labels = [
      ceilLabel({ year: null, signedOn: null }),
      ceilLabel({ id: 'blank', year: null, signedOn: null, ceilingAmountMinor: null }),
    ];
    const rows = [
      ceilRow({ final: { year: blank, signedOn: blank, ceilingAmountMinor: cell('1500000000') } }),
      ceilRow({ id: 'blank', final: { year: blank, signedOn: blank, ceilingAmountMinor: blank } }),
    ];
    expect(scoreAiAudit('ceiling', labels, rows, 'GATE').gates).toMatchObject({
      accuracy: { numerator: 6, denominator: 6 },
      coverage: { numerator: 1, denominator: 1, passed: true },
    });
  });
});

describe('score-ai-audit (G2 offline scorer)', () => {
  it.each<[AuditCall, number]>([
    [{ pass: 'en', httpStatus: 503, errorCode: 'PROVIDER_UNAVAILABLE', parseStatus: null, injected: false }, 1],
    [{ pass: 'en', httpStatus: 503, errorCode: 'PROVIDER_UNAVAILABLE', parseStatus: null, injected: true }, 0],
    [{ pass: 'en', httpStatus: 200, errorCode: null, parseStatus: 'INVALID_JSON', injected: false }, 1],
    [{ pass: 'en', httpStatus: 200, errorCode: 'ANSWER_INVALID_NOT_JSON', parseStatus: null, injected: false }, 1],
  ])('G4-T-VD-5 observes an unselected call %j independently of final accuracy', (second, failures) => {
    const first: AuditCall = { pass: 'vi', httpStatus: 200, errorCode: null, parseStatus: 'OK', injected: false };
    const row = { ...invRow(), calls: [first, second] };
    const run = gradeFixture('invoice', [invLabel()], [row], ['--mode', 'REPORT', '--features', 'invoice'], {
      'INV-1': { case: 'HAPPY' },
    });
    expect(run.report).toMatchObject({
      features: {
        invoice: {
          cells: {
            'TUNE/HAPPY': {
              gates: {
                accuracy: { numerator: 14, denominator: 14 },
                unexpectedCalls: { count: failures },
              },
            },
          },
        },
      },
    });
  });

  it('G4-T-VD-4 requires verbatim nonblank CONTRADICTS quotes in reason or replyNote', () => {
    const quotes = [null, '', '  ', 'not in the source', 'don’t use Miro'.replace('’', "'"), "haven't used Miro"];
    const labels = quotes.map((_, i) => arLabel({ id: `Q${i}` }));
    for (const label of labels) {
      const source = label.request!.context!.requests![0];
      source.reason += ' I don’t use Miro.';
      source.replyNote = 'I haven’t used Miro.';
    }
    const rows = quotes.map((quote, i) => {
      const row = arRow({ id: `Q${i}` });
      row.final!.relations[1].quote = quote;
      return row;
    });
    const caseMap = Object.fromEntries(labels.map(({ id }) => [id, { case: 'HAPPY' }]));
    expect(
      gradeFixture('access_request', labels, rows, ['--mode', 'REPORT', '--features', 'access_request'], caseMap)
        .report,
    ).toMatchObject({
      features: {
        access_request: {
          gates: {
            accuracy: { numerator: 14, denominator: 18 },
            quoteVerbatim: { count: 4 },
            recall_CONTRADICTS: { numerator: 2, denominator: 6 },
          },
        },
      },
    });
  });

  it.each([
    [null, cell(null, 'NEEDS_CHECK'), 14, 0, true],
    [null, cell('30000', 'NEEDS_CHECK'), 13, 0, true],
    [null, cell('30000', 'VERIFIED'), 13, 1, true],
    [null, undefined, 13, 0, false],
    ['X', cell(null, 'NOT_FOUND'), 13, 0, true],
  ])(
    'G4-T-VD-3 includes taxTotal label %s with output %j in the denominator',
    (expected, field, correct, verifiedWrong, valid) => {
      const label = invLabel({ header: { ...invLabel().header, taxTotal: expected } });
      const row = invRow();
      if (field) row.final!.header.taxTotal = field;
      else delete row.final!.header.taxTotal;
      const run = gradeFixture('invoice', [label], [row], ['--mode', 'REPORT', '--features', 'invoice'], {
        'INV-1': { case: 'HAPPY' },
      });
      expect(run.report).toMatchObject({
        features: {
          invoice: {
            gates: {
              structure: { passed: valid, count: valid ? 0 : 1 },
              accuracy: { numerator: correct, denominator: 14 },
              verifiedWrong: { count: verifiedWrong },
            },
          },
        },
      });
    },
  );

  it.each([
    ['G4-T-VD-2', 'AI_UNAVAILABLE', 'AI.PROVIDER_UNAVAILABLE', null, 1],
    ['G4-T-VD-2', 'AI_UNAVAILABLE', 'AI.PROVIDER_TIMEOUT', null, 0],
    ['G4-T-VD-2f', 'SCAN', 'AI.SOURCE_UNREADABLE', { unreadable: true }, 1],
  ])('%s scores ceiling %s and invocation %s', (_vd, kind, code, final, correct) => {
    const row = {
      ...ceilRow({
        final,
        httpStatus: kind === 'SCAN' ? 200 : 503,
        invocation: { ...okInv, status: 'FAILED', errorCode: code },
      }),
      calls: [
        {
          pass: 'single' as const,
          httpStatus: kind === 'SCAN' ? 422 : 503,
          errorCode: kind === 'SCAN' ? 'DOCUMENT_UNREADABLE' : 'PROVIDER_UNAVAILABLE',
          parseStatus: null,
          injected: kind !== 'SCAN',
        },
      ],
    };
    const result = gradeFixture('ceiling', [ceilLabel()], [row], ['--mode', 'REPORT', '--features', 'ceiling'], {
      'C-1': { case: 'ERROR', errorKind: kind },
    });
    expect(result.report).toMatchObject({
      features: {
        ceiling: {
          ...(kind === 'SCAN' ? { gates: { structure: { passed: true } } } : {}),
          cells: {
            'TUNE/ERROR': {
              gates: { errorAccuracy: { numerator: correct, denominator: 1 }, unexpectedCalls: { count: 0 } },
            },
          },
        },
      },
    });
  });

  it('G4-T-VD-2b exempts invoice SCAN 422 and checks BE failure code', () => {
    const row = {
      ...invRow({ final: null, invocation: { ...okInv, status: 'FAILED', errorCode: 'AI.SOURCE_UNREADABLE' } }),
      calls: [
        { pass: 'vi' as const, httpStatus: 422, errorCode: 'DOCUMENT_UNREADABLE', parseStatus: null, injected: false },
      ],
    };
    expect(
      gradeFixture('invoice', [invLabel()], [row], ['--mode', 'REPORT', '--features', 'invoice'], {
        'INV-1': { case: 'ERROR', errorKind: 'SCAN' },
      }).report,
    ).toMatchObject({
      features: {
        invoice: {
          cells: { 'TUNE/ERROR': { gates: { errorAccuracy: { numerator: 1 }, unexpectedCalls: { count: 0 } } } },
        },
      },
    });
  });

  it('G4-T-VD-2c rejects ceiling NOT_DOCUMENT with a missing signedOn key', () => {
    const row = ceilRow({ final: { year: cell(null, 'NOT_FOUND'), ceilingAmountMinor: cell(null, 'NOT_FOUND') } });
    expect(
      gradeFixture('ceiling', [ceilLabel()], [row], ['--mode', 'REPORT', '--features', 'ceiling'], {
        'C-1': { case: 'ERROR', errorKind: 'NOT_DOCUMENT' },
      }).report,
    ).toMatchObject({
      features: { ceiling: { cells: { 'TUNE/ERROR': { gates: { errorAccuracy: { numerator: 0 } } } } } },
    });
  });

  it.each([
    ['G4-T-VD-2d', cell('200000', 'VERIFIED'), cell('2200000'), 0],
    ['G4-T-VD-2d', cell('200000', 'NEEDS_CHECK'), cell('2200000'), 1],
    ["G4-T-VD-2d'", cell('200000', 'NEEDS_CHECK'), cell('1'), 0],
  ])('%s scores HYBRID using image-only and other VERIFIED cells', (_vd, tax, total, correct) => {
    const row = invRow();
    row.final!.header.taxTotal = tax;
    row.final!.header.total = total;
    expect(
      gradeFixture('invoice', [invLabel()], [row], ['--mode', 'REPORT', '--features', 'invoice'], {
        'INV-1': { case: 'ERROR', errorKind: 'HYBRID', imageOnlyFields: ['header.taxTotal'] },
      }).report,
    ).toMatchObject({
      features: { invoice: { cells: { 'TUNE/ERROR': { gates: { errorAccuracy: { numerator: correct } } } } } },
    });
  });

  it('G4-T-VD-2e rejects EMPTY_REASON with a CONSISTENT relation', () => {
    const label = arLabel();
    label.request!.context!.requests![0].reason = ' ';
    label.request!.context!.requests![0].replyNote = null;
    expect(
      gradeFixture('access_request', [label], [arRow()], ['--mode', 'REPORT', '--features', 'access_request'], {
        'AR-1': { case: 'ERROR', errorKind: 'EMPTY_REASON' },
      }).report,
    ).toMatchObject({
      features: { access_request: { cells: { 'TUNE/ERROR': { gates: { errorAccuracy: { numerator: 0 } } } } } },
    });
  });

  it('G4-T-VD-1 fails NEW/HAPPY accuracy even with pooled 90% accuracy', () => {
    const label = invLabel({ lines: [], taxLines: [{ label: 'VAT', rate: '10', amount: '200000' }] });
    const happy = {
      ...label,
      lines: [{ description: 'Gói Cloud', quantity: '2', unitPrice: '1000000', amount: '2000000' }],
      taxLines: [],
    };
    const happyRow = (id: string) => {
      const row = invRow({ id });
      row.final!.taxLines = [];
      delete row.final!.lines[0].period;
      return row;
    };
    const regressed = happyRow('new');
    regressed.final!.header.subtotal = cell('1', 'NEEDS_CHECK');
    regressed.final!.header.total = cell('1', 'NEEDS_CHECK');
    const errors = (['NEW', 'REUSED'] as const).flatMap((stratum) =>
      Array.from({ length: 3 }, (_, index) => ({
        label: { ...label, id: `${stratum}-${index}`, stratum, case: 'ERROR' as const, errorKind: 'SCAN' as const },
        row: invRow({
          id: `${stratum}-${index}`,
          final: null,
          invocation: { ...okInv, status: 'FAILED', errorCode: 'AI.SOURCE_UNREADABLE' },
        }),
      })),
    );
    const result = gradeFixture(
      'invoice',
      [
        { ...happy, id: 'new', stratum: 'NEW', case: 'HAPPY' },
        { ...happy, id: 'reused', stratum: 'REUSED', case: 'HAPPY' },
        ...errors.map(({ label: errorLabel }) => errorLabel),
      ],
      [regressed, happyRow('reused'), ...errors.map(({ row }) => row)],
      ['--mode', 'GATE', '--features', 'invoice'],
    );
    expect(result.exitCode).toBe(1);
    expect(result.report).toMatchObject({
      features: {
        invoice: {
          cells: {
            'NEW/HAPPY': { gates: { accuracy: { passed: false, numerator: 8, denominator: 10 } } },
            'REUSED/HAPPY': { gates: { accuracy: { passed: true, numerator: 10, denominator: 10 } } },
          },
        },
      },
    });
  });

  it('G4-T-VD-1b reports a missing cell without failing REPORT', () => {
    const labels: InvoiceLabel[] = [{ ...invLabel(), stratum: 'NEW', case: 'HAPPY' }];
    expect(gradeFixture('invoice', labels, [invRow()], ['--mode', 'GATE', '--features', 'invoice'])).toMatchObject({
      exitCode: 1,
      report: { features: { invoice: { cells: { 'REUSED/ERROR': { gates: { samples: { detail: 'thiếu ô' } } } } } } },
    });
    expect(
      gradeFixture('invoice', labels, [invRow()], ['--mode', 'REPORT', '--features', 'invoice'], {
        'INV-1': { case: 'HAPPY' },
      }).exitCode,
    ).toBe(0);
  });

  it('G4-T-VD-1c rejects A/B labels in different case groups', () => {
    const a: AccessRequestLabel = {
      ...arLabel({ id: 'A', pairGroup: 'P', variant: 'A' }),
      stratum: 'NEW',
      case: 'HAPPY',
    };
    const b: AccessRequestLabel = {
      ...arLabel({ id: 'B', pairGroup: 'P', variant: 'B' }),
      stratum: 'NEW',
      case: 'ERROR',
      errorKind: 'EMPTY_REASON',
    };
    expect(
      gradeFixture(
        'access_request',
        [a, b],
        [arRow({ id: 'A' }), arRow({ id: 'B' })],
        ['--mode', 'GATE', '--features', 'access_request'],
      ).exitCode,
    ).toBe(2);
  });

  it('G4-T-VD-1d rejects zero coverage denominators in GATE', () => {
    const result = gradeFixture(
      'ceiling',
      [{ ...ceilLabel(), stratum: 'NEW', case: 'HAPPY' }],
      [ceilRow({ final: { year: cell('2026'), ceilingAmountMinor: cell('1'), signedOn: cell('2025-01-01') } })],
      ['--mode', 'GATE', '--features', 'ceiling', '--legacy-dataset-root', '@fixture', '--legacy-out-dir', '@fixture'],
    );
    expect(result.report).toMatchObject({
      features: {
        ceiling: {
          cells: {
            'NEW/HAPPY': {
              gates: {
                coverage: { passed: false, detail: 'mẫu số 0' },
              },
            },
          },
        },
      },
    });
  });

  it('G4-T-VD-1e and VD-1f use case-map beside holdout labels for only selected features', () => {
    const labels = [ceilLabel(), ceilLabel({ id: 'outside-map' })];
    const rows = [
      ceilRow({ final: { year: cell('2026'), ceilingAmountMinor: cell('1'), signedOn: cell('2025-01-01') } }),
      ceilRow({ id: 'outside-map' }),
    ];
    const caseMap = { 'C-1': { case: 'HAPPY' } };
    expect(gradeFixture('ceiling', labels, rows, ['--mode', 'REPORT', '--features', 'ceiling'], caseMap)).toMatchObject(
      {
        exitCode: 0,
        report: {
          features: { ceiling: { totalCases: 2, unclassifiedCases: 1, cells: { 'TUNE/HAPPY': { totalCases: 1 } } } },
        },
      },
    );
    expect(
      gradeFixture('ceiling', labels, rows, ['--mode', 'REPORT', '--features', 'ceiling', '--all'], caseMap).exitCode,
    ).toBe(2);
  });

  it('G4-T-VD-1g only scores stored TERM in GATE when labelled', () => {
    const label: AccessRequestLabel = { ...arLabel(), stratum: 'NEW', case: 'HAPPY' };
    const row = arRow();
    const term = { requestRef: 'R001', factCode: 'TERM', person: null, relation: 'CONSISTENT' } as const;
    row.final!.relations.push({ ...term, quote: null });
    const run = (mode: string, input = label) =>
      gradeFixture('access_request', [input], [row], ['--mode', mode, '--features', 'access_request'], {
        'AR-1': { case: 'HAPPY' },
      });
    expect(run('REPORT').report).toMatchObject({
      features: {
        access_request: { gates: { structure: { passed: true }, accuracy: { numerator: 3, denominator: 3 } } },
      },
    });
    expect(run('GATE').report).toMatchObject({
      features: {
        access_request: {
          errorsById: { 'AR-1': [{ kind: 'EXTRA_OUTPUT_KEY' }, { kind: 'WRONG_NON_SILENT' }] },
        },
      },
    });
    expect(run('GATE', { ...label, expect: { ...label.expect, storedRelations: [term] } }).report).toMatchObject({
      features: { access_request: { gates: { accuracy: { numerator: 4, denominator: 4 } } } },
    });
  });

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

  describe('ARA-V5 tooling (factId, REPORT strata, modelRelations)', () => {
    function duplicateFactCase(includeFactId: boolean) {
      const label = arLabel({
        id: 'AR-DUP',
        stratum: 'NEW',
        case: 'HAPPY',
        request: {
          context: {
            requests: [{ ref: 'R001', reason: 'Dùng Figma, không dùng Miro.', replyNote: null }],
            facts: [
              { id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Figma' },
              { id: 'F02', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Miro' },
            ],
            relationTasks: [
              { key: 'R001_F01', requestRef: 'R001', factId: 'F01' },
              { key: 'R001_F02', requestRef: 'R001', factId: 'F02' },
            ],
            pairTasks: [],
            questionSlots: [],
          },
        },
        expect: {
          relations: { R001_F01: 'CONSISTENT', R001_F02: 'CONTRADICTS' },
        },
      });
      const row = arRow({
        id: 'AR-DUP',
        calls: [{ pass: 'single', httpStatus: 200, errorCode: null, parseStatus: 'OK', injected: false }],
        final: {
          relations: [
            {
              requestRef: 'R001',
              factCode: 'SAME_GROUP_HELD',
              person: null,
              ...(includeFactId ? { factId: 'F01' } : {}),
              relation: 'CONSISTENT',
              quote: 'Dùng Figma',
            },
            {
              requestRef: 'R001',
              factCode: 'SAME_GROUP_HELD',
              person: null,
              ...(includeFactId ? { factId: 'F02' } : {}),
              relation: 'CONTRADICTS',
              quote: 'không dùng Miro',
            },
          ],
          readings: [],
          pairs: [],
          questions: [],
        },
      });
      return { label, row };
    }

    it('scores two facts of the same (requestRef, factCode, person) using factId', () => {
      const { label, row } = duplicateFactCase(true);
      const report = scoreAiAudit('access_request', [label], [row], 'REPORT');
      expect(report.gates.structure.count).toBe(0);
      expect(report.gates.accuracy).toMatchObject({ numerator: 2, denominator: 2 });
    });

    it('fails duplicate facts when old cases.jsonl lacks factId', () => {
      const { label, row } = duplicateFactCase(false);
      const report = scoreAiAudit('access_request', [label], [row], 'REPORT');
      expect(report.gates.structure.passed).toBe(false);
      expect(report.gates.accuracy.numerator).toBe(0);
    });

    it('preserves NEW and REUSED strata in REPORT mode from labels.json and case-map.json', () => {
      const labels = [arLabel({ id: 'N1', stratum: 'NEW' }), arLabel({ id: 'R1' })];
      const rows = [
        {
          ...arRow({ id: 'N1' }),
          calls: [{ pass: 'single' as const, httpStatus: 200, errorCode: null, parseStatus: 'OK', injected: false }],
        },
        {
          ...arRow({ id: 'R1' }),
          calls: [{ pass: 'single' as const, httpStatus: 200, errorCode: null, parseStatus: 'OK', injected: false }],
        },
      ];
      const result = gradeFixture(
        'access_request',
        labels,
        rows,
        ['--mode', 'REPORT', '--features', 'access_request'],
        {
          N1: { case: 'HAPPY' },
          R1: { case: 'HAPPY', stratum: 'REUSED' },
        },
      );
      expect(result.exitCode).toBe(0);
      expect(result.report).toMatchObject({
        features: {
          access_request: {
            cells: {
              'NEW/HAPPY': { totalCases: 1 },
              'REUSED/HAPPY': { totalCases: 1 },
            },
          },
        },
      });
    });

    it('reports modelRelations per stratum excluding TERM and deterministic storedRelations', () => {
      const callOk = [
        { pass: 'single' as const, httpStatus: 200, errorCode: null, parseStatus: 'OK', injected: false },
      ];
      const newLabel = arLabel({
        id: 'N1',
        stratum: 'NEW',
        case: 'HAPPY',
        expect: {
          relations: { R001_F01: 'CONSISTENT', R001_F02: 'CONTRADICTS' },
          storedRelations: [
            { requestRef: 'R001', factCode: 'TERM', person: null, relation: 'CONSISTENT' },
            { requestRef: 'R001', factCode: 'EXISTING_UNUSED', person: null, relation: 'CONTRADICTS' },
          ],
        },
      });
      newLabel.request!.context!.facts = newLabel.request!.context!.facts!.slice(0, 2);
      newLabel.request!.context!.relationTasks = newLabel.request!.context!.relationTasks!.slice(0, 2);
      const newRow = arRow({ id: 'N1', calls: callOk });
      newRow.final!.relations = [
        ...newRow.final!.relations.slice(0, 2),
        { requestRef: 'R001', factCode: 'TERM', person: null, relation: 'SILENT', quote: null },
        { requestRef: 'R001', factCode: 'EXISTING_UNUSED', person: null, relation: 'SILENT', quote: null },
      ];

      const reusedLabel = arLabel({
        id: 'R1',
        stratum: 'REUSED',
        case: 'HAPPY',
        expect: { relations: { R001_F01: 'CONSISTENT' } },
      });
      reusedLabel.request!.context!.facts = reusedLabel.request!.context!.facts!.slice(0, 1);
      reusedLabel.request!.context!.relationTasks = reusedLabel.request!.context!.relationTasks!.slice(0, 1);
      const reusedRow = arRow({ id: 'R1', calls: callOk });
      reusedRow.final!.relations = [
        reusedRow.final!.relations[0],
        { requestRef: 'R001', factCode: 'TERM', person: null, relation: 'CONSISTENT', quote: null },
      ];

      const result = gradeFixture(
        'access_request',
        [newLabel, reusedLabel],
        [newRow, reusedRow],
        ['--mode', 'REPORT', '--features', 'access_request'],
        { N1: { case: 'HAPPY', stratum: 'NEW' }, R1: { case: 'HAPPY', stratum: 'REUSED' } },
      );
      expect(result.exitCode).toBe(0);
      expect(result.report).toMatchObject({
        features: {
          access_request: {
            modelRelations: {
              NEW: {
                accuracy: { numerator: 2, denominator: 2 },
                wrongNonSilent: { count: 0 },
              },
              REUSED: {
                accuracy: { numerator: 1, denominator: 1 },
                wrongNonSilent: { count: 0 },
              },
              ALL: {
                accuracy: { numerator: 3, denominator: 3 },
                wrongNonSilent: { count: 0 },
              },
            },
          },
        },
      });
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
