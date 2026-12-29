import type { AnalysisContextV2, AnalysisParsedV2 } from '../ai-service/ai-contract-v2.types';
import { postCheck } from './analysis-postcheck.policy';

const baseContext = (reason: string, toolName = 'TaskHive'): AnalysisContextV2 => ({
  requests: [
    {
      ref: 'R001',
      softwareName: 'PlanBoard',
      planName: 'Pro',
      termLabel: null,
      reason,
      replyNote: null,
    },
  ],
  facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: toolName }],
  relationTasks: [{ key: 'R001_F01', requestRef: 'R001', factId: 'F01' }],
  pairTasks: [],
  questionSlots: [{ slot: 'Q01', findingCode: 'DUP_HELD', requestRef: 'R001' }],
});

const parsed = (relation: 'CONSISTENT' | 'CONTRADICTS', quote: string): AnalysisParsedV2 => ({
  readings: { R001: { purpose: 'NO_TASK', quote: null } },
  relations: { R001_F01: { relation, quote } },
  pairs: {},
  questions: { Q01: 'Bạn sẽ dùng phần mềm mới cho công việc nào?' },
});

it('VD-45b keeps CONSISTENT and the quote when "không chỉ" follows the held tool name', () => {
  const reason = 'Tôi dùng ChartPulse không chỉ cho báo cáo tuần mà còn cho dashboard';
  const res = postCheck(baseContext(reason, 'ChartPulse'), parsed('CONSISTENT', reason));

  expect(res?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote: reason });
});

describe('analysis postcheck VD-50..VD-50d (SPEC 0.6 §13.13)', () => {
  it('VD-50 returns SILENT when clause only denies usage via "có dùng ... đâu mà ..." (D22-57)', () => {
    const reason = 'Tôi có dùng TaskHive đâu mà bảo trùng lặp';
    const res = postCheck(baseContext(reason), parsed('CONTRADICTS', reason));
    expect(res?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-50b downgrades CONSISTENT to SILENT when clause uses "có dùng ... đâu mà ..."', () => {
    const reason = 'Tôi có dùng TaskHive đâu mà bảo trùng lặp';
    const res = postCheck(baseContext(reason), parsed('CONSISTENT', 'Tôi có dùng TaskHive'));
    expect(res?.relations.R001_F01).toEqual({ relation: 'SILENT', quote: null });
  });

  it('VD-50c keeps CONSISTENT for accented "lần đầu mà"', () => {
    const reason = 'Tôi có dùng TaskHive lần đầu mà thấy rất hợp';
    const quote = 'Tôi có dùng TaskHive lần đầu';
    const res = postCheck(baseContext(reason), parsed('CONSISTENT', quote));
    expect(res?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote });
  });

  it('VD-50d keeps CONSISTENT for unaccented "lan dau ma"', () => {
    const reason = 'Toi co dung TaskHive lan dau ma thay rat hop';
    const quote = 'Toi co dung TaskHive lan dau';
    const res = postCheck(baseContext(reason), parsed('CONSISTENT', quote));
    expect(res?.relations.R001_F01).toEqual({ relation: 'CONSISTENT', quote });
  });
});
