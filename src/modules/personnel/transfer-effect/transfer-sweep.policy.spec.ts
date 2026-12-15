import {
  closureDue,
  grantingRightsOf,
  regrantsPendingOf,
  revocationDue,
  rightOutcome,
  rightsToTakeBack,
  type SweptTransfer,
} from './transfer-sweep.policy';

const effective: SweptTransfer = {
  status: 'EFFECTIVE',
  closed: false,
  hasSnapshot: true,
};

describe('revocationDue (effective, unclosed, with snapshot)', () => {
  it('is due when effective, unclosed, and snapshot exists', () => {
    expect(revocationDue(effective)).toBe(true);
  });

  it.each([
    ['closed', { closed: true }],
    ['cancelled', { status: 'CANCELLED' as const }],
    ['waiting', { status: 'PENDING' as const }],
    ['without snapshot', { hasSnapshot: false }],
  ])('is not due on a transfer that is %s', (_name, change) => {
    expect(revocationDue({ ...effective, ...change })).toBe(false);
  });
});

describe('rightsToTakeBack (personal rights in snapshot, still in force, revocable)', () => {
  const seat = (
    assignmentId: string,
    effectiveFrom: string,
    extra: {
      validUntil?: string | null;
      grantedOn?: string | null;
      provisioningType?: string;
      subscriptionId?: string | null;
    } = {},
  ) => ({
    assignmentId,
    subscriptionId: extra.subscriptionId ?? null,
    effectiveFrom,
    grantedOn: extra.grantedOn ?? null,
    validUntil: extra.validUntil ?? null,
    provisioningType: extra.provisioningType ?? 'K2',
  });
  const picture = (pictureIds: string[] | null) => ({ effectiveOn: '2026-11-16', pictureIds });
  const ids = (seats: { assignmentId: string }[]) => seats.map((s) => s.assignmentId);

  it('keeps only the rights named by the snapshot picture', () => {
    const seats = [
      seat('old', '2026-09-01'),
      seat('granted-after', '2026-11-16'),
      seat('earlier-not-named', '2026-09-02'),
    ];

    expect(ids(rightsToTakeBack(seats, picture(['old'])))).toEqual(['old']);
  });

  it('returns empty when no snapshot exists', () => {
    expect(rightsToTakeBack([seat('old', '2026-09-01')], picture(null))).toEqual([]);
  });

  it('leaves out a right that already has an end', () => {
    const seats = [seat('open', '2026-09-01'), seat('ending', '2026-09-01', { validUntil: '2026-12-31' })];

    expect(ids(rightsToTakeBack(seats, picture(['open', 'ending'])))).toEqual(['open']);
  });

  it.each(['K1', 'K2', 'K4', 'K5'])('keeps a %s right: it has a revocation', (type) => {
    expect(rightsToTakeBack([seat('a', '2026-09-01', { provisioningType: type })], picture(['a']))).toHaveLength(1);
  });

  it('leaves out a K3 right: no task can be made for it', () => {
    expect(rightsToTakeBack([seat('a', '2026-09-01', { provisioningType: 'K3' })], picture(['a']))).toEqual([]);
  });

  it('is empty for a person who holds nothing', () => {
    expect(rightsToTakeBack([], picture([]))).toEqual([]);
  });

  it('sorts the kept rights by (subscriptionId ?? "", assignmentId)', () => {
    const seats = [
      seat('b-2', '2026-09-01', { subscriptionId: 'sub-b' }),
      seat('null-2', '2026-09-01', { subscriptionId: null }),
      seat('a-1', '2026-09-01', { subscriptionId: 'sub-a' }),
      seat('null-1', '2026-09-01', { subscriptionId: null }),
      seat('b-1', '2026-09-01', { subscriptionId: 'sub-b' }),
    ];

    expect(ids(rightsToTakeBack(seats, picture(['b-2', 'null-2', 'a-1', 'null-1', 'b-1'])))).toEqual([
      'null-1',
      'null-2',
      'a-1',
      'b-1',
      'b-2',
    ]);
  });

  it('excludes seats whose GRANT task is still open or skewed-COMPLETED with grantedOn null, while keeping baseline and completed grants (§14.1)', () => {
    const seats = [
      seat('baseline', '2026-09-01', { grantedOn: null }),
      seat('queued', '2026-11-16', { grantedOn: null }),
      seat('retry', '2026-11-16', { grantedOn: null }),
      seat('in-progress', '2026-11-16', { grantedOn: null }),
      seat('failed', '2026-11-16', { grantedOn: null }),
      seat('skewed-completed', '2026-11-16', { grantedOn: null }),
      seat('granted', '2026-11-16', { grantedOn: '2026-11-18' }),
    ];
    const grantStatusOf = new Map([
      ['baseline', null],
      ['queued', 'QUEUED' as const],
      ['retry', 'RETRY_SCHEDULED' as const],
      ['in-progress', 'IN_PROGRESS' as const],
      ['failed', 'FAILED' as const],
      ['skewed-completed', 'COMPLETED' as const],
    ]);
    const pic = picture(seats.map((s) => s.assignmentId));

    expect(ids(rightsToTakeBack(seats, pic, grantStatusOf))).toEqual(['baseline', 'granted']);
    expect(ids(grantingRightsOf(seats, pic, grantStatusOf))).toEqual([
      'queued',
      'retry',
      'in-progress',
      'failed',
      'skewed-completed',
    ]);
  });
});

