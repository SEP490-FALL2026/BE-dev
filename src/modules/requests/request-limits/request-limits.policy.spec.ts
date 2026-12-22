import { judgeNewRequestLimits, openRequestOfPlan, type LimitFacts } from './request-limits.policy';

const facts = (over: Partial<LimitFacts> = {}): LimitFacts => ({
  planId: 'plan-figma-pro',
  openNew: [],
  exemption: null,
  ...over,
});

describe('judgeNewRequestLimits (BR-MF1-01)', () => {
  describe('BR-MF1-01e GH-1: a request of the same plan open', () => {
    it('VD-2 refuses with the open request of the same plan', () => {
      const verdict = judgeNewRequestLimits(facts({ openNew: [{ requestId: 'r-1', planId: 'plan-figma-pro' }] }));

      expect(verdict).toMatchObject({ refusal: 'HAS_OPEN_REQUEST', openRequestId: 'r-1' });
    });

    it('lets a request of another plan of the same application through (judged by plan, not application)', () => {
      const verdict = judgeNewRequestLimits(
        facts({ planId: 'plan-figma-org', openNew: [{ requestId: 'r-1', planId: 'plan-figma-pro' }] }),
      );

      expect(verdict.refusal).toBeNull();
    });

    it('a proposal names no plan: an open proposal never matches it', () => {
      const verdict = judgeNewRequestLimits(facts({ planId: null, openNew: [{ requestId: 'r-1', planId: null }] }));

      expect(verdict.refusal).toBeNull();
    });
  });

  describe('R1: no weekly quota', () => {
    it('VD-1 allows the thirteenth new request for a different plan', () => {
      const openNew = Array.from({ length: 12 }, (_, index) => ({ requestId: `r-${index}`, planId: `plan-${index}` }));
      const verdict = judgeNewRequestLimits(facts({ openNew }));

      expect(verdict).toEqual({ refusal: null, openRequestId: null });
    });
  });

  describe('QĐ-108c: a request after a role ended (ROLE_ENDED)', () => {
    it('skips GH-1', () => {
      const open = ['r-1', 'r-2', 'r-3'].map((requestId) => ({ requestId, planId: 'plan-figma-pro' }));

      const verdict = judgeNewRequestLimits(facts({ openNew: open, exemption: 'ROLE_ENDED' }));

      expect(verdict).toMatchObject({ refusal: null, openRequestId: null });
    });
  });
});

describe('openRequestOfPlan', () => {
  const openNew = [{ requestId: 'r-open', planId: 'plan-a' }];

  it('returns undefined for null planId or ROLE_ENDED exemption', () => {
    expect(openRequestOfPlan({ planId: null, exemption: null, openNew })).toBeUndefined();
    expect(openRequestOfPlan({ planId: 'plan-a', exemption: 'ROLE_ENDED', openNew })).toBeUndefined();
  });

  it('finds matching open request when there is no exemption', () => {
    expect(openRequestOfPlan({ planId: 'plan-b', exemption: null, openNew })).toBeUndefined();
    expect(openRequestOfPlan({ planId: 'plan-a', exemption: null, openNew })).toEqual({
      requestId: 'r-open',
      planId: 'plan-a',
    });
  });
});
