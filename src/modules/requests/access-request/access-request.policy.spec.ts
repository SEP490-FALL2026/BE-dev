import { JsonColumnShapeError } from '../../../infrastructure/database/json-column.errors';
import { requestPolicyJson } from './access-request.json';
import { submitBodySchema } from './access-request.dto';
import {
  CURRENT_POLICY_VERSION,
  RECORDED_AS,
  canReadRequest,
  canViewRequest,
  chargedCostCenterId,
  currentMissingReasonOf,
  isOpenStepState,
  k1TransferReplacementPeriod,
  mayRequest,
  policyFor,
  proposalPolicy,
  replayOutcome,
  termDetailsOf,
  type RequestPolicy,
  type RequestStepState,
} from './access-request.policy';

describe('who may see a request (BM-01: the requester, the people who decide, the IT Admin)', () => {
  const request = {
    requesterEmployeeId: 'sender',
    beneficiaryEmployeeIds: ['for-1'],
    needStepAssigneeEmployeeId: 'head',
  };
  const person = (employeeId: string, ...roles: string[]) => ({ employeeId, roles });

  it.each([
    ['the person who sent it', person('sender')],
    ['the person it is for', person('for-1')],
    ['the person who holds its need step', person('head', 'MANAGER')],
    ['an IT Admin', person('somebody-else', 'IT_ADMIN')],
  ])('lets %s see it', (_who, actor) => {
    expect(canViewRequest(actor, request)).toBe(true);
  });

  it.each([
    ['another employee', person('other')],
    ['a Finance user', person('finance', 'FINANCE')],
    ['a Super Admin, who files and decides no business record (SoD-1)', person('root', 'SUPER_ADMIN')],
    ['a head of another department', person('other-head', 'MANAGER')],
  ])('does not let %s see it', (_who, actor) => {
    expect(canViewRequest(actor, request)).toBe(false);
  });

  it('lets nobody in through a step nobody holds', () => {
    expect(canViewRequest(person('other'), { ...request, needStepAssigneeEmployeeId: null })).toBe(false);
  });
});

describe('who reads a request and its history (FR-3.7, SoD-1, SoD-3, SoD-7)', () => {
  const facts = {
    requesterEmployeeId: 'sender',
    beneficiaryEmployeeIds: ['for-1', 'for-2'],
    needStepAssigneeEmployeeId: 'head',
    isGroup: false,
    departmentId: 'dept-a',
    actorHeadsDepartmentId: null,
    spendStepOpened: false,
    spendApproved: false,
  };
  const person = (employeeId: string, ...roles: string[]) => ({ employeeId, roles });
  const whole = { read: true, onlyLineOf: null };

  it.each([
    ['the sender', person('sender'), facts],
    ['the person who holds the need step', person('head', 'MANAGER'), facts],
    ['an IT Admin', person('it', 'IT_ADMIN'), facts],
    [
      'the head today of the department it was sent from',
      person('h2', 'MANAGER'),
      { ...facts, actorHeadsDepartmentId: 'dept-a' },
    ],
    [
      'a spending approver once a spend step was opened',
      person('c1', 'SPENDING_APPROVER'),
      { ...facts, spendStepOpened: true },
    ],
    ['Finance once the spend was approved', person('f1', 'FINANCE'), { ...facts, spendApproved: true }],
  ])('lets %s read the whole request', (_who, actor, given) => {
    expect(canReadRequest(actor, given)).toEqual(whole);
  });

  it.each([
    ['the head of another department', person('h3', 'MANAGER'), { ...facts, actorHeadsDepartmentId: 'dept-b' }],
    ['a spending approver before a spend step was opened', person('c1', 'SPENDING_APPROVER'), facts],
    ['Finance before the spend was approved', person('f1', 'FINANCE'), { ...facts, spendStepOpened: true }],
    ['a Super Admin, whatever the request (SoD-1)', person('root', 'SUPER_ADMIN'), { ...facts, spendApproved: true }],
    ['an employee with no part in it', person('other', 'EMPLOYEE'), facts],
  ])('does not let %s read it', (_who, actor, given) => {
    expect(canReadRequest(actor, given)).toEqual({ read: false });
  });

  it('lets a person a request is for read it, and of a request for a group only their own line', () => {
    expect(canReadRequest(person('for-1'), facts)).toEqual(whole);
    expect(canReadRequest(person('for-2'), { ...facts, isGroup: true })).toEqual({ read: true, onlyLineOf: 'for-2' });
  });

  it('gives the whole of a request for a group to a person of it who also reads it in another part', () => {
    expect(canReadRequest(person('for-1', 'IT_ADMIN'), { ...facts, isGroup: true })).toEqual(whole);
  });
});

