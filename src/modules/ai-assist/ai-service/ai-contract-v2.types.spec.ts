import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  accessRequestAnalysisRequestV2Schema,
  accessRequestAnalysisResponseV2Schema,
  invoiceExtractionRequestV2Schema,
  invoiceExtractionResponseV2Schema,
  aiServiceErrorV2Schema,
} from './ai-contract-v2.types';

const fixtures = join(process.cwd(), 'test/fixtures/ai-contract-v2');
const read = (name: string): unknown => JSON.parse(readFileSync(join(fixtures, name), 'utf8'));
const analysis = () => accessRequestAnalysisRequestV2Schema.parse(read('analysis.request.json'));

describe('AI contract v2', () => {
  it.each([
    ['analysis.request.json', accessRequestAnalysisRequestV2Schema],
    ['analysis.request.non-bmp.json', accessRequestAnalysisRequestV2Schema],
    ['analysis.response.ok.json', accessRequestAnalysisResponseV2Schema],
    ['analysis.response.invalid-json.json', accessRequestAnalysisResponseV2Schema],
    ['invoice.request.json', invoiceExtractionRequestV2Schema],
    ['invoice.response.ok.json', invoiceExtractionResponseV2Schema],
    ['invoice.response.ok.v2.json', invoiceExtractionResponseV2Schema],
  ])('reads the golden %s without discarding fields', (name, schema) => {
    expect(schema.parse(read(name))).toEqual(read(name));
  });

  it.each([fixtures, join(process.cwd(), 'docs/reviews/redesign/w5-ai-2026-11-29/contract-v2')])(
    'keeps every golden byte at the published SHA-256, including service refusals: %s',
    (root) => {
      const entries = readFileSync(join(root, 'MANIFEST.sha256'), 'utf8').trim().split('\n');
      const files = readdirSync(root).filter((name) => name.endsWith('.json'));
      expect(entries).toHaveLength(files.length);
      expect(entries.map((entry) => entry.split('  ')[1]).sort()).toEqual(files.sort());
      for (const entry of entries) {
        const [digest, name] = entry.split('  ');
        expect(
          createHash('sha256')
            .update(readFileSync(join(root, name)))
            .digest('hex'),
        ).toBe(digest);
        if (name.startsWith('error.')) {
          const body: unknown = JSON.parse(readFileSync(join(root, name), 'utf8'));
          expect(aiServiceErrorV2Schema.parse(body)).toEqual(body);
        }
      }
    },
  );

  it('accepts up to three tax lines in v2 and retains the strict v1 contract', () => {
    const legacy = invoiceExtractionResponseV2Schema.parse(read('invoice.response.ok.json'));
    const parsed = legacy.parsed!;
    const tax = { label: { text: 'VAT' }, rate: { text: '10' }, amount: { text: '12.00' } };
    const withTaxes = (taxLines: unknown[]) => ({
      ...legacy,
      schemaVersion: 'inv-schema-v2',
      parsed: { ...parsed, header: { ...parsed.header, taxLines } },
    });
    expect(invoiceExtractionResponseV2Schema.safeParse(withTaxes([tax, tax, tax])).success).toBe(true);
    expect(invoiceExtractionResponseV2Schema.safeParse(withTaxes([tax, tax, tax, tax])).success).toBe(false);
    expect(invoiceExtractionResponseV2Schema.safeParse({ ...legacy, schemaVersion: 'inv-schema-v2' }).success).toBe(
      false,
    );
    expect(
      invoiceExtractionResponseV2Schema.safeParse({ ...withTaxes([]), schemaVersion: 'inv-schema-v1' }).success,
    ).toBe(false);
    expect(invoiceExtractionResponseV2Schema.parse(legacy)).toEqual(legacy);
  });

  it('keeps the two BE golden v2 files byte-identical', () => {
    expect(readFileSync(join(fixtures, 'invoice.response.ok.v2.json'))).toEqual(
      readFileSync(
        join(process.cwd(), 'docs/reviews/redesign/w5-ai-2026-11-29/contract-v2/invoice.response.ok.v2.json'),
      ),
    );
  });

  it('counts non-BMP characters as code points and refuses one character over the limit', () => {
    const input = analysis();
    input.context.requests[0].reason = '😀'.repeat(1000);
    expect(accessRequestAnalysisRequestV2Schema.safeParse(input).success).toBe(true);
    input.context.requests[0].reason += '😀';
    expect(accessRequestAnalysisRequestV2Schema.safeParse(input).success).toBe(false);
  });

  it.each([
    ['unknown field', (input: ReturnType<typeof analysis>) => Object.assign(input.context.requests[0], { email: 'x' })],
    [
      'duplicate request reference',
      (input: ReturnType<typeof analysis>) => {
        input.context.requests[1].ref = 'R001';
      },
    ],
    [
      'unknown fact request',
      (input: ReturnType<typeof analysis>) => {
        input.context.facts[0].requestRef = 'R999';
      },
    ],
    [
      'unknown relation fact',
      (input: ReturnType<typeof analysis>) => {
        input.context.relationTasks[0].factId = 'F99';
      },
    ],
    [
      'wrong relation key',
      (input: ReturnType<typeof analysis>) => {
        input.context.relationTasks[0].key = 'R002_F01';
      },
    ],
    [
      'self pair',
      (input: ReturnType<typeof analysis>) => {
        input.context.pairTasks[0].b = 'R001';
      },
    ],
    [
      'unknown pair request',
      (input: ReturnType<typeof analysis>) => {
        input.context.pairTasks[0].b = 'R999';
      },
    ],
    [
      'unknown question request',
      (input: ReturnType<typeof analysis>) => {
        input.context.questionSlots[0].requestRef = 'R999';
      },
    ],
    [
      'too many requests',
      (input: ReturnType<typeof analysis>) => {
        input.context.requests = Array.from({ length: 7 }, () => input.context.requests[0]);
      },
    ],
  ])('refuses %s at the transport boundary', (_name, mutate) => {
    const input = analysis();
    mutate(input);
    expect(accessRequestAnalysisRequestV2Schema.safeParse(input).success).toBe(false);
  });

  it('requires parsed output exactly when parseStatus is OK', () => {
    const valid = accessRequestAnalysisResponseV2Schema.parse(read('analysis.response.ok.json'));
    expect(accessRequestAnalysisResponseV2Schema.safeParse({ ...valid, parsed: null }).success).toBe(false);
    expect(accessRequestAnalysisResponseV2Schema.safeParse({ ...valid, parseStatus: 'INVALID_JSON' }).success).toBe(
      false,
    );
  });

  it('refuses malformed record keys and out-of-enum labels', () => {
    const valid = accessRequestAnalysisResponseV2Schema.parse(read('analysis.response.ok.json'));
    const parsed = { ...valid.parsed, readings: { X001: { purpose: 'APPROVE', quote: null } } };
    expect(accessRequestAnalysisResponseV2Schema.safeParse({ ...valid, parsed }).success).toBe(false);
  });

  it('accepts 5 MiB of PDF bytes and refuses a larger or malformed base64 document', () => {
    const input = invoiceExtractionRequestV2Schema.parse(read('invoice.request.json'));
    input.document.contentBase64 = Buffer.alloc(5 * 1024 * 1024).toString('base64');
    expect(invoiceExtractionRequestV2Schema.safeParse(input).success).toBe(true);
    input.document.contentBase64 = Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64');
    expect(invoiceExtractionRequestV2Schema.safeParse(input).success).toBe(false);
    input.document.contentBase64 = '%%%';
    expect(invoiceExtractionRequestV2Schema.safeParse(input).success).toBe(false);
  });
});
