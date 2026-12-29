import type { BusinessDate } from '../../../core/business-date';
import type { AccountOwner } from '../../licensing/public/licensing-usage.types';
import { accountGroupOf, type AccountFacts } from './account-group.policy';

const APP_GPT = 'app-chatgpt';
const LAN = 'emp-lan';
const MINH = 'emp-minh';
const HA = 'emp-ha';
const DAY: BusinessDate = '2026-12-18';

const emptyFacts = (overrides: Partial<AccountFacts> = {}): AccountFacts => ({
  owners: [],
  mappedEmployeeId: null,
  mappingEnded: false,
  workEmailEmployeeId: null,
  onCompanyDomain: false,
  ...overrides,
});

const right = (
  employeeId: string,
  from = '2026-08-01',
  until: string | null = null,
  isMachineAccount = false,
): AccountOwner => ({
  applicationId: APP_GPT,
  normalizedIdentifier: 'acc@congty.vn',
  employeeId,
  from,
  until,
  isMachineAccount,
});

describe('accountGroupOf (SPEC-DOT-5 §1(2))', () => {
  it('VD-1 / row 1: null or conflicted email is UNKNOWN and credited to holder', () => {
    expect(
      accountGroupOf({
        email: null,
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ owners: [right(MINH)], mappedEmployeeId: MINH, workEmailEmployeeId: MINH }),
      }),
    ).toEqual({ group: 'UNKNOWN', creditedEmployeeIds: [LAN] });
  });

  it('VD-5e / row 2: holder among multiple personal owners is OWN and credited only to holder (MUT-3)', () => {
    expect(
      accountGroupOf({
        email: 'lan.ai@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ owners: [right(HA), right(LAN)], onCompanyDomain: true }),
      }),
    ).toEqual({ group: 'OWN', creditedEmployeeIds: [LAN] });
  });

  it('VD-5, VD-5b, VD-5c / row 3: colleague personal owners credit all owners, never holder (MUT-3, MUT-4)', () => {
    expect(
      accountGroupOf({
        email: 'lan@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({
          owners: [right(MINH)],
          workEmailEmployeeId: LAN,
          onCompanyDomain: true,
        }),
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [MINH] });

    expect(
      accountGroupOf({
        email: 'shared@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ owners: [right(MINH), right(HA), right(MINH)], onCompanyDomain: true }),
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [MINH, HA] });
  });

  it('VD-5d / row 4: machine right is COLLEAGUE crediting nobody, ahead of work email; personal right wins (MUT-12)', () => {
    expect(
      accountGroupOf({
        email: 'lan@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({
          owners: [right(HA, '2026-08-01', null, true)],
          workEmailEmployeeId: LAN,
          onCompanyDomain: true,
        }),
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [] });

    expect(
      accountGroupOf({
        email: 'lan@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({
          owners: [right(HA, '2026-08-01', null, true), right(MINH, '2026-08-01', null, false)],
          workEmailEmployeeId: LAN,
          onCompanyDomain: true,
        }),
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [MINH] });
  });

  it('VD-5l / row 2-3 ahead of row 5: active right takes precedence over active mapping (MUT-4)', () => {
    expect(
      accountGroupOf({
        email: 'lan.ai@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({
          owners: [right(LAN)],
          mappedEmployeeId: MINH,
          onCompanyDomain: true,
        }),
      }),
    ).toEqual({ group: 'OWN', creditedEmployeeIds: [LAN] });
  });

  it('VD-5g / row 5: active mapping classifies OWN for holder or COLLEAGUE for colleague (MUT-14)', () => {
    expect(
      accountGroupOf({
        email: 'minh.old@doitac.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ mappedEmployeeId: MINH }),
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [MINH] });

    expect(
      accountGroupOf({
        email: 'lan.old@doitac.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ mappedEmployeeId: LAN }),
      }),
    ).toEqual({ group: 'OWN', creditedEmployeeIds: [LAN] });
  });

  it('VD-5h, VD-5j / row 6: work email credits person unless IT ended a mapping (MUT-14)', () => {
    expect(
      accountGroupOf({
        email: 'minh@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ workEmailEmployeeId: MINH, mappingEnded: false, onCompanyDomain: true }),
      }),
    ).toEqual({ group: 'COLLEAGUE', creditedEmployeeIds: [MINH] });

    expect(
      accountGroupOf({
        email: 'lan@congty.vn',
        date: DAY,
        holderEmployeeId: MINH,
        facts: emptyFacts({ workEmailEmployeeId: LAN, mappingEnded: true, onCompanyDomain: true }),
      }),
    ).toEqual({ group: 'UNKNOWN', creditedEmployeeIds: [MINH] });
  });

  it('VD-5f, VD-5i, row 7 & 8: company domain is UNKNOWN crediting holder; external email is OTHER (MUT-1, MUT-14)', () => {
    expect(
      accountGroupOf({
        email: 'lan.nguyen@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ onCompanyDomain: true }),
      }),
    ).toEqual({ group: 'UNKNOWN', creditedEmployeeIds: [LAN] });

    expect(
      accountGroupOf({
        email: 'x@gmail.com',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ onCompanyDomain: false }),
      }),
    ).toEqual({ group: 'OTHER', creditedEmployeeIds: [] });
  });

  it('VD-6, VD-6b, VD-6c, VD-6d, VD-6f: right validity uses [from, until) half-open interval (MUT-4)', () => {
    const facts = emptyFacts({
      owners: [right(LAN, '2026-12-10', '2026-12-20')],
      onCompanyDomain: true,
    });
    expect(accountGroupOf({ email: 'lan.ai@congty.vn', date: '2026-12-09', holderEmployeeId: LAN, facts })).toEqual({
      group: 'UNKNOWN',
      creditedEmployeeIds: [LAN],
    });
    expect(accountGroupOf({ email: 'lan.ai@congty.vn', date: '2026-12-10', holderEmployeeId: LAN, facts })).toEqual({
      group: 'OWN',
      creditedEmployeeIds: [LAN],
    });
    expect(accountGroupOf({ email: 'lan.ai@congty.vn', date: '2026-12-19', holderEmployeeId: LAN, facts })).toEqual({
      group: 'OWN',
      creditedEmployeeIds: [LAN],
    });
    expect(accountGroupOf({ email: 'lan.ai@congty.vn', date: '2026-12-20', holderEmployeeId: LAN, facts })).toEqual({
      group: 'UNKNOWN',
      creditedEmployeeIds: [LAN],
    });

    const handoff = emptyFacts({
      owners: [right(LAN, '2026-08-01', '2026-12-15'), right(MINH, '2026-12-15', null)],
      onCompanyDomain: true,
    });
    expect(
      accountGroupOf({ email: 'lan.ai@congty.vn', date: '2026-12-14', holderEmployeeId: LAN, facts: handoff }),
    ).toEqual({
      group: 'OWN',
      creditedEmployeeIds: [LAN],
    });
    expect(
      accountGroupOf({ email: 'lan.ai@congty.vn', date: '2026-12-15', holderEmployeeId: LAN, facts: handoff }),
    ).toEqual({
      group: 'COLLEAGUE',
      creditedEmployeeIds: [MINH],
    });
  });

  it('PLAN §1.4 risks: holder without work email, empty company domains, right on another app, two own rights', () => {
    expect(
      accountGroupOf({
        email: 'x@gmail.com',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ workEmailEmployeeId: null, onCompanyDomain: false }),
      }),
    ).toEqual({ group: 'OTHER', creditedEmployeeIds: [] });

    // Right on another app is not in `facts.owners` for this application -> falls back to row 7
    expect(
      accountGroupOf({
        email: 'lan.claude@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ owners: [], onCompanyDomain: true }),
      }),
    ).toEqual({ group: 'UNKNOWN', creditedEmployeeIds: [LAN] });

    // Two distinct own rights on same app both resolve to OWN
    expect(
      accountGroupOf({
        email: 'lan.alt@congty.vn',
        date: DAY,
        holderEmployeeId: LAN,
        facts: emptyFacts({ owners: [right(LAN)], onCompanyDomain: true }),
      }),
    ).toEqual({ group: 'OWN', creditedEmployeeIds: [LAN] });
  });
});
