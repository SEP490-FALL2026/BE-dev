import type { AnalysisFacts } from '../facts/analysis-facts.types';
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

export function sentenceOf(finding: AnalysisFinding, facts: AnalysisFacts): string {
  const label = facts.facts.find((item) => item.code === finding.factCode)?.label;
  return finding.code === 'DEPT_HAS_EQUIVALENT' && label
    ? `Công cụ tương đương đã ghi nhận là ${label}.`
    : sentences[finding.code];
}
