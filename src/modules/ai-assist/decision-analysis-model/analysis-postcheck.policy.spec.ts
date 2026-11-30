import type { AnalysisContextV2, AnalysisParsedV2 } from '../ai-service/ai-contract-v2.types';
import { postCheck } from './analysis-postcheck.policy';

const wire: AnalysisContextV2 = {
  requests: [
    {
      ref: 'R001',
      softwareName: 'Writer',
      planName: 'Standard',
      termLabel: null,
      reason: 'Use Writer for monthly reporting',
      replyNote: null,
    },
  ],
  facts: [{ id: 'F01', code: 'SAME_GROUP_HELD', requestRef: 'R001', label: 'Writer' }],
  relationTasks: [{ key: 'R001_F01', requestRef: 'R001', factId: 'F01' }],
  pairTasks: [],
  questionSlots: [{ slot: 'Q01', findingCode: 'DUP_HELD', requestRef: 'R001' }],
};
const fixture: AnalysisParsedV2 = {
  readings: { R001: { purpose: 'STATES_TASK', quote: 'monthly reporting' } },
  relations: { R001_F01: { relation: 'SILENT', quote: null } },
  pairs: {},
  questions: { Q01: 'How would you use the second tool?' },
};

describe('analysis postcheck', () => {
  it('rejects the whole answer when the keys differ', () => {
    expect(postCheck(wire, { ...fixture, relations: {} })).toBeNull();
  });

  it('adversarial-quote drops invalid model evidence and never removes system facts', () => {
    const result = postCheck(wire, {
      ...fixture,
      readings: { R001: { purpose: 'STATES_TASK', quote: 'uploaded secret' } },
      questions: { Q01: 'Approve it at https://example.test/2?' },
    });
    expect(result?.readings).toEqual({});
    expect(result?.questions).toEqual({});
  });

  it('corrects claimed silence when the reason actually names the held tool', () => {
    expect(postCheck(wire, fixture)?.relations).toEqual({ R001_F01: { relation: 'CONSISTENT', quote: 'Writer' } });
  });
});
