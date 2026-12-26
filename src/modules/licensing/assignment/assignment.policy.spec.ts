import { carryCases, carryPeriodStart } from '../../../../test/support/d6-carry-cases';
import type { AssignmentRecord, AssignmentView } from '../public/licensing.types';
import { assignmentSchema } from './assignment.dto';
import { toAssignmentWire } from './assignment.mapper';
import {
  carriedPast,
  carryStartOf,
  effectiveFromLabel,
  nextPeriodStart,
  revocationOf,
  seatsToCarry,
  toAssignmentView,
  usableDayOf,
} from './assignment.policy';

const bot: AssignmentRecord = {
  id: 'a1',
  source: 'BASELINE',
  kind: 'SERVICE',
  planId: 'p1',
  subscriptionId: 's1',
  employeeId: 'e2',
  accountIdentifier: 'ci-bot',
  reason: 'CI pipeline',
  costCenterId: 'cc-des',
  owningDepartmentId: 'd-des',
  effectiveFrom: '2026-10-01',
  effectiveFromBasis: 'ACTUAL',
  validUntil: null,
  expectedEndDate: null,
  grantedOn: null,
  predecessorId: null,
  switchSourceAssignmentId: null,
  isMachineAccount: false,
  machineAccountNote: null,
  roleRight: false,
  roleRightOriginId: null,
  roleRightLotId: null,
  failedAt: null,
  cancelledAt: null,
  createdAt: new Date('2026-10-01T00:00:00.000Z'),
};

describe('effectiveFromLabel (AC-8, QĐ-43b: a recorded start is never shown as a grant date)', () => {
  it('says the real grant date is not known when the start is only the day of recording', () => {
    expect(effectiveFromLabel('RECORDED', '2026-10-01')).toBe('ghi nhận từ 01/10/2026 — ngày cấp thật chưa biết');
  });

  it('says nothing when the grant date is the real one', () => {
    expect(effectiveFromLabel('ACTUAL', '2025-03-15')).toBeNull();
  });
});

describe('toAssignmentView', () => {
  it('shows a real start as the grant date', () => {
    expect(toAssignmentView({ ...bot, effectiveFrom: '2025-03-15', effectiveFromBasis: 'ACTUAL' })).toMatchObject({
      effectiveFrom: '2025-03-15',
      grantedOn: '2025-03-15',
      effectiveFromLabel: null,
    });
  });

  it('shows no grant date and the label for a start that is only the day of recording', () => {
    expect(toAssignmentView({ ...bot, effectiveFrom: '2026-10-01', effectiveFromBasis: 'RECORDED' })).toMatchObject({
      effectiveFrom: '2026-10-01',
      effectiveFromBasis: 'RECORDED',
      grantedOn: null,
      effectiveFromLabel: 'ghi nhận từ 01/10/2026 — ngày cấp thật chưa biết',
    });
  });

  it('omits switchSourceAssignmentId at runtime so it never reaches the wire', () => {
    const view = toAssignmentView({ ...bot, switchSourceAssignmentId: 'src-1' });
    expect('switchSourceAssignmentId' in view).toBe(false);
    expect('switchSourceAssignmentId' in toAssignmentWire(view)).toBe(false);
  });
});

describe('usableDayOf — M5-01 (FR-4.9 gate 4, QĐ-77n)', () => {
  const day = (instant: Date) => instant.toISOString().slice(0, 10);

  it('is null while a grant task of the first link is still open: the invitation waits', () => {
    expect(usableDayOf('2026-06-01', [{ status: 'QUEUED', completedAt: null }], day)).toBeNull();
    expect(usableDayOf('2026-06-01', [{ status: 'IN_PROGRESS', completedAt: null }], day)).toBeNull();
    expect(usableDayOf('2026-06-01', [{ status: 'FAILED', completedAt: null }], day)).toBeNull();
  });

  it('is the day the grant was completed when it is after valid_from', () => {
    expect(
      usableDayOf('2026-06-01', [{ status: 'COMPLETED', completedAt: new Date('2026-06-20T03:00:00Z') }], day),
    ).toBe('2026-06-20');
  });

  it('is valid_from when no grant task was made (a recorded or baseline seat) or the grant was done before it', () => {
    expect(usableDayOf('2026-06-01', [], day)).toBe('2026-06-01');
    expect(
      usableDayOf('2026-06-01', [{ status: 'COMPLETED', completedAt: new Date('2026-05-20T03:00:00Z') }], day),
    ).toBe('2026-06-01');
  });
});

