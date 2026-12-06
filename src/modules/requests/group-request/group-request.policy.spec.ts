import {
  GROUP_EMPLOYEE_MAX,
  GROUP_HEAD_MAX,
  checkGroupPlan,
  checkLineCount,
  checkLines,
  maxLines,
  type LineFacts,
} from './group-request.policy';

const person = (over: Partial<LineFacts> = {}): LineFacts => ({
  employeeId: 'e1',
  departmentId: 'P-DES',
  active: true,
  workEmail: 'e1@acme.vn',
  employmentType: 'STAFF',
  hireDate: '2026-01-05',
  holdsAccess: false,
  hasOpenRequest: false,
  isDepartmentHead: false,
  termRefusal: null,
  spendingApprover: false,
  ...over,
});

describe('which plans take a group of people (US-05-17 AC-14)', () => {
  it('takes a plan that gives each person an account of their own, whatever its name', () => {
    expect(checkGroupPlan({ applicationKind: 'SAAS', provisioningType: 'K2' })).toBeNull();
    expect(checkGroupPlan({ applicationKind: 'LICENSED', provisioningType: 'K2' })).toBeNull();
  });

  it.each(['K1', 'K3', 'K4', 'K5'] as const)('refuses the kind %s: it does not give each person an account', (kind) => {
    expect(checkGroupPlan({ applicationKind: 'SAAS', provisioningType: kind })).toBe('KIND_NOT_MULTI_SEAT');
  });

  it('refuses internal software as not paid, before it looks at the kind', () => {
    expect(checkGroupPlan({ applicationKind: 'INTERNAL', provisioningType: 'K5' })).toBe('NOT_PAID_SOFTWARE');
    expect(checkGroupPlan({ applicationKind: 'INTERNAL', provisioningType: 'K2' })).toBe('NOT_PAID_SOFTWARE');
  });

  it('is decided by the facts of the plan and never reads its name', () => {
    const plan = { applicationKind: 'SAAS', provisioningType: 'K2', planName: 'Figma Organization' } as const;
    const renamed = { ...plan, planName: 'Anything else' };

    expect(checkGroupPlan(plan)).toBe(checkGroupPlan(renamed));
  });
});

describe('how many people a request names (US-05-17 AC-2, AC-13)', () => {
  const ids = (count: number) => Array.from({ length: count }, (_, index) => `e${index}`);

  it('lets an Employee name ten people and not eleven, and a head up to a hundred', () => {
    expect(maxLines(false)).toBe(GROUP_EMPLOYEE_MAX);
    expect(maxLines(true)).toBe(GROUP_HEAD_MAX);
    expect(checkLineCount({ senderIsHead: false, requested: ids(10) }).tooMany).toBeNull();
    expect(checkLineCount({ senderIsHead: false, requested: ids(11) }).tooMany).toEqual({ max: 10 });
    expect(checkLineCount({ senderIsHead: true, requested: ids(25) }).tooMany).toBeNull();
    expect(checkLineCount({ senderIsHead: true, requested: ids(100) }).tooMany).toBeNull();
    expect(checkLineCount({ senderIsHead: true, requested: ids(101) }).tooMany).toEqual({ max: 100 });
  });

  it('asks for at least two different people, whoever sends it (QĐ-100aa)', () => {
    for (const senderIsHead of [false, true]) {
      expect(checkLineCount({ senderIsHead, requested: ['a'] }).tooFew).toEqual({ min: 2 });
      expect(checkLineCount({ senderIsHead, requested: ['a', 'a'] }).tooFew).toEqual({ min: 2 });
      expect(checkLineCount({ senderIsHead, requested: ['a', 'b'] }).tooFew).toBeNull();
    }
  });

  it('names the people who are named more than once, each once', () => {
    expect(checkLineCount({ senderIsHead: false, requested: ['a', 'b', 'a', 'c', 'a', 'b'] }).duplicates).toEqual([
      'a',
      'b',
    ]);
    expect(checkLineCount({ senderIsHead: false, requested: ['a', 'b'] }).duplicates).toEqual([]);
  });
});