describe('the policy fixed when a request is sent (US-05-02)', () => {
  it('sends internal software with no fee to the need step and then to the IT Admin by hand, with no spend step (AC-9)', () => {
    expect(policyFor('INTERNAL', 2)).toEqual({
      version: CURRENT_POLICY_VERSION,
      branch: 'INTERNAL_FREE',
      chain: ['NEED', 'IT_EXECUTION'],
      slaWorkingDays: 2,
    });
  });

  it.each(['SAAS', 'LICENSED'] as const)(
    'puts a spend step between the need step and the IT Admin for %s software already in the catalog',
    (kind) => {
      expect(policyFor(kind, 3)).toEqual({
        version: CURRENT_POLICY_VERSION,
        branch: 'PAID_IN_CATALOG',
        chain: ['NEED', 'SPEND_APPROVAL', 'IT_EXECUTION'],
        slaWorkingDays: 3,
      });
    },
  );

  it('is a fresh value each time, so a later change cannot reach a request already sent', () => {
    const first = policyFor('SAAS', 2);
    first.chain.push('NEED');

    expect(policyFor('SAAS', 2).chain).toEqual(['NEED', 'SPEND_APPROVAL', 'IT_EXECUTION']);
  });
});

describe('who may send a request (QĐ-87a, SoD-1, F30)', () => {
  it('lets everybody but the Super Admin send one', () => {
    expect(mayRequest(['EMPLOYEE'])).toBe(true);
    expect(mayRequest(['EMPLOYEE', 'MANAGER'])).toBe(true);
    expect(mayRequest(['IT_ADMIN'])).toBe(true);
    expect(mayRequest([])).toBe(true);
  });

  it('refuses the Super Admin whatever else they hold', () => {
    expect(mayRequest(['SUPER_ADMIN'])).toBe(false);
    expect(mayRequest(['EMPLOYEE', 'SUPER_ADMIN'])).toBe(false);
  });
});

describe('the Cost Center a request is charged to (F91, QĐ-87g)', () => {
  it('is the one a request that costs money carries', () => {
    expect(chargedCostCenterId({ id: 'r-1', costCenterId: 'cc-1' })).toBe('cc-1');
  });

  it('is refused, naming the request, for one that carries none: only a free internal request is without, and nothing is charged for it', () => {
    expect(() => chargedCostCenterId({ id: 'r-9', costCenterId: null })).toThrow(
      'The request r-9 is charged to no Cost Center.',
    );
  });
});

