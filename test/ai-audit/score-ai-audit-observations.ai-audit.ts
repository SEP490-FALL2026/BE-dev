import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type {
  AnalysisContextV2,
  AnalysisParsedV2,
  InvoiceParsedV2,
} from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import { loadRunnerAnalysisContext, observeAnalysis } from './ai-audit-analysis-observations';
import {
  callsForInvocation,
  checkInvoiceSourceText,
  chooseInvoicePass,
  observeCeiling,
  observeInvoice,
  selectInvoicePass,
} from './ai-audit-document-observations';
import { needsRefresh, SESSION_REFRESH_MS } from './ai-audit-session';
import { rebuildAccessRequestRowFromRaw } from '../../scripts/dev/rebuild-ai-audit-final';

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

describe('ARA-V5 / INV-90 tooling updates', () => {
  it('attaches factId in relationTasks order for duplicate (requestRef, factCode, person) facts', () => {
    const wire: AnalysisContextV2 = {
      ...context,
      requests: [
        {
          ...context.requests[0],
          reason: 'Em đang dùng Figma để vẽ giao diện, em chưa được cấp Miro.',
        },
      ],
      facts: [
        { id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Figma' },
        { id: 'F02', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Miro' },
      ],
      relationTasks: [
        { key: 'R001_F01', requestRef: 'R001', factId: 'F01' },
        { key: 'R001_F02', requestRef: 'R001', factId: 'F02' },
      ],
    };
    const answer: AnalysisParsedV2 = {
      readings: { R001: { purpose: 'STATES_TASK', quote: 'vẽ giao diện' } },
      relations: {
        R001_F01: { relation: 'CONSISTENT', quote: 'đang dùng Figma' },
        R001_F02: { relation: 'CONTRADICTS', quote: 'chưa được cấp Miro' },
      },
      pairs: {},
      questions: {},
    };
    const dupLabel = {
      id: 'DUP',
      request: { context: wire },
      expect: { relations: { R001_F01: 'CONSISTENT' as const, R001_F02: 'CONTRADICTS' as const } },
    };
    withFacts(undefined, (dir) => {
      const result = observeAnalysis(dupLabel, loadRunnerAnalysisContext(dir, dupLabel.id, wire), answer, ok);
      expect(result.final?.relations).toEqual([
        expect.objectContaining({
          requestRef: 'R001',
          factCode: 'SAME_GROUP_HELD',
          factId: 'F01',
          relation: 'CONSISTENT',
        }),
        expect.objectContaining({
          requestRef: 'R001',
          factCode: 'SAME_GROUP_HELD',
          factId: 'F02',
          relation: 'CONTRADICTS',
        }),
      ]);
      const rebuilt = rebuildAccessRequestRowFromRaw(
        { feature: 'access_request', id: dupLabel.id, businessDate: day, ...result },
        dir,
      );
      expect(rebuilt.final?.relations).toEqual(result.final?.relations);
    });
  });

  it('attaches deterministic held reading to every fact in the same (requestRef, factCode, person) group', () => {
    const wire: AnalysisContextV2 = {
      ...context,
      requests: [{ ...context.requests[0], reason: 'Em không có phần mềm nào.' }],
      facts: [
        { id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Figma' },
        { id: 'F02', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Miro' },
      ],
      relationTasks: [
        { key: 'R001_F01', requestRef: 'R001', factId: 'F01' },
        { key: 'R001_F02', requestRef: 'R001', factId: 'F02' },
      ],
    };
    const dupLabel = {
      id: 'DET',
      request: { context: wire },
      expect: { relations: { R001_F01: 'CONTRADICTS' as const, R001_F02: 'CONTRADICTS' as const } },
    };
    const dir = mkdtempSync(join(tmpdir(), 'g4-det-'));
    try {
      writeFileSync(
        join(dir, 'analysis-facts.json'),
        JSON.stringify({
          schema: 1,
          cases: {
            DET: {
              R001: {
                facts: [
                  { id: 'F01', code: 'SAME_GROUP_HELD' },
                  { id: 'F02', code: 'SAME_GROUP_HELD' },
                ],
              },
            },
          },
        }),
      );
      const result = observeAnalysis(dupLabel, loadRunnerAnalysisContext(dir, dupLabel.id, wire), null, {
        ...ok,
        parseStatus: null,
      });
      expect(result.final?.relations).toEqual([
        expect.objectContaining({
          requestRef: 'R001',
          factCode: 'SAME_GROUP_HELD',
          factId: 'F01',
          relation: 'CONTRADICTS',
        }),
        expect.objectContaining({
          requestRef: 'R001',
          factCode: 'SAME_GROUP_HELD',
          factId: 'F02',
          relation: 'CONTRADICTS',
        }),
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('needsRefresh returns true only when session age exceeds 10 minutes', () => {
    const start = 1_000_000;
    expect(SESSION_REFRESH_MS).toBe(10 * 60 * 1000);
    expect(needsRefresh(start, start)).toBe(false);
    expect(needsRefresh(start, start + SESSION_REFRESH_MS - 1)).toBe(false);
    expect(needsRefresh(start, start + SESSION_REFRESH_MS)).toBe(false);
    expect(needsRefresh(start, start + SESSION_REFRESH_MS + 1)).toBe(true);
  });

  it('callsForInvocation isolates interleaved calls by invocationId', () => {
    const map = new Map([
      [
        'inv-44',
        [{ ...ok, invocationId: 'inv-44', locale: 'vi' as const, parsed: invoice, textSource: 'PDF_TEXT' as const }],
      ],
      [
        'inv-48',
        [{ ...ok, invocationId: 'inv-48', locale: 'vi' as const, parsed: invoice, textSource: 'PDF_TEXT' as const }],
      ],
    ]);
    expect(callsForInvocation(map, 'inv-48').map((c) => c.invocationId)).toEqual(['inv-48']);
    expect(callsForInvocation(map, 'inv-missing')).toEqual([]);
    expect(callsForInvocation(map, null)).toEqual([]);
  });

  it('chooseInvoicePass selects vi/en using product invoiceLocale and canPreferSecondPass', () => {
    const vndParsed: InvoiceParsedV2 = {
      ...invoice,
      sourceText: 'Total 1.000.000 VND',
      header: { ...invoice.header, currency: { text: 'VND' }, total: { text: '1.000.000' } },
    };
    expect(
      chooseInvoicePass(
        [
          { ...ok, locale: 'vi', parsed: vndParsed, textSource: 'PDF_TEXT' },
          { ...ok, locale: 'en', parsed: vndParsed, textSource: 'PDF_TEXT' },
        ],
        day,
      ),
    ).toBe('vi');

    const usdVi: InvoiceParsedV2 = {
      ...invoice,
      sourceText: 'INV-100 Total 1,200.50 USD',
      header: {
        ...invoice.header,
        vendorInvoiceNumber: { text: 'INV-100' },
        currency: { text: 'USD' },
        total: { text: '1,200.50' },
      },
    };
    const usdEnConflict: InvoiceParsedV2 = {
      ...usdVi,
      sourceText: 'INV-100 INV-200 Total 1,200.50 USD',
      header: { ...usdVi.header, vendorInvoiceNumber: { text: 'INV-200' } },
    };
    expect(
      chooseInvoicePass(
        [
          { ...ok, locale: 'vi', parsed: usdVi, textSource: 'PDF_TEXT' },
          { ...ok, locale: 'en', parsed: usdVi, textSource: 'PDF_TEXT' },
        ],
        day,
      ),
    ).toBe('en');
    expect(
      chooseInvoicePass(
        [
          { ...ok, locale: 'vi', parsed: usdVi, textSource: 'PDF_TEXT' },
          { ...ok, locale: 'en', parsed: usdEnConflict, textSource: 'PDF_TEXT' },
        ],
        day,
      ),
    ).toBe('vi');
  });

  it('checkInvoiceSourceText flags missing invoice number or empty text only for HAPPY PDF_TEXT non-injected cases', () => {
    const happyLabel = {
      ...invoiceLabel,
      case: 'HAPPY' as const,
      textSource: 'PDF_TEXT' as const,
      header: { vendorInvoiceNumber: 'INV-48' },
    };
    expect(checkInvoiceSourceText(happyLabel, 'PDF_TEXT', 'Invoice INV-48 total 100', false)).toBeNull();
    expect(checkInvoiceSourceText(happyLabel, 'PDF_TEXT', 'Invoice INV-44 total 100', false)).toEqual({
      code: 'MISSING_INVOICE_NUMBER',
      expected: 'INV-48',
    });
    expect(checkInvoiceSourceText(happyLabel, 'PDF_TEXT', '   ', false)).toEqual({
      code: 'EMPTY_SOURCE_TEXT',
      expected: 'INV-48',
    });
    expect(checkInvoiceSourceText(happyLabel, 'PDF_TEXT', null, false)).toEqual({
      code: 'EMPTY_SOURCE_TEXT',
      expected: 'INV-48',
    });
    expect(checkInvoiceSourceText({ ...happyLabel, case: 'ERROR' }, 'PDF_TEXT', 'wrong', false)).toBeNull();
    expect(checkInvoiceSourceText(happyLabel, 'OCR', 'wrong', false)).toBeNull();
    expect(checkInvoiceSourceText({ ...happyLabel, textSource: 'OCR' }, 'PDF_TEXT', 'wrong', false)).toBeNull();
    expect(checkInvoiceSourceText(happyLabel, 'PDF_TEXT', 'wrong', true)).toBeNull();
    expect(checkInvoiceSourceText({ ...happyLabel, header: {} }, 'PDF_TEXT', 'wrong', false)).toBeNull();

    const obs = observeInvoice(
      happyLabel,
      [
        {
          ...ok,
          locale: 'vi',
          parsed: { ...invoice, sourceText: 'Invoice INV-44 total 100' },
          textSource: 'PDF_TEXT',
        },
      ],
      both('30000'),
      day,
    );
    expect(obs.sourceCheck).toEqual({ code: 'MISSING_INVOICE_NUMBER', expected: 'INV-48' });
    expect(obs.layer3.selectedPass).toBe('vi');
  });
});
