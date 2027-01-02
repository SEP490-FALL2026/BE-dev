import type { AnalysisFacts } from '../../../src/modules/ai-assist/decision-analysis/analysis-facts.types';
import { heldToolReadingOf } from '../../../src/modules/ai-assist/decision-analysis/analysis-held-tool.policy';

const sourceWithReason = (businessReason: string): AnalysisFacts => ({
  requestId: 'req-timing-s5',
  stepId: 'step-timing-s5',
  role: 'NEED',
  ticketId: null,
  employeeId: 'emp-timing-s5',
  subjectKind: 'REQUEST',
  planId: 'plan-figma',
  planName: 'Pro',
  softwareName: 'Figma',
  businessReason,
  replyNote: null,
  quantity: 1,
  facts: [
    {
      code: 'SAME_GROUP_HELD',
      source: 'system',
      label: 'Canva',
      toolName: 'Canva',
      groupName: 'Thiết kế & sáng tạo',
      observedAt: '2027-01-02T00:00:00Z',
    },
  ],
  policyChecks: [],
});

// Đo giờ thực nên nằm ở nhóm chạy tuần tự: cạnh worker khác, số đo là tải của máy, không phải của mã.
describe('analysis held tool exclusion speed (timing)', () => {
  it('evaluates 20,000 characters of repeated exception words under 1 second', () => {
    const repeatedNoTool = `Em không có công cụ nào của Canva${' ngoài'.repeat(3330)}.`;
    const repeatedWithTool = `Em không có công cụ nào của Canva${' ngoài'.repeat(3330)} Canva.`;
    expect(repeatedNoTool.length).toBeGreaterThanOrEqual(20_000);
    expect(repeatedWithTool.length).toBeGreaterThanOrEqual(20_000);

    const start = Date.now();
    expect(heldToolReadingOf(sourceWithReason(repeatedNoTool))).toMatchObject({
      factCode: 'SAME_GROUP_HELD',
      relation: 'CONTRADICTS',
    });
    expect(heldToolReadingOf(sourceWithReason(repeatedWithTool))).toBeNull();
    expect(Date.now() - start).toBeLessThan(1000);
  });
});