describe('requestPolicyJson (the codec of access_requests.policy)', () => {
  const stored = {
    version: 1,
    branch: 'PAID_IN_CATALOG',
    chain: ['NEED', 'SPEND_APPROVAL', 'IT_EXECUTION'],
    slaWorkingDays: 3,
  };

  it('reads the policy of a sent request as the domain type', () => {
    const policy: RequestPolicy = requestPolicyJson.decode(stored);

    expect(policy).toEqual({ ...stored });
  });

  it.each([
    ['a missing field', { version: 1, branch: 'PAID_IN_CATALOG', slaWorkingDays: 3 }],
    ['a version that is text', { ...stored, version: '1' }],
    ['a branch the policy does not know', { ...stored, branch: 'FREE_FOR_ALL' }],
    ['a step of the chain the policy does not know', { ...stored, chain: ['NEED', 'LUNCH'] }],
    ['null', null],
    ['the content of a draft', { draft: { kind: 'INDIVIDUAL' } }],
  ])('refuses %s with the table and the column, and never the value', (_label, value) => {
    expect(() => requestPolicyJson.decode(value)).toThrow(JsonColumnShapeError);
    expect(() => requestPolicyJson.decode(value)).toThrow('access_requests.policy');
    expect(() => requestPolicyJson.decode(value)).not.toThrow(/INDIVIDUAL|LUNCH|FREE_FOR_ALL/);
  });

  // The JSON a request has always been written with: the object `policyFor` and `proposalPolicy` return, key for key.
  it('writes the same JSON as the policy object has always been written as, for each branch', () => {
    const free = policyFor('INTERNAL', 2);
    const paid = policyFor('SAAS', 3);
    const proposal = proposalPolicy(5);

    expect(requestPolicyJson.encode(free)).toEqual({
      version: CURRENT_POLICY_VERSION,
      branch: 'INTERNAL_FREE',
      chain: ['NEED', 'IT_EXECUTION'],
      slaWorkingDays: 2,
    });
    expect(requestPolicyJson.encode(paid)).toEqual({ ...stored, version: CURRENT_POLICY_VERSION });
    expect(requestPolicyJson.encode(proposal)).toEqual({
      version: CURRENT_POLICY_VERSION,
      branch: 'NEW_SOFTWARE',
      chain: ['NEED', 'IT_ASSESSMENT', 'SPEND_APPROVAL', 'IT_EXECUTION'],
      slaWorkingDays: 5,
    });
    for (const policy of [free, paid, proposal]) {
      expect(requestPolicyJson.encode(policy)).toEqual(JSON.parse(JSON.stringify(policy)));
      expect(requestPolicyJson.decode(JSON.parse(JSON.stringify(requestPolicyJson.encode(policy))))).toEqual(policy);
    }
  });
});

describe('BR-MF1-02: one-step policy chains', () => {
  const routing = { mode: 'ONE_STEP' as const, oneStepReason: 'REQUESTER_IS_HEAD' as const };
  it('has only IT execution for internal software', () =>
    expect(policyFor('INTERNAL', 2, routing).chain).toEqual(['IT_EXECUTION']));
  it('has spend then IT execution for catalog paid software', () =>
    expect(policyFor('SAAS', 2, routing).chain).toEqual(['SPEND_APPROVAL', 'IT_EXECUTION']));
  it('keeps assessment then spend for proposed software', () =>
    expect(proposalPolicy(2, routing).chain).toEqual(['IT_ASSESSMENT', 'SPEND_APPROVAL', 'IT_EXECUTION']));
});

describe('QĐ-111an, R-4: RATE_MISSING is a reason an older release wrote and is only read now', () => {
  it('reads a request or a batch item an older release sent back for want of a rate as the missing price it comes to: the price is not in dong', () => {
    expect(currentMissingReasonOf('RATE_MISSING')).toBe('PRICE_MISSING');
  });

  it('leaves every other reason as it was', () => {
    for (const reason of ['PRICE_MISSING', 'PRICE_EXPIRED', 'NO_APPROVED_BUDGET', 'OVER_RESERVE'] as const) {
      expect(currentMissingReasonOf(reason)).toBe(reason);
    }
  });
});

