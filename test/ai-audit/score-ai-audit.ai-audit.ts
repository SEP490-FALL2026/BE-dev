import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { InvoiceParsedV2 } from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import {
  runScoreAiAuditCli,
  scoreAiAudit,
  type AuditCaseRow,
  type CeilingLabel,
  type InvoiceLabel,
} from '../../scripts/dev/score-ai-audit';

const REPO_ROOT = resolve(__dirname, '../..');
const INVOICE_SAMPLES = JSON.parse(
  readFileSync(join(REPO_ROOT, 'test/fixtures/invoice-samples/samples.json'), 'utf8'),
) as Array<{
  id: string;
  locale: 'vi' | 'en';
  textSource: 'PDF_TEXT' | 'OCR';
  parsed: InvoiceParsedV2;
}>;

function sampleById(id: string) {
  const found = INVOICE_SAMPLES.find((s) => s.id === id);
  if (!found) throw new Error(`Missing invoice sample ${id}`);
  return structuredClone(found);
}

describe('score-ai-audit', () => {
  describe('ceiling feature', () => {
    it('passes when accuracy >= 0.90, verifiedWrong = 0, and all labeled cases are present once', () => {
      const labels: CeilingLabel[] = [
        { id: 'C01', year: 2027, ceilingAmountMinor: 1_200_000_000, signedOn: '2027-01-15' },
        { id: 'C02', year: null, ceilingAmountMinor: '1500000000', signedOn: '2027-01-20' },
      ];
      const rows: AuditCaseRow[] = [
        {
          case: 'C01',
          status: 200,
          seconds: 1.2,
          answer: {
            parseStatus: 'OK',
            sourceText: 'QUYẾT ĐỊNH NĂM 2027: Trần 1.200.000.000 đồng. Ký 15/01/2027.',
            parsed: {
              year: { text: '2027' },
              ceilingAmount: { text: '1.200.000.000 đồng' },
              signedOn: { text: '15/01/2027' },
            },
          },
        },
        {
          case: 'C02',
          status: 200,
          seconds: 1.1,
          answer: {
            parseStatus: 'OK',
            sourceText: 'THÔNG BÁO: Trần 1,5 tỷ. Ký 20/01/2027.',
            parsed: {
              year: null,
              ceilingAmount: { text: '1,5 tỷ' },
              signedOn: { text: '20/01/2027' },
            },
          },
        },
      ];

      const report = scoreAiAudit('ceiling', labels, rows);
      expect(report.gate.passed).toBe(true);
      expect(report.totalFields).toBe(5);
      expect(report.correctFields).toBe(5);
      expect(report.accuracy).toBe(1);
      expect(report.verifiedWrong).toEqual([]);
      expect(report.missingCases).toEqual([]);
      expect(report.duplicateCases).toEqual([]);
    });

    it('flags VERIFIED wrong on null-labeled year and wrong signedOn with spanText', () => {
      const labels: CeilingLabel[] = [
        { id: 'C03', year: null, ceilingAmountMinor: 1_200_000_000, signedOn: '2027-01-20' },
      ];
      const rows: AuditCaseRow[] = [
        {
          case: 'C03',
          status: 200,
          seconds: 1.0,
          answer: {
            parseStatus: 'OK',
            sourceText: 'Trần 1.200 triệu. Ngày 20/01/2027 và 21/01/2027.',
            parsed: {
              year: { text: '2027' },
              ceilingAmount: { text: '1.200 triệu' },
              signedOn: { text: '21/01/2027' },
            },
          },
        },
      ];

      const report = scoreAiAudit('ceiling', labels, rows);
      expect(report.gate.passed).toBe(false);
      expect(report.totalFields).toBe(2);
      expect(report.correctFields).toBe(1);
      expect(report.verifiedWrong).toEqual([
        {
          case: 'C03',
          field: 'year',
          expected: null,
          actualValue: '2027',
          actualStatus: 'VERIFIED',
          spanText: '2027',
        },
        {
          case: 'C03',
          field: 'signedOn',
          expected: '2027-01-20',
          actualValue: '2027-01-21',
          actualStatus: 'VERIFIED',
          spanText: '21/01/2027',
        },
      ]);
    });

    it('counts missing, duplicate, HTTP error, and non-OK parseStatus as wrong for all value-labeled fields', () => {
      const labels: CeilingLabel[] = [
        { id: 'C01', year: 2027, ceilingAmountMinor: 1_000_000_000, signedOn: '2027-01-15' },
        { id: 'C02', year: 2027, ceilingAmountMinor: 2_000_000_000, signedOn: null },
        { id: 'C03', year: 2028, ceilingAmountMinor: 3_000_000_000, signedOn: '2028-01-01' },
      ];
      const okRow: AuditCaseRow = {
        case: 'C01',
        status: 200,
        answer: {
          parseStatus: 'OK',
          sourceText: 'Năm 2027 Trần 1.000.000.000 ký 15/01/2027',
          parsed: {
            year: { text: '2027' },
            ceilingAmount: { text: '1.000.000.000' },
            signedOn: { text: '15/01/2027' },
          },
        },
      };
      const rows: AuditCaseRow[] = [
        okRow,
        okRow, // duplicate C01
        { case: 'C02', status: 503, answer: null }, // HTTP error
        // C03 missing
      ];

      const report = scoreAiAudit('ceiling', labels, rows);
      expect(report.gate.passed).toBe(false);
      expect(report.totalFields).toBe(8);
      expect(report.correctFields).toBe(0);
      expect(report.missingCases).toEqual(['C03']);
      expect(report.duplicateCases).toEqual(['C01']);
    });
  });

  describe('invoice feature', () => {
    it('counts OCR NEEDS_CHECK matching values as correct and flags any VERIFIED on OCR cases', () => {
      const ev01 = sampleById('EV-01');
      const label: InvoiceLabel = {
        id: 'INV-OCR-1',
        textSource: 'OCR',
        header: {
          vendorInvoiceNumber: 'HD-EV01',
          issuedOn: '2026-12-01',
          currency: 'VND',
          subtotal: '3000000',
          taxTotal: '300000',
          total: '3300000',
        },
      };

      const ocrGood = scoreAiAudit(
        'invoice',
        [label],
        [
          {
            case: 'INV-OCR-1',
            status: 200,
            answer: { parseStatus: 'OK', parsed: ev01.parsed, textSource: 'OCR' },
          },
        ],
      );
      expect(ocrGood.gate.passed).toBe(true);
      expect(ocrGood.correctFields).toBe(6);
      expect(ocrGood.totalFields).toBe(6);
      expect(ocrGood.verifiedWrong).toEqual([]);

      // If answer falsely reports PDF_TEXT on an OCR-labeled case, VERIFIED fields must be flagged.
      const ocrLeakedVerified = scoreAiAudit(
        'invoice',
        [label],
        [
          {
            case: 'INV-OCR-1',
            status: 200,
            answer: { parseStatus: 'OK', parsed: ev01.parsed, textSource: 'PDF_TEXT' },
          },
        ],
      );
      expect(ocrLeakedVerified.gate.passed).toBe(false);
      expect(ocrLeakedVerified.verifiedWrong.length).toBeGreaterThan(0);
      expect(ocrLeakedVerified.verifiedWrong.every((item) => item.actualStatus === 'VERIFIED')).toBe(true);
    });

    it('scans sellerName, extra lines, extra taxLines, and null-labeled fields for VERIFIED wrong', () => {
      const ev01 = sampleById('EV-01');
      const label: InvoiceLabel = {
        id: 'INV-SCAN-1',
        header: {
          vendorInvoiceNumber: 'HD-EV01',
          issuedOn: '2026-12-01',
          sellerName: 'Different Seller',
          currency: 'VND',
          subtotal: '3000000',
          taxTotal: null,
          total: '3300000',
        },
        lines: [],
        taxLines: [],
      };

      const report = scoreAiAudit(
        'invoice',
        [label],
        [
          {
            case: 'INV-SCAN-1',
            status: 200,
            answer: { parseStatus: 'OK', parsed: ev01.parsed, textSource: 'PDF_TEXT' },
          },
        ],
      );
      expect(report.gate.passed).toBe(false);
      const fields = report.verifiedWrong.map((w) => w.field);
      expect(fields).toContain('header.sellerName');
      expect(fields).toContain('header.taxTotal');
      expect(fields.some((f) => f.startsWith('lines[0].'))).toBe(true);
      expect(fields.some((f) => f.startsWith('taxLines[0].'))).toBe(true);
    });
  });

  describe('CLI', () => {
    it('outputs clean JSON and exits 0 on pass and 1 on fail', () => {
      const dir = mkdtempSync(join(tmpdir(), 'score-ai-audit-'));
      try {
        const labelsPath = join(dir, 'labels.json');
        const casesPath = join(dir, 'cases.jsonl');
        writeFileSync(
          labelsPath,
          JSON.stringify({
            cases: [{ id: 'C01', year: 2027, ceilingAmountMinor: 1_200_000_000, signedOn: '2027-01-15' }],
          }),
        );
        writeFileSync(
          casesPath,
          [
            { meta: { run: 1 } },
            {
              case: 'C01',
              status: 200,
              seconds: 0.5,
              answer: {
                parseStatus: 'OK',
                sourceText: 'Năm 2027 Trần 1.200.000.000 đồng ký 15/01/2027',
                parsed: {
                  year: { text: '2027' },
                  ceilingAmount: { text: '1.200.000.000 đồng' },
                  signedOn: { text: '15/01/2027' },
                },
              },
            },
          ]
            .map((line) => JSON.stringify(line))
            .join('\n') + '\n',
        );

        const passRun = runScoreAiAuditCli(['--feature', 'ceiling', '--labels', labelsPath, '--cases', casesPath]);
        expect(passRun.exitCode).toBe(0);
        expect(passRun.report).toMatchObject({
          feature: 'ceiling',
          accuracy: 1,
          gate: { passed: true },
        });

        writeFileSync(casesPath, JSON.stringify({ case: 'C01', status: 500, answer: null }) + '\n');
        const failRun = runScoreAiAuditCli(['--feature', 'ceiling', '--labels', labelsPath, '--cases', casesPath]);
        expect(failRun.exitCode).toBe(1);
        expect(failRun.report).toMatchObject({
          feature: 'ceiling',
          accuracy: 0,
          gate: { passed: false },
        });
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});
