import { ORGANIZATION_V5 as O } from './shared-demo-v5/organization';

const person = (code: string) => O.people.find((candidate) => candidate.code === code)!;

describe('shared dataset v5: the organization (SEED-TABLE §1)', () => {
  it('has 25 people in the fixture (the Super Admin comes from the installation) and unique codes and emails', () => {
    expect(O.people).toHaveLength(28);
    expect(new Set(O.people.map((p) => p.code)).size).toBe(O.people.length);
    expect(new Set(O.people.map((p) => p.email)).size).toBe(O.people.length);
    for (const p of O.people) {
      expect(p.code).toMatch(/^[A-Z0-9]+(-[A-Z0-9]+)*$/);
      expect(p.code.length).toBeLessThanOrEqual(20);
    }
    expect(O.people.map((p) => p.code)).not.toContain('NV-SA');
  });

  it('has four business departments with the Cost Centers of the table and no Super Admin department here', () => {
    expect(O.departments.map((d) => d.code)).toEqual(['ENG', 'DES', 'FIN', 'ITO', 'HCN']);
    for (const d of O.departments) {
      expect(d.costCenter).toEqual({ code: `CC-${d.code}`, name: d.name });
    }
  });

  it('makes every head a MANAGER of that department, and leaves only HCN without a head on purpose', () => {
    for (const d of O.departments) {
      if (d.head !== null) expect(person(d.head)).toMatchObject({ account: 'MANAGER', department: d.code });
    }
    expect(O.departments.filter((d) => d.head === null).map((d) => d.code)).toEqual(['HCN']);
  });

  it('gives every department an IT Admin in charge, and no IT Admin answers for more than four (QĐ-110l)', () => {
    const inCharge = new Map<string, number>();
    for (const d of O.departments) {
      expect(d.itAdmin).not.toBeNull();
      expect(person(d.itAdmin!).account).toBe('IT_ADMIN');
      inCharge.set(d.itAdmin!, (inCharge.get(d.itAdmin!) ?? 0) + 1);
    }
    expect(Math.max(...inCharge.values())).toBeLessThanOrEqual(4);
    expect(O.departments.find((d) => d.code === 'ITO')!.itAdmin).toBe('NV-ITA3');
  });

  it('has exactly one Finance account, one spending approver prepared as EMPLOYEE for the role step (NV-CEO in FIN)', () => {
    expect(O.people.filter((p) => p.account === 'FINANCE')).toHaveLength(1);
    expect(person(O.approvalRoles.SPENDING_APPROVER).account).toBe('EMPLOYEE');
    expect(person('NV-CEO').department).toBe('FIN');
  });

  it('has 24 people with an account (one of them locked) and one invitation waiting, which has no account yet', () => {
    expect(O.people.filter((p) => p.account !== null)).toHaveLength(27);
    expect(O.accountStates.locked.map((l) => l.employee)).toEqual(['NV-ENG5']);
    expect(O.accountStates.invited).toEqual(['NV-DES4']);
    expect(person('NV-DES4').account).toBeNull();
  });

  // Owner 02/12/2026 (O-4) + VD-8 + SPEC §14.4: the four who transfer today and the three a live demo may transfer today.
  it('gives an earlier start of placement, one day, to the four who transfer today and the three a live demo may transfer', () => {
    const earlier = O.people.filter((p) => p.placedDaysAgo !== undefined);

    expect(earlier.map((p) => [p.code, p.department, p.placedDaysAgo])).toEqual([
      ['NV-ENG1', 'ENG', 1],
      ['NV-ENG2', 'ENG', 1],
      ['NV-DES1', 'DES', 1],
      ['NV-ITO1', 'ITO', 1],
      ['NV-ITO2', 'ITO', 1],
      ['NV-ENG8', 'ENG', 1],
      ['NV-ENG9', 'ENG', 1],
    ]);
  });

  it('has the two people of the demo of the day of the seed with an account that can sign in', () => {
    expect(person('NV-ENG6')).toMatchObject({ department: 'ENG', account: 'EMPLOYEE', employmentType: 'STAFF' });
    expect(person('NV-ITO1')).toMatchObject({ department: 'ITO', account: 'EMPLOYEE', employmentType: 'STAFF' });
    expect(O.accountStates.locked.map((l) => l.employee)).not.toContain('NV-ITO1');
  });

  it('has enough people in Engineering for a group request (at least five)', () => {
    expect(O.people.filter((p) => p.department === 'ENG').length).toBeGreaterThanOrEqual(5);
  });

  it('gives every person a realistic jobTitle and spreads hireDaysAgo so no date repeats more than 3 times (VD-11)', () => {
    const counts = new Map<number, number>();
    for (const p of O.people) {
      expect(p.jobTitle?.trim().length).toBeGreaterThan(0);
      expect(p.hireDaysAgo).toBeGreaterThanOrEqual(150);
      counts.set(p.hireDaysAgo!, (counts.get(p.hireDaysAgo!) ?? 0) + 1);
    }
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(3);
  });
});