describe('closureDue (closes once effective with snapshot and no open old right, granting right, or pending regrant)', () => {
  it.each([
    ['no open right on effective day', 0, true],
    ['later day with no right left', 0, true],
    ['one right still held', 1, false],
    ['three rights still held', 3, false],
  ])('%s (%s open) ⟹ %s', (_name, open, expected) => {
    expect(closureDue(effective, { openRights: open, grantingRights: 0, pendingRegrants: 0 })).toBe(expected);
  });

  it.each([
    ['one right is still being granted', 1, false],
    ['no right is being granted', 0, true],
  ])('%s (%s granting) ⟹ %s', (_name, grantingRights, expected) => {
    expect(closureDue(effective, { openRights: 0, grantingRights, pendingRegrants: 0 })).toBe(expected);
  });

  it.each([
    ['one grant of a right asked for again is still waiting', 1, false],
    ['two grants wait', 2, false],
    ['no grant waits', 0, true],
  ])('%s (%s waiting) ⟹ %s', (_name, pendingRegrants, expected) => {
    expect(closureDue(effective, { openRights: 0, grantingRights: 0, pendingRegrants })).toBe(expected);
  });

  it.each([
    ['closed already', { closed: true }],
    ['cancelled', { status: 'CANCELLED' as const }],
    ['waiting', { status: 'PENDING' as const }],
    ['without snapshot', { hasSnapshot: false }],
  ])('never closes a transfer that is %s', (_name, change) => {
    expect(closureDue({ ...effective, ...change }, { openRights: 0, grantingRights: 0, pendingRegrants: 0 })).toBe(
      false,
    );
  });
});

describe('regrantsPendingOf (kept until T-A4)', () => {
  const waiting = [
    { replacedAssignmentId: 'a-canva', replacedEffectiveFrom: '2026-01-10' },
    { replacedAssignmentId: 'a-other', replacedEffectiveFrom: '2026-02-01' },
  ];

  it('counts the grants whose replaced right is named by the picture of the transfer', () => {
    const count = regrantsPendingOf(waiting, { effectiveOn: '2026-11-16', pictureIds: ['a-canva', 'a-figma'] });

    expect(count).toBe(1);
  });

  it('returns 0 when no snapshot picture exists', () => {
    expect(regrantsPendingOf(waiting, { effectiveOn: '2026-11-16', pictureIds: null })).toBe(0);
  });

  it('counts none when nothing waits', () => {
    expect(regrantsPendingOf([], { effectiveOn: '2026-11-16', pictureIds: ['a-canva'] })).toBe(0);
  });
});

describe('rightOutcome', () => {
  it.each([
    ['asked for again', { held: false, revoked: false, regranted: true }, 'REGRANTED'],
    ['taken over', { held: true, revoked: false, regranted: false }, 'TAKEN_OVER'],
    ['revoked by transfer', { held: false, revoked: true, regranted: false }, 'REVOKED'],
    ['ended some other way', { held: false, revoked: false, regranted: false }, 'ENDED'],
    ['regranted wins over revoked', { held: false, revoked: true, regranted: true }, 'REGRANTED'],
  ])('%s ⟹ %s', (_name, facts, expected) => {
    expect(rightOutcome(facts)).toBe(expected);
  });
});
