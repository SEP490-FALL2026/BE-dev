import { policyDocumentQuerySchema } from './policy-reading.dto';
import { renderPolicyHtml, renderPolicyMarkdown, type PolicyDocumentInput } from './policy-document.policy';

const SAMPLE_DOC: PolicyDocumentInput = {
  code: 'POL-MF1',
  title: 'Chính sách cấp phát & phê duyệt nhu cầu',
  versionNumber: 2,
  publishedAt: '2026-11-20T09:30:00.000Z',
  applicableRoles: ['EMPLOYEE', 'MANAGER'],
  content: {
    sections: [
      {
        heading: 'Phạm vi áp dụng',
        body: 'Áp dụng cho mọi yêu cầu cấp mới bản quyền phần mềm.',
      },
      {
        heading: 'Nguyên tắc kiểm tra',
        body: 'Kiểm tra & đối chiếu ngân sách trước khi duyệt.',
      },
    ],
    steps: [
      {
        code: '1.2',
        title: 'Đánh giá nhu cầu sử dụng',
        checklist: [
          { code: '1.2-01', text: 'Người xin còn làm việc', check: 'SYSTEM' },
          { code: '1.2-02', text: 'Có nhu cầu thực tế trong bộ phận', check: 'PERSON' },
        ],
      },
    ],
  },
};

describe('policy-document.policy', () => {
  it('renders deterministic Markdown including title, version, date, roles, sections, and checklist steps', () => {
    const md1 = renderPolicyMarkdown(SAMPLE_DOC);
    const md2 = renderPolicyMarkdown(SAMPLE_DOC);

    expect(md1).toBe(md2);
    expect(md1).toBe(
      [
        '# POL-MF1 (v2) — Chính sách cấp phát & phê duyệt nhu cầu',
        '',
        '- **Mã chính sách:** `POL-MF1`',
        '- **Phiên bản:** `v2`',
        '- **Ngày xuất bản:** `2026-11-20T09:30:00.000Z`',
        '- **Vai trò áp dụng:** `EMPLOYEE, MANAGER`',
        '',
        '## Phạm vi áp dụng',
        '',
        'Áp dụng cho mọi yêu cầu cấp mới bản quyền phần mềm.',
        '',
        '## Nguyên tắc kiểm tra',
        '',
        'Kiểm tra & đối chiếu ngân sách trước khi duyệt.',
        '',
        '## Checklist quyết định',
        '',
        '### Bước 1.2 — Đánh giá nhu cầu sử dụng',
        '',
        '- `[1.2-01]` *(SYSTEM)* Người xin còn làm việc',
        '- `[1.2-02]` *(PERSON)* Có nhu cầu thực tế trong bộ phận',
        '',
      ].join('\n'),
    );
  });

  it('renders self-contained HTML without external scripts/stylesheets', () => {
    const html = renderPolicyHtml(SAMPLE_DOC);

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<meta charset="utf-8"');
    expect(html).toContain('<style>');
    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/<link\b/i);
    expect(html).toContain('POL-MF1');
    expect(html).toContain('v2');
    expect(html).toContain('2026-11-20T09:30:00.000Z');
    expect(html).toContain('EMPLOYEE, MANAGER');
    expect(html).toContain('Kiểm tra &amp; đối chiếu ngân sách trước khi duyệt.');
    expect(html).toContain('1.2-01');
    expect(html).toContain('SYSTEM');
  });

  it('escapes HTML special characters including <script> in every text field (E)', () => {
    const xssDoc: PolicyDocumentInput = {
      code: 'POL-GEN',
      title: 'Title <script>alert("x")</script> & \'test\'',
      versionNumber: 1,
      publishedAt: '2026-11-01T00:00:00.000Z',
      applicableRoles: ['EMPLOYEE'],
      content: {
        sections: [{ heading: 'Sec <b>1</b>', body: '<script>evil()</script> & "quote" \'single\'' }],
        steps: [
          {
            code: 'S1',
            title: 'Step <img src=x>',
            checklist: [{ code: 'I1', text: 'Item <script>1</script> & more', check: 'PERSON' }],
          },
        ],
      },
    };

    const html = renderPolicyHtml(xssDoc);

    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/<img\b/i);
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;test&#39;');
    expect(html).toContain('&lt;b&gt;1&lt;/b&gt;');
    expect(html).toContain('&lt;script&gt;evil()&lt;/script&gt; &amp; &quot;quote&quot; &#39;single&#39;');
    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).toContain('&lt;script&gt;1&lt;/script&gt; &amp; more');
  });

  it('omits the checklist heading when a policy has no decision steps', () => {
    const noStepsDoc: PolicyDocumentInput = {
      ...SAMPLE_DOC,
      content: { sections: SAMPLE_DOC.content.sections, steps: [] },
    };

    expect(renderPolicyMarkdown(noStepsDoc)).not.toContain('## Checklist quyết định');
    expect(renderPolicyHtml(noStepsDoc)).not.toContain('Checklist quyết định');
  });

  describe('policyDocumentQuerySchema (F)', () => {
    it('defaults format to markdown and parses optional positive version', () => {
      expect(policyDocumentQuerySchema.parse({})).toEqual({ format: 'markdown' });
      expect(policyDocumentQuerySchema.parse({ version: '2', format: 'html' })).toEqual({
        version: 2,
        format: 'html',
      });
    });

    it.each([
      ['unsupported format docx', { format: 'docx' }],
      ['non-positive version', { version: '0' }],
      ['non-numeric version', { version: 'abc' }],
      ['unknown query parameter', { extra: '1' }],
    ])('rejects %s', (_label, query) => {
      expect(policyDocumentQuerySchema.safeParse(query).success).toBe(false);
    });
  });
});
