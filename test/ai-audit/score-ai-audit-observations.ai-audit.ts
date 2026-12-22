import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type {
  AnalysisContextV2,
  AnalysisParsedV2,
  InvoiceParsedV2,
} from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { loadRunnerAnalysisContext, observeAnalysis } from './ai-audit-analysis-observations';
import { observeCeiling, observeInvoice, selectInvoicePass } from './ai-audit-document-observations';

const ok = { httpStatus: 200, errorCode: null, parseStatus: 'OK', injected: false };
const both = (value: string) => ({
  header: { taxTotal: { value, status: 'VERIFIED' as const } },
  lines: [],
  taxLines: [],
});
const invoiceLabel = { id: 'I', header: { taxTotal: '30000' }, lines: [], taxLines: [] };
const day = '2026-12-18';
const invoice: InvoiceParsedV2 = {
  sourceText: 'VND 30000 -30000',
  textTruncated: false,
  pageCount: 1,
  lines: [],
  header: {
    vendorInvoiceNumber: null,
    issuedOn: null,
    sellerName: null,
    currency: { text: 'VND' },
    subtotal: null,
    taxTotal: { text: '30000' },
    total: null,
  },
};

const context: AnalysisContextV2 = {
  requests: [
    {
      ref: 'R001',
      softwareName: 'Canva',
      planName: '',
      termLabel: null,
      reason: 'Em đang dùng Figma để vẽ giao diện, cần thêm Canva làm ấn phẩm',
      replyNote: null,
    },
  ],
  facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Đang giữ Figma' }],
  relationTasks: [{ key: 'R001_F01', requestRef: 'R001', factId: 'F01' }],
  pairTasks: [],
  questionSlots: [],
};
const parsed: AnalysisParsedV2 = {
  readings: { R001: { purpose: 'STATES_TASK', quote: 'vẽ giao diện' } },
  relations: { R001_F01: { relation: 'CONSISTENT', quote: 'đang dùng Figma để vẽ giao diện' } },
  pairs: {},
  questions: {},
};
const label = { id: 'A', request: { context }, expect: { relations: { R001_F01: 'CONSISTENT' as const } } };
const held = { requestRef: 'R001', factCode: 'SAME_GROUP_HELD', person: null, relation: 'CONSISTENT' };

function withFacts(facts: unknown[] | undefined, operation: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'g4-analysis-'));
  try {
    if (facts)
      writeFileSync(join(dir, 'analysis-facts.json'), JSON.stringify({ schema: 1, cases: { A: { R001: { facts } } } }));
    operation(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

it('G4-T-VD-6(a) selects by normalized labelled values and identifies equal results', () => {
  expect(selectInvoicePass(invoiceLabel, { vi: both('30000.0'), en: both('10000') }, both('30000'))).toBe('vi');
  expect(selectInvoicePass(invoiceLabel, { vi: both('30000'), en: both('30000') }, both('30000'))).toBe('AMBIGUOUS');
});

it('G4-T-VD-6(b1) records quoteable model relations before and after BE checks', () => {
  withFacts(undefined, (dir) => {
    const result = observeAnalysis(label, loadRunnerAnalysisContext(dir, label.id, context), parsed, ok);
    expect(result).toMatchObject({ layer1: { relations: [held] }, layer2: { relations: [held] }, layer4: label });
  });
});

it('G4-T-VD-6(b3) excludes the labelled TERM fact and its task from the model request', () => {
  const term: AnalysisContextV2['facts'][number] = {
    id: 'F02',
    code: 'TERM',
    requestRef: 'R001',
    label: '6 tháng',
  };
  const wire = {
    ...context,
    facts: [...context.facts, term],
    relationTasks: [...context.relationTasks, { key: 'R001_F02', requestRef: 'R001', factId: 'F02' }],
  };
  withFacts([{ id: 'F02', code: 'TERM', value: 6 }], (dir) => {
    const loaded = loadRunnerAnalysisContext(dir, label.id, wire);
    expect(loaded.wire.facts).toEqual(context.facts);
    expect(loaded.wire.relationTasks).toEqual(context.relationTasks);
  });
});

it.each([
  ['G4-T-VD-6(b2)', [{ code: 'TERM', value: 6 }], 'CONSISTENT', undefined],
  ['G4-T-VD-6(c)', [{ code: 'TERM' }], 'SILENT', 'MISSING_FACT_VALUE'],
  ['G4-T-VD-6(c)', [], undefined, undefined],
])('%s loads the TERM fact from the runner sidecar %j', (_id, facts, relation, harness) => {
  withFacts(facts, (dir) => {
    const wire = {
      ...context,
      requests: [
        { ...context.requests[0], reason: `${context.requests[0].reason} trong 6 tháng`, termLabel: '6 tháng' },
      ],
    };
    const loaded = loadRunnerAnalysisContext(dir, label.id, wire);
    expect(loaded.wire.relationTasks).toEqual(context.relationTasks);
    const result = observeAnalysis(label, loaded, parsed, ok);
    expect(result).toMatchObject({ layer1: { relations: [held] }, layer2: { relations: [held] } });
    const term = result.final?.relations.find(({ factCode }) => factCode === 'TERM');
    if (relation) expect(term).toMatchObject({ requestRef: 'R001', person: null, relation });
    else expect(term).toBeUndefined();
    if (harness) expect(result.harness).toBe(harness);
  });
});

it('G4-T-VD-6(d) records ceiling sourceText at layer 1', () => {
  const call = {
    ...ok,
    sourceText: 'Dự toán 2027',
    parsed: { year: { text: '2027' }, ceilingAmount: null, signedOn: null },
  };
  expect(observeCeiling({ id: 'C' }, call, null)).toMatchObject({ layer1: { sourceText: call.sourceText } });
});

it('G4-T-VD-6(e) records an invoice sign conflict as BE_DOWNGRADE', () => {
  const result = observeInvoice(
    invoiceLabel,
    [{ ...ok, locale: 'vi', parsed: invoice, textSource: 'PDF_TEXT' }],
    both('30000'),
    day,
  );
  expect(result).toMatchObject({
    passes: {
      vi: {
        layer1: { values: { 'header.taxTotal': { value: '30000' } } },
        layer2: { fields: { taxTotal: { status: 'NEEDS_CHECK', value: null } } },
        issues: [{ code: 'BE_DOWNGRADE', fieldPath: 'header.taxTotal' }],
      },
    },
  });
});

it('G4-T-VD-6(f) distinguishes missing model keys from payload rejection', () => {
  const wire: AnalysisContextV2 = {
    ...context,
    facts: [...context.facts, { id: 'F02', code: 'DEPT_HAS_EQUIVALENT', requestRef: 'R001', label: 'Có Miro' }],
    relationTasks: [...context.relationTasks, { key: 'R001_F02', requestRef: 'R001', factId: 'F02' }],
  };
  const withExpected = { ...label, expect: { relations: { ...label.expect.relations, R001_F02: 'SILENT' as const } } };
  withFacts(undefined, (dir) => {
    const result = observeAnalysis(withExpected, loadRunnerAnalysisContext(dir, label.id, wire), parsed, ok);
    expect(result.issues).toEqual([
      expect.objectContaining({ code: 'PAYLOAD_REJECTED' }),
      expect.objectContaining({ code: 'MODEL', key: ['R001', 'DEPT_HAS_EQUIVALENT', null] }),
    ]);
  });
});