describe('what each person named must have (US-05-17 AC-2, AC-8, AC-12, AC-15)', () => {
  const check = (people: LineFacts[]) => checkLines('P-DES', people);

  it('lists nobody when every person may be named', () => {
    expect(check([person({ employeeId: 'a' }), person({ employeeId: 'b' })])).toEqual([]);
  });

  it.each([
    ['somebody of another department', { departmentId: 'P-ENG' }, 'OUTSIDE_DEPARTMENT'],
    ['somebody who is in no department', { departmentId: null }, 'OUTSIDE_DEPARTMENT'],
    ['a person who left', { active: false }, 'NOT_ACTIVE'],
    ['a person with no work email', { workEmail: null }, 'EMAIL_REQUIRED'],
    ['a person who already holds the plan', { holdsAccess: true }, 'HAS_ACCESS'],
    ['a person with a request for the plan open', { hasOpenRequest: true }, 'HAS_OPEN_REQUEST'],
    [
      'a person who holds another K1/K2 plan of the same application (AC-12)',
      { holdsOtherPlan: true },
      'HOLDS_OTHER_PLAN',
    ],
  ] as const)('refuses %s', (_name, change, reason) => {
    expect(check([person({ employeeId: 'x', ...change })])).toEqual([{ employeeId: 'x', reason }]);
  });

  it('refuses the spending approver with a reason of their own, whatever else is true of the line (D-S21)', () => {
    const approver = person({ employeeId: 'c1', spendingApprover: true });

    expect(check([approver])).toEqual([{ employeeId: 'c1', reason: 'SPENDING_APPROVER' }]);
    expect(check([{ ...approver, departmentId: 'P-ENG', active: false, workEmail: null, holdsAccess: true }])).toEqual([
      { employeeId: 'c1', reason: 'SPENDING_APPROVER' },
    ]);
    expect(check([person({ employeeId: 'e2' }), approver])).toEqual([
      { employeeId: 'c1', reason: 'SPENDING_APPROVER' },
    ]);
  });

  it('takes an intern with no day of their own: the system works it out', () => {
    expect(check([person({ employmentType: 'INTERN' })])).toEqual([]);
  });

  it('T-R38, INV-07: refuses on their own line a person with a term when the group gives no months or no end, and nobody else', () => {
    const refused = check([
      person({ employeeId: 'staff' }),
      person({ employeeId: 'intern', employmentType: 'INTERN', termRefusal: 'TERM_LONG_TERM_NOT_ALLOWED' }),
      person({ employeeId: 'contractor', employmentType: 'CONTRACTOR', termRefusal: 'TERM_REQUIRED' }),
    ]);

    expect(refused).toEqual([
      { employeeId: 'intern', reason: 'TERM_LONG_TERM_NOT_ALLOWED' },
      { employeeId: 'contractor', reason: 'TERM_REQUIRED' },
    ]);
  });

  it('gives the first reason of a person in the order a caller should learn it', () => {
    const many = person({ employeeId: 'x', departmentId: 'P-ENG', active: false, workEmail: null, holdsAccess: true });

    expect(check([many])).toEqual([{ employeeId: 'x', reason: 'OUTSIDE_DEPARTMENT' }]);
    expect(check([{ ...many, departmentId: 'P-DES' }])).toEqual([{ employeeId: 'x', reason: 'NOT_ACTIVE' }]);
    expect(check([{ ...many, departmentId: 'P-DES', active: true }])).toEqual([
      { employeeId: 'x', reason: 'EMAIL_REQUIRED' },
    ]);
    expect(check([{ ...many, departmentId: 'P-DES', active: true, workEmail: 'x@acme.vn' }])).toEqual([
      { employeeId: 'x', reason: 'HAS_ACCESS' },
    ]);
  });

  it('gathers the reasons of every person, not only the first person who fails', () => {
    const refused = check([
      person({ employeeId: 'a', departmentId: 'P-ENG' }),
      person({ employeeId: 'b' }),
      person({ employeeId: 'c', holdsAccess: true }),
      person({ employeeId: 'd', hasOpenRequest: true }),
    ]);

    expect(refused).toEqual([
      { employeeId: 'a', reason: 'OUTSIDE_DEPARTMENT' },
      { employeeId: 'c', reason: 'HAS_ACCESS' },
      { employeeId: 'd', reason: 'HAS_OPEN_REQUEST' },
    ]);
  });

  it('BR-MF1-01h QĐ-106g: lists GH-2 with the other refused lines, after GH-1', () => {
    const refused = check([
      person({ employeeId: 'a', openLimitReached: true }),
      person({ employeeId: 'c', hasOpenRequest: true, openLimitReached: true }),
      person({ employeeId: 'd' }),
    ]);

    expect(refused).toEqual([
      { employeeId: 'a', reason: 'OPEN_LIMIT_REACHED' },
      { employeeId: 'c', reason: 'HAS_OPEN_REQUEST' },
    ]);
  });

  it('BR-MF1-02: rejects the current head in a group before contact checks', () => {
    const own = person({ isDepartmentHead: true, workEmail: null, employmentType: 'INTERN' });

    expect(check([own])).toEqual([{ employeeId: 'e1', reason: 'HEAD_IN_GROUP' }]);
    expect(check([{ ...own, active: false }])).toEqual([{ employeeId: 'e1', reason: 'HEAD_IN_GROUP' }]);
  });
});