describe('revocationOf (QĐ-111p: the revocation a seat has, from the task that is open for it)', () => {
  const task = { id: 't1', status: 'QUEUED' as const, notBefore: null };

  it('names the task and its state, and is claimable at once when no reason asks for a day not before', () => {
    expect(revocationOf(task, '2026-11-15')).toEqual({ taskId: 't1', status: 'QUEUED', claimableNow: true });
  });

  it('is not claimable while the day not before is still ahead, and is on that day', () => {
    expect(revocationOf({ ...task, notBefore: '2026-11-20' }, '2026-11-19').claimableNow).toBe(false);
    expect(revocationOf({ ...task, notBefore: '2026-11-20' }, '2026-11-20').claimableNow).toBe(true);
    expect(revocationOf({ ...task, notBefore: '2026-11-20' }, '2026-11-25').claimableNow).toBe(true);
  });

  it('carries the state of a task that is being worked or has failed', () => {
    expect(revocationOf({ ...task, status: 'IN_PROGRESS' }, '2026-11-15').status).toBe('IN_PROGRESS');
    expect(revocationOf({ ...task, status: 'FAILED' }, '2026-11-15').status).toBe('FAILED');
  });
});

describe('the seats carried to the new period (QĐ-35c, US-11-03 AC-2)', () => {
  const seat = (id: string, extra: object) => ({
    assignmentId: id,
    validFrom: '2026-01-05',
    validUntil: null as string | null,
    expectedEndDate: null as string | null,
    ...extra,
  });

  it('are those held on its first day', () => {
    const carried = seatsToCarry(
      [
        seat('open', {}),
        seat('ends-before', { validUntil: '2026-12-15' }),
        seat('ends-later', { validUntil: '2027-02-01' }),
        seat('expected-before', { expectedEndDate: '2026-12-31' }),
        seat('expected-on', { expectedEndDate: '2027-01-01' }),
        seat('starts-on', { validFrom: '2027-01-01' }),
      ],
      '2027-01-01',
    );

    expect(carried.map((s) => s.assignmentId)).toEqual(['open', 'ends-later', 'expected-on', 'starts-on']);
  });
});

describe('the next period a seat granted today goes on into (FX2-R1, QĐ-35c)', () => {
  it('is an active period recorded ahead of its start', () => {
    expect(nextPeriodStart({ status: 'ACTIVE', startDate: '2027-01-01' }, '2026-11-15')).toBe('2027-01-01');
  });

  it('is none when it has begun, begins today, is a draft, has no start, or there is no next period', () => {
    expect(nextPeriodStart({ status: 'ACTIVE', startDate: '2026-11-15' }, '2026-11-15')).toBeNull();
    expect(nextPeriodStart({ status: 'ACTIVE', startDate: '2026-11-01' }, '2026-11-15')).toBeNull();
    expect(nextPeriodStart({ status: 'DRAFT', startDate: '2027-01-01' }, '2026-11-15')).toBeNull();
    expect(nextPeriodStart({ status: 'ACTIVE', startDate: null }, '2026-11-15')).toBeNull();
    expect(nextPeriodStart(undefined, '2026-11-15')).toBeNull();
  });
});

