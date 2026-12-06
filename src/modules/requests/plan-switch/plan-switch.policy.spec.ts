import { judgeGh4, type HeldOtherPlan, type OtherPlanFacts, type SwitchSourceInvalid } from './plan-switch.policy';

function makeHeld(overrides: Partial<HeldOtherPlan> = {}): HeldOtherPlan {
  return {
    assignmentId: '11111111-1111-4111-8111-111111111111',
    planId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    planName: 'ChatGPT Plus',
    provisioningType: 'K1',
    revocationUnderWay: false,
    renewalOpenRequestId: null,
    beingSwitchedByRequestId: null,
    ...overrides,
  };
}

function makeFacts(overrides: Partial<OtherPlanFacts> = {}): OtherPlanFacts {
  return {
    targetType: 'K2',
    held: [],
    openOtherPlanRequest: null,
    ...overrides,
  };
}

describe('judgeGh4', () => {
  it('allows non-K1/K2 targets (e.g. K4) even when holding another plan', () => {
    const verdict = judgeGh4(
      makeFacts({
        targetType: 'K4',
        held: [makeHeld()],
        openOtherPlanRequest: { requestId: 'req-1', planId: 'plan-1' },
      }),
      null,
      null,
    );

    expect(verdict).toEqual({ ok: true, switchFrom: null, untouched: [] });
  });

  it('rejects switchFromAssignmentId on non-K1/K2 target as TYPE_NOT_SWITCHABLE', () => {
    const held = makeHeld();
    const verdict = judgeGh4(makeFacts({ targetType: 'K4', held: [held] }), held.assignmentId, null);

    expect(verdict).toEqual({
      ok: false,
      code: 'SWITCH_SOURCE_INVALID',
      reason: 'TYPE_NOT_SWITCHABLE',
    });
  });

  it('allows when no other plan is held and no switch source is provided', () => {
    const verdict = judgeGh4(makeFacts(), null, null);

    expect(verdict).toEqual({ ok: true, switchFrom: null, untouched: [] });
  });

  it('rejects with NOT_HELD when no other plan is held but switch source is provided', () => {
    const verdict = judgeGh4(makeFacts(), '11111111-1111-4111-8111-111111111111', null);

    expect(verdict).toEqual({
      ok: false,
      code: 'SWITCH_SOURCE_INVALID',
      reason: 'NOT_HELD',
    });
  });

  it('rejects with HOLDS_OTHER_PLAN when holding a plan and no switch source is provided', () => {
    const held = makeHeld();
    const verdict = judgeGh4(makeFacts({ held: [held] }), null, null);

    expect(verdict).toEqual({
      ok: false,
      code: 'HOLDS_OTHER_PLAN',
      held: [held],
    });
  });

  it('allows switching from the second held plan and leaves the first untouched', () => {
    const first = makeHeld({
      assignmentId: '11111111-1111-4111-8111-111111111111',
      planName: 'Plus',
    });
    const second = makeHeld({
      assignmentId: '22222222-2222-4222-8222-222222222222',
      planName: 'Pro',
    });

    const verdict = judgeGh4(makeFacts({ held: [first, second] }), second.assignmentId, null);

    expect(verdict).toEqual({
      ok: true,
      switchFrom: second,
      untouched: [first],
    });
  });

  it('checks OTHER_PLAN_REQUEST_OPEN before validating switch source', () => {
    const verdict = judgeGh4(
      makeFacts({
        held: [],
        openOtherPlanRequest: { requestId: 'req-open-1', planId: 'plan-other' },
      }),
      '11111111-1111-4111-8111-111111111111',
      'NOT_SAME_APPLICATION',
    );

    expect(verdict).toEqual({
      ok: false,
      code: 'OTHER_PLAN_REQUEST_OPEN',
      requestId: 'req-open-1',
      planId: 'plan-other',
    });
  });

  it('allows switching from a held plan whose revocation is already under way (Q-8)', () => {
    const held = makeHeld({ revocationUnderWay: true });
    const verdict = judgeGh4(makeFacts({ held: [held] }), held.assignmentId, null);

    expect(verdict).toEqual({
      ok: true,
      switchFrom: held,
      untouched: [],
    });
  });

  it('rejects with SWITCH_SOURCE_BUSY RENEWAL_OPEN when source has an open renewal request', () => {
    const held = makeHeld({ renewalOpenRequestId: 'req-ren-1' });
    const verdict = judgeGh4(makeFacts({ held: [held] }), held.assignmentId, null);

    expect(verdict).toEqual({
      ok: false,
      code: 'SWITCH_SOURCE_BUSY',
      reason: 'RENEWAL_OPEN',
      requestId: 'req-ren-1',
    });
  });

  it('rejects with SWITCH_SOURCE_BUSY ALREADY_BEING_SWITCHED when another switch request is open', () => {
    const held = makeHeld({ beingSwitchedByRequestId: 'req-sw-1' });
    const verdict = judgeGh4(makeFacts({ held: [held] }), held.assignmentId, null);

    expect(verdict).toEqual({
      ok: false,
      code: 'SWITCH_SOURCE_BUSY',
      reason: 'ALREADY_BEING_SWITCHED',
      requestId: 'req-sw-1',
    });
  });

  it.each<SwitchSourceInvalid>([
    'NOT_HELD',
    'NOT_SAME_APPLICATION',
    'SAME_PLAN',
    'TYPE_NOT_SWITCHABLE',
    'NOT_GRANTED',
    'ROLE_RIGHT',
  ])('returns SWITCH_SOURCE_INVALID with reason %s when invalidSource is set', (reason) => {
    const held = makeHeld();
    const verdict = judgeGh4(makeFacts({ held: [held] }), held.assignmentId, reason);

    expect(verdict).toEqual({
      ok: false,
      code: 'SWITCH_SOURCE_INVALID',
      reason,
    });
  });
});
