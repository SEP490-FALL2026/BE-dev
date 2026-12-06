import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { PolicyCrossCheckUnconfirmedError } from './policy-cross-check.errors';
import { CROSS_CHECK_UNCONFIRMED_EXAMPLE, toPolicyCrossCheckApiException } from './policy-cross-check.http-errors';
import { crossCheckKey, evaluateCrossChecks, findMismatches } from './policy-cross-check.policy';
import type { CrossCheckSource } from './policy-cross-check.types';

const source: CrossCheckSource = {
  requestId: 'request',
  lineEmployeeId: null,
  questionCode: '1.2-08',
  planId: 'asked',
  answer: 'YES',
  similarPlanIds: ['held'],
  heldPlanIds: ['held'],
  truncated: false,
  groupName: 'Editors',
  heldPlanNames: new Map([['held', 'Held editor']]),
};

describe('SAME_GROUP_HELD', () => {
  it.each([
    {
      label: 'personal or device-bound holding of another plan in the group',
      patch: {},
      result: 'FAIL',
      fact: 'SAME_GROUP_HELD',
    },
    {
      label: 'another plan of the same application',
      patch: { similarPlanIds: ['held', 'same-app'] },
      result: 'FAIL',
      fact: 'SAME_GROUP_HELD',
    },
    {
      label: 'OTHER functional group',
      patch: { similarPlanIds: [], groupName: 'Khác' },
      result: 'PASS',
      fact: 'SAME_GROUP_HELD',
    },
    { label: 'no effective holding', patch: { heldPlanIds: [] }, result: 'PASS', fact: 'SAME_GROUP_HELD' },
    {
      label: 'the same requested plan',
      patch: { similarPlanIds: ['asked'], heldPlanIds: ['asked'] },
      result: 'PASS',
      fact: 'SAME_GROUP_HELD',
    },
    { label: 'uncatalogued software', patch: { planId: null }, result: 'PASS', fact: 'DATA_MISSING' },
    { label: 'truncated candidates', patch: { truncated: true }, result: 'NOT_CHECKED', fact: 'DATA_MISSING' },
    {
      label: '500 candidates even without an explicit truncation flag',
      patch: { similarPlanIds: Array.from({ length: 500 }, (_, n) => `plan-${n}`) },
      result: 'NOT_CHECKED',
      fact: 'DATA_MISSING',
    },
  ])('$label', ({ patch, result, fact }) => {
    expect(evaluateCrossChecks([{ ...source, ...patch }])).toEqual([
      expect.objectContaining({
        requestId: 'request',
        lineEmployeeId: null,
        questionCode: '1.2-08',
        systemResult: result,
        factCode: fact,
      }),
    ]);
  });

  it('keeps evidence labels only on a real mismatch', () => {
    expect(evaluateCrossChecks([source])[0]).toMatchObject({ heldPlanName: 'Held editor', groupName: 'Editors' });
    const pass = evaluateCrossChecks([{ ...source, heldPlanIds: [] }])[0];
    expect(pass).not.toHaveProperty('heldPlanName');
    expect(pass).not.toHaveProperty('groupName');
  });
  it('excludes the renewed plan and reports every other held plan in the same group', () => {
    const result = evaluateCrossChecks([
      {
        ...source,
        similarPlanIds: ['asked', 'held', 'other'],
        heldPlanIds: ['asked', 'held', 'other', 'held'],
        heldPlanNames: new Map([
          ['asked', 'Current'],
          ['held', 'Held editor'],
          ['other', 'Other editor'],
        ]),
      },
    ])[0];
    expect(result).toMatchObject({
      systemResult: 'FAIL',
      heldPlans: [
        { planId: 'held', planName: 'Held editor' },
        { planId: 'other', planName: 'Other editor' },
      ],
    });
  });

  it.each([
    ['YES', 'APPROVE', 1],
    ['NO', 'APPROVE', 0],
    ['NOT_CHECKED', 'APPROVE', 0],
    ['YES', 'REJECT', 0],
    ['YES', 'RETURN', 0],
    ['YES', 'CONFIRM', 0],
  ] as const)('requires confirmation only for FAIL + %s + %s', (answer, decision, count) => {
    expect(findMismatches(evaluateCrossChecks([{ ...source, answer }]), [], decision)).toHaveLength(count);
  });

  it('matches confirmation by request, beneficiary line and question, ignoring stale confirmations', () => {
    const results = evaluateCrossChecks([
      { ...source, lineEmployeeId: 'a' },
      { ...source, lineEmployeeId: 'b' },
      { ...source, requestId: 'other', lineEmployeeId: 'a' },
    ]);
    expect(
      findMismatches(
        results,
        [
          { requestId: 'request', lineEmployeeId: 'a', questionCode: '1.2-08' },
          { requestId: 'request', lineEmployeeId: 'b', questionCode: '1.7-08' },
          { requestId: 'stale', questionCode: '1.2-08' },
        ],
        'APPROVE',
      ).map((row) => [row.requestId, row.lineEmployeeId]),
    ).toEqual([
      ['request', 'b'],
      ['other', 'a'],
    ]);
    expect(crossCheckKey('request', null)).toBe('request');
    expect(crossCheckKey('request', 'a')).toBe('request:a');
  });

  it('does not demand stale confirmations when a holding disappears or the candidate read is incomplete', () => {
    expect(
      findMismatches(
        evaluateCrossChecks([
          { ...source, heldPlanIds: [] },
          { ...source, truncated: true },
        ]),
        [],
        'APPROVE',
      ),
    ).toEqual([]);
  });

  it('maps the domain refusal to 422 with evidence and without internal answer metadata', () => {
    const mapped = toPolicyCrossCheckApiException(new PolicyCrossCheckUnconfirmedError(evaluateCrossChecks([source])));
    expect(mapped).toBeInstanceOf(ApiException);
    if (!(mapped instanceof ApiException)) throw new Error('Expected API error');
    expect(mapped.getStatus()).toBe(422);
    expect(mapped.getResponse()).toEqual({
      code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
      message: 'Cross-check mismatches must be confirmed before approval.',
      details: {
        mismatches: [
          {
            requestId: 'request',
            questionCode: '1.2-08',
            factCode: 'SAME_GROUP_HELD',
            heldPlanName: 'Held editor',
            heldPlans: [{ planId: 'held', planName: 'Held editor' }],
            groupName: 'Editors',
          },
        ],
      },
    });
  });
});

it('publishes short placeholders in the single cross-check error example', () => {
  const text = JSON.stringify(CROSS_CHECK_UNCONFIRMED_EXAMPLE).replace(/\b[A-Z][A-Z0-9_]*(?:\.[A-Z0-9_]+)*\b/g, '');
  expect(text).not.toMatch(/[A-Za-z0-9_-]{32,}/);
  expect(CROSS_CHECK_UNCONFIRMED_EXAMPLE.details).toHaveProperty('mismatches');
});
