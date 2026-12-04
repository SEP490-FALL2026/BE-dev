import { PDFDocument, PDFPage, PageSizes } from 'pdf-lib';
import { renderPolicyPdf } from './policy-document-pdf.mapper';
import type { PolicyDocumentInput } from './policy-document.policy';

const policy: PolicyDocumentInput = {
  code: 'POL-MF1',
  title: 'Chính sách kỹ thuật và dữ liệu',
  versionNumber: 2,
  publishedAt: '2026-11-20T09:30:00.000Z',
  applicableRoles: ['EMPLOYEE', 'SPENDING_APPROVER'],
  content: {
    sections: [
      {
        heading: 'Phạm vi',
        body: 'Giữ **dữ liệu** và _kỹ thuật_, `mã_ỹữ`. [Hướng dẫn](https://example.com/policy_v1).',
      },
      { heading: 'Trách nhiệm', body: 'Người phụ trách giữ dữ liệu an toàn.' },
    ],
    steps: [
      {
        code: '1.2',
        title: 'Đánh giá nhu cầu',
        checklist: [
          { code: '1.2-01', text: 'Người xin còn làm việc', check: 'SYSTEM' },
          { code: '1.2-02', text: 'Kỹ thuật giữ dữ liệu', check: 'PERSON' },
        ],
      },
    ],
  },
};

describe('renderPolicyPdf', () => {
  afterEach(() => jest.restoreAllMocks());

  it('writes a readable A4 PDF with Vietnamese and all HTML content, removing Markdown markup', async () => {
    const draw = jest.spyOn(PDFPage.prototype, 'drawText');

    const bytes = await renderPolicyPdf(policy);
    const pdf = await PDFDocument.load(bytes);
    const text = draw.mock.calls.map(([value]) => value).join('\n');

    expect(Buffer.from(bytes).subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getPage(0).getSize()).toEqual({ width: PageSizes.A4[0], height: PageSizes.A4[1] });
    for (const value of [
      'POL-MF1 (v2)',
      'Chính sách kỹ thuật và dữ liệu',
      '2026-11-20T09:30:00.000Z',
      'EMPLOYEE, SPENDING_APPROVER',
      'Phạm vi',
      'Giữ dữ liệu và kỹ thuật, mã_ỹữ.',
      'Hướng dẫn (https://example.com/policy_v1)',
      'Trách nhiệm',
      'Người phụ trách giữ dữ liệu an toàn.',
      'Checklist quyết định',
      'Bước 1.2',
      'Đánh giá nhu cầu',
      '[1.2-01] (SYSTEM) Người xin còn làm việc',
      '[1.2-02] (PERSON) Kỹ thuật giữ dữ liệu',
      '1 / 1',
    ]) {
      expect(text).toContain(value);
    }
    expect(text).not.toMatch(/\*\*|`|_kỹ thuật_/u);
    expect(draw.mock.calls.some(([, options]) => options?.size === 18)).toBe(true);
    expect(draw.mock.calls.some(([, options]) => options?.size === 14)).toBe(true);
    expect(draw.mock.calls.some(([, options]) => options?.size === 11)).toBe(true);
  });

  it('wraps paragraphs and unbroken long words within 48pt margins, adding numbered pages', async () => {
    const draw = jest.spyOn(PDFPage.prototype, 'drawText');
    const longPolicy = {
      ...policy,
      content: {
        sections: [
          { heading: 'Chính sách dài', body: `${'Phê duyệt kỹ thuật và dữ liệu. '.repeat(150)}\n${'ỹữ'.repeat(150)}` },
        ],
        steps: policy.content.steps,
      },
    };

    const pdf = await PDFDocument.load(await renderPolicyPdf(longPolicy));

    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(2);
    for (const [text, options] of draw.mock.calls) {
      expect(options?.font).toBeDefined();
      const width = options!.font!.widthOfTextAtSize(text, options!.size!);
      expect(width).toBeLessThanOrEqual(PageSizes.A4[0] - 96);
      if (options?.size !== 9) {
        expect(options?.x).toBe(48);
        expect(options?.y).toBeGreaterThanOrEqual(48);
        expect(options?.y).toBeLessThan(PageSizes.A4[1] - 48);
      }
    }
    for (let page = 1; page <= pdf.getPageCount(); page += 1) {
      expect(draw.mock.calls.some(([text]) => text === `${page} / ${pdf.getPageCount()}`)).toBe(true);
    }
    const drawnText = draw.mock.calls.map(([text]) => text).join('');
    expect(drawnText).toContain('ỹữ'.repeat(150));
    expect(drawnText).toContain('[1.2-02] (PERSON) Kỹ thuật giữ dữ liệu');
  });
});
