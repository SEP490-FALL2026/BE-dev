import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { PolicyCrossCheckService } from './policy-cross-check.service';

const tx = {} as DbTx;

describe('T8b: PolicyCrossCheckService excludes switchFromAssignmentId plan from SAME_GROUP_HELD', () => {
  it('excludes the plan of switchFromAssignmentId while keeping other same-group held plans', async () => {
    const repo = {
      findByIds: jest.fn().mockResolvedValue([
        {
          id: 'req-switch',
          planId: 'plan-team',
          beneficiaryEmployeeIds: ['emp-1'],
          switchFromAssignmentId: 'asg-plus',
        },
      ]),
    };
    const catalog = {
      similarPlanIdsOf: jest.fn().mockResolvedValue(
        new Map([
          [
            'plan-team',
            {
              groupName: 'AI Assistants',
              truncated: false,
              planIds: ['plan-plus', 'plan-claude'],
            },
          ],
        ]),
      ),
      getPlanSummaries: jest.fn().mockResolvedValue([{ planId: 'plan-claude', planName: 'Claude Pro' }]),
    };
    const licensing = {
      personalHoldingsIn: jest.fn().mockResolvedValue(new Map([['req-switch', ['plan-plus', 'plan-claude']]])),
      findAssignmentsByIds: jest.fn().mockResolvedValue([{ id: 'asg-plus', planId: 'plan-plus' }]),
    };
    const devices = { devicesHeldBy: jest.fn().mockResolvedValue(new Map()) };
    const activations = { activePlanIdsOn: jest.fn().mockResolvedValue(new Map()) };
    const organization = { businessToday: jest.fn().mockResolvedValue('2026-12-03') };

    const service = new PolicyCrossCheckService(
      repo as never,
      catalog as never,
      licensing as never,
      devices as never,
      activations as never,
      organization as never,
    );

    const results = await service.check(tx, {
      stepCode: '1.2',
      decision: 'APPROVE',
      mode: 'ENFORCE',
      answers: [{ itemCode: '1.2-08', answer: 'NO', check: 'PERSON', crossCheck: 'SAME_GROUP_HELD' }],
      items: [{ requestId: 'req-switch' }],
      confirmations: [],
    });

    expect(results).toHaveLength(1);
    expect(results[0]?.heldPlans).toEqual([{ planId: 'plan-claude', planName: 'Claude Pro' }]);
  });

  it('produces PASS when the only held same-group plan is the switch source plan', async () => {
    const repo = {
      findByIds: jest.fn().mockResolvedValue([
        {
          id: 'req-switch',
          planId: 'plan-team',
          beneficiaryEmployeeIds: ['emp-1'],
          switchFromAssignmentId: 'asg-plus',
        },
      ]),
    };
    const catalog = {
      similarPlanIdsOf: jest
        .fn()
        .mockResolvedValue(
          new Map([['plan-team', { groupName: 'AI Assistants', truncated: false, planIds: ['plan-plus'] }]]),
        ),
      getPlanSummaries: jest.fn().mockResolvedValue([]),
    };
    const licensing = {
      personalHoldingsIn: jest.fn().mockResolvedValue(new Map([['req-switch', ['plan-plus']]])),
      findAssignmentsByIds: jest.fn().mockResolvedValue([{ id: 'asg-plus', planId: 'plan-plus' }]),
    };
    const devices = { devicesHeldBy: jest.fn().mockResolvedValue(new Map()) };
    const activations = { activePlanIdsOn: jest.fn().mockResolvedValue(new Map()) };
    const organization = { businessToday: jest.fn().mockResolvedValue('2026-12-03') };

    const service = new PolicyCrossCheckService(
      repo as never,
      catalog as never,
      licensing as never,
      devices as never,
      activations as never,
      organization as never,
    );

    const results = await service.check(tx, {
      stepCode: '1.2',
      decision: 'APPROVE',
      mode: 'ENFORCE',
      answers: [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', crossCheck: 'SAME_GROUP_HELD' }],
      items: [{ requestId: 'req-switch' }],
      confirmations: [],
    });

    expect(results[0]?.systemResult).toBe('PASS');
    expect(results[0]?.heldPlans).toBeUndefined();
  });
});