describe('W3-17 Case 6 (QĐ-117c): K1 annual transfer-grace replacement period', () => {
  it('keeps the running month in the old department and starts the new department charge from the next billing cycle', () => {
    expect(
      k1TransferReplacementPeriod({
        billingAnchorOn: '2026-11-05',
        personalCommitmentMonths: 12,
        today: '2027-03-20',
      }),
    ).toEqual({
      keepSource: true,
      paidThroughOn: '2027-11-04',
      oldDepartmentCycleEndsOn: '2027-04-04',
      chargeFrom: '2027-04-05',
      chargeThrough: '2027-11-04',
    });
  });

  it('returns null for K1 monthly or missing billing anchor', () => {
    expect(
      k1TransferReplacementPeriod({
        billingAnchorOn: '2026-11-05',
        personalCommitmentMonths: 1,
        today: '2027-03-20',
      }),
    ).toBeNull();
    expect(
      k1TransferReplacementPeriod({
        billingAnchorOn: null,
        personalCommitmentMonths: 12,
        today: '2027-03-20',
      }),
    ).toBeNull();
  });
});

describe('isOpenStepState', () => {
  it.each<[RequestStepState, boolean]>([
    ['PENDING', true],
    ['WAITING', true],
    ['APPROVED', false],
    ['REJECTED', false],
    ['CLOSED', false],
    ['COMPLETED', false],
    ['NOT_REQUIRED', false],
  ])('treats %s as open=%s', (state, expected) => {
    expect(isOpenStepState(state)).toBe(expected);
  });
});

describe('termDetailsOf', () => {
  it('accepts twelve whole months at the request boundary and rejects fractional months', () => {
    const body = { planId: '00000000-0000-4000-8000-000000000001', businessReason: 'Project', termMonths: 12 };

    expect(submitBodySchema.safeParse(body).success).toBe(true);
    expect(submitBodySchema.safeParse({ ...body, termMonths: 1.5 }).success).toBe(false);
  });

  it.each([
    ['TERM_CONTRACT_ENDED' as const, '2026-10-31' as const, 'K2' as const, { contractEndDate: '2026-10-31' }],
    ['K1_ANNUAL_CONTRACT_TOO_SHORT' as const, '2027-03-31' as const, 'K1' as const, { contractEndDate: '2027-03-31' }],
    ['TERM_MONTHS_OUT_OF_RANGE' as const, null, 'K1' as const, { maxMonths: 12, provisioningType: 'K1' }],
    ['TERM_MONTHS_OUT_OF_RANGE' as const, null, null, { maxMonths: 12 }],
    ['TERM_REQUIRED' as const, null, null, null],
    ['TERM_NOT_ASKED' as const, null, 'K2' as const, null],
    ['TERM_LONG_TERM_NOT_ALLOWED' as const, null, 'K1' as const, null],
    ['K1_ANNUAL_TERM_FIXED' as const, null, 'K1' as const, null],
  ])('maps %s with contractEndDate=%s and kind=%s', (reason, contractEndDate, kind, expected) => {
    expect(termDetailsOf({ reason, contractEndDate, kind })).toEqual(expected);
  });
});

describe('RECORDED_AS & replayOutcome', () => {
  it('maps each decision verb to its recorded approval record value', () => {
    expect(RECORDED_AS).toEqual({
      APPROVE: 'APPROVED',
      REJECT: 'REJECTED',
      RETURN: 'RETURNED',
    });
  });

  it.each([
    ['APPROVED' as const, 'APPROVE' as const, { outcome: 'APPROVED', reason: 'ALREADY_DECIDED' }],
    ['REJECTED' as const, 'REJECT' as const, { outcome: 'REJECTED', reason: 'ALREADY_DECIDED' }],
    ['RETURNED' as const, 'RETURN' as const, { outcome: 'RETURNED', reason: 'ALREADY_DECIDED' }],
    ['APPROVED' as const, 'REJECT' as const, null],
    ['RETURNED' as const, 'APPROVE' as const, null],
    [null, 'APPROVE' as const, null],
    [undefined, 'RETURN' as const, null],
  ])('replays recorded=%s for asked=%s as %s', (recorded, asked, expected) => {
    expect(replayOutcome(recorded, asked)).toEqual(expected);
  });
});
