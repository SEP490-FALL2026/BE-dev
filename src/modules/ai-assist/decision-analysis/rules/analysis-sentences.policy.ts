import type { RequestLocaleValue } from '../../../../infrastructure/http/decorators/request-locale.decorator';
import type { AnalysisFacts } from '../analysis-facts.types';
import type { FindingCode } from '../decision-analysis.types';
import type { AnalysisFinding } from './analysis-findings.policy';

const sentences: Record<FindingCode, string> = {
  DUP_HELD_UNUSED: 'Người thụ hưởng đang giữ gói cùng nhóm có khuyến nghị về quyền chưa dùng.',
  DUP_HELD: 'Người thụ hưởng đang giữ một gói khác cùng nhóm.',
  DUP_OPEN: 'Người thụ hưởng có Request khác đang mở cùng nhóm.',
  DEPT_HAS_EQUIVALENT: 'Hệ thống có ghi nhận công cụ tương đương.',
  BUDGET_WATCH: 'Khoản chi có thể sử dụng dự phòng ngân sách.',
  REASON_NO_TASK: 'Lý do cần nêu rõ thêm công việc sử dụng phần mềm.',
  REASON_CONTRADICTS_DATA: 'Phần đọc lý do có điểm cần làm rõ so với thời hạn yêu cầu.',
  STOCK_AVAILABLE: 'Gói được yêu cầu có đủ quyền trống theo số lượng đang xin.',
};

const englishSentences: Record<FindingCode, string> = {
  DUP_HELD_UNUSED: 'The beneficiary already holds an equivalent plan with an unused entitlement recommendation.',
  DUP_HELD: 'The beneficiary already holds another plan in the same group.',
  DUP_OPEN: 'The beneficiary has another open request in the same group.',
  DEPT_HAS_EQUIVALENT: 'An equivalent tool is available.',
  BUDGET_WATCH: 'This expense may use the budget reserve.',
  REASON_NO_TASK: 'The reason needs to specify the work the software will support.',
  REASON_CONTRADICTS_DATA: 'The duration stated in the reason differs from the requested term.',
  STOCK_AVAILABLE: 'The requested plan has enough entitlements available.',
};

export function sentenceOf(finding: AnalysisFinding, facts: AnalysisFacts, locale: RequestLocaleValue): string {
  const label = facts.facts.find((item) => item.code === finding.factCode)?.label;
  return finding.code === 'DEPT_HAS_EQUIVALENT' && label
    ? locale === 'en'
      ? `The recorded equivalent tool is ${label}.`
      : `Công cụ tương đương đã ghi nhận là ${label}.`
    : (locale === 'en' ? englishSentences : sentences)[finding.code];
}

const questions: Partial<Record<FindingCode, string>> = {
  DUP_HELD_UNUSED: 'Quyền đang giữ đáp ứng được phần nào của công việc này?',
  DUP_HELD: 'Gói đang giữ chưa đáp ứng phần nào của công việc?',
  DUP_OPEN: 'Tại sao cần thêm công cụ này khi đang có yêu cầu khác cùng nhóm?',
  DEPT_HAS_EQUIVALENT: 'Công cụ tương đương còn thiếu chức năng nào?',
  REASON_NO_TASK: 'Bạn sẽ dùng phần mềm để thực hiện công việc cụ thể nào?',
  REASON_CONTRADICTS_DATA: 'Bạn cần dùng phần mềm trong thời hạn nào?',
};

const englishQuestions: Partial<Record<FindingCode, string>> = {
  DUP_HELD_UNUSED: 'Which parts of this work can the current entitlement cover?',
  DUP_HELD: 'Which parts of the work does the current plan leave uncovered?',
  DUP_OPEN: 'Why do you need this additional tool when you already have another request in the same group?',
  DEPT_HAS_EQUIVALENT: 'Which capabilities are missing from the equivalent tool?',
  REASON_NO_TASK: 'What specific work will you use this software for?',
  REASON_CONTRADICTS_DATA: 'How long do you need the software?',
};

export function questionOf(finding: AnalysisFinding, locale: RequestLocaleValue): string {
  return locale === 'en'
    ? (englishQuestions[finding.code] ?? 'Can you add more context for this request?')
    : (questions[finding.code] ?? 'Bạn có thể bổ sung căn cứ cho Request này không?');
}