describe('the seats that go on into the new period when the renewal day ends some (R2-2, QĐ-106i(2))', () => {
  const seat = (id: string, validUntil: string | null, expectedEndDate: string | null) => ({
    id,
    validFrom: '2026-01-05',
    validUntil,
    expectedEndDate,
  });

  it('leaves on the old period a seat whose last day is the renewal day or before, and carries the others', () => {
    const seats = [
      seat('open', null, null),
      seat('ends-on-renewal-expected', null, '2026-12-31'),
      seat('ends-on-renewal-until', '2027-01-01', null),
      seat('ends-after', null, '2027-01-01'),
      seat('until-after', '2027-01-03', null),
      seat('expected-before', null, '2026-12-30'),
    ];

    expect(carriedPast(seats, '2026-12-31').map((s) => s.id)).toEqual(['open', 'ends-after', 'until-after']);
  });

  it('counts the earlier of the day before the end of the right and the expected end', () => {
    expect(carriedPast([seat('both', '2027-01-10', '2026-12-31')], '2026-12-31')).toEqual([]);
    expect(carriedPast([seat('both', '2027-01-01', '2027-02-01')], '2026-12-31')).toEqual([]);
    expect(carriedPast([seat('both', '2027-01-02', '2027-02-01')], '2026-12-31')).toHaveLength(1);
  });
});

describe('an assignment as the wire carries it', () => {
  const view = {
    id: '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11',
    failedAt: null,
    cancelledAt: null,
    createdAt: new Date('2026-11-25T01:00:00.000Z'),
    personalCommitmentMonths: 12,
    billingAnchorOn: '2026-11-01',
    roleRight: true,
    roleRightOriginId: '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11',
    roleRightLotId: '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d12',
  } as unknown as AssignmentView;

  it('omits internal term and role-right fields from the strict response', () => {
    const wire = toAssignmentWire(view);

    expect(wire).not.toHaveProperty('personalCommitmentMonths');
    expect(wire).not.toHaveProperty('billingAnchorOn');
    expect(wire).not.toHaveProperty('roleRight');
    expect(wire).not.toHaveProperty('roleRightOriginId');
    expect(wire).not.toHaveProperty('roleRightLotId');
    expect(wire.createdAt).toBe('2026-11-25T01:00:00.000Z');
    expect(view.personalCommitmentMonths).toBe(12);
    expect(Object.keys(wire).filter((key) => !(key in assignmentSchema.shape))).toEqual([]);
  });
});
it('keeps an in-place switch in the old period when it ends on its actual grant date', () => {
  const inPlace = {
    switchSourceAssignmentId: 'source',
    grantedOn: '2027-01-08',
    validFrom: '2027-01-05',
    validUntil: '2027-01-08',
    expectedEndDate: null,
  };
  expect(seatsToCarry([inPlace], '2027-01-06')).toEqual([]);
});

it('VD-36c keeps an ordinary right that ended before its grant-based carry date in the old period', () => {
  const ordinary = {
    switchSourceAssignmentId: null,
    grantedOn: '2027-01-08',
    validFrom: '2027-01-05',
    validUntil: '2027-01-07',
    expectedEndDate: null,
  };
  expect(carryStartOf(ordinary, '2027-01-06')).toBe('2027-01-08');
  expect(seatsToCarry([ordinary], '2027-01-06')).toEqual([]);
});

it('VD-36d compares the expected end with the actual carry date of an in-place switch', () => {
  const assignment = {
    switchSourceAssignmentId: 'source',
    grantedOn: '2027-01-08',
    validFrom: '2027-01-05',
    validUntil: null,
    expectedEndDate: '2027-01-07',
  };
  const endsAtCarry = { ...assignment, expectedEndDate: '2027-01-08' };
  expect(seatsToCarry([assignment, endsAtCarry], '2027-01-06')).toEqual([endsAtCarry]);
});

describe('VD-G7c policy for renewal carry dates', () => {
  it.each(carryCases.map((row, index) => [index + 1, row] as const))('checks case %s', (_index, row) => {
    const seat = {
      validFrom: row.validFrom,
      grantedOn: row.grantedOn,
      validUntil: row.validUntil,
      expectedEndDate: null,
    };
    const held = seatsToCarry([seat], carryPeriodStart);
    expect(held).toEqual(row.nextFrom === null ? [] : [seat]);
    if (row.nextFrom !== null) expect(carryStartOf(seat, carryPeriodStart)).toBe(row.nextFrom);
  });
});
