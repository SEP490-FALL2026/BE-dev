import type { PolicyContent } from '../library/library.json';
import type { PolicyRole } from '../public/policies.types';

export interface PolicyDocumentInput {
  readonly code: string;
  readonly title: string;
  readonly versionNumber: number;
  readonly publishedAt: string;
  readonly applicableRoles: readonly PolicyRole[];
  readonly content: PolicyContent;
}

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch);
}

/** Pure Markdown renderer for a published policy version. */
export function renderPolicyMarkdown(doc: PolicyDocumentInput): string {
  const lines: string[] = [
    `# ${doc.code} (v${doc.versionNumber}) — ${doc.title}`,
    '',
    `- **Mã chính sách:** \`${doc.code}\``,
    `- **Phiên bản:** \`v${doc.versionNumber}\``,
    `- **Ngày xuất bản:** \`${doc.publishedAt}\``,
    `- **Vai trò áp dụng:** \`${doc.applicableRoles.join(', ')}\``,
  ];

  for (const section of doc.content.sections) {
    lines.push('', `## ${section.heading}`, '', section.body);
  }

  if (doc.content.steps.length > 0) {
    lines.push('', '## Checklist quyết định');
    for (const step of doc.content.steps) {
      lines.push('', `### Bước ${step.code} — ${step.title}`, '');
      for (const item of step.checklist) {
        lines.push(`- \`[${item.code}]\` *(${item.check})* ${item.text}`);
      }
    }
  }

  lines.push('');
  return lines.join('\n');
}

function renderHtmlStep(step: PolicyContent['steps'][number]): string {
  const rows = step.checklist
    .map(
      (item) =>
        `<li><code>[${escapeHtml(item.code)}]</code> <em>(${escapeHtml(item.check)})</em> ${escapeHtml(item.text)}</li>`,
    )
    .join('');
  return `<section class="step"><h3>Bước ${escapeHtml(step.code)} — ${escapeHtml(step.title)}</h3><ul>${rows}</ul></section>`;
}

/** Self-contained HTML renderer with every dynamic string escaped and no external script/style links. */
export function renderPolicyHtml(doc: PolicyDocumentInput): string {
  const sectionsHtml = doc.content.sections
    .map((section) => `<section><h2>${escapeHtml(section.heading)}</h2><p>${escapeHtml(section.body)}</p></section>`)
    .join('');
  const stepsHtml =
    doc.content.steps.length > 0
      ? `<section class="checklist"><h2>Checklist quyết định</h2>${doc.content.steps.map(renderHtmlStep).join('')}</section>`
      : '';
  const roles = escapeHtml(doc.applicableRoles.join(', '));
  const heading = `${escapeHtml(doc.code)} (v${doc.versionNumber}) — ${escapeHtml(doc.title)}`;

  return [
    '<!DOCTYPE html>',
    '<html lang="vi">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>${heading}</title>`,
    '<style>body{font-family:system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;line-height:1.6}p{white-space:pre-wrap}code{background:#f4f4f5;padding:0.1rem 0.3rem;border-radius:3px}</style>',
    '</head>',
    '<body>',
    `<article>`,
    `<h1>${heading}</h1>`,
    `<ul><li><strong>Mã chính sách:</strong> <code>${escapeHtml(doc.code)}</code></li><li><strong>Phiên bản:</strong> <code>v${doc.versionNumber}</code></li><li><strong>Ngày xuất bản:</strong> <code>${escapeHtml(doc.publishedAt)}</code></li><li><strong>Vai trò áp dụng:</strong> <code>${roles}</code></li></ul>`,
    sectionsHtml,
    stepsHtml,
    '</article>',
    '</body>',
    '</html>',
  ].join('');
}
