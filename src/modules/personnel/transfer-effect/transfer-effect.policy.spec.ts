import { heldOnOrBefore, isOldRightOf, transferPhase, transferRevocationDueOn } from './transfer-effect.policy';

describe('the rights that are old rights of a transfer (held when the day comes)', () => {
  const seat = (assignmentId: string, effectiveFrom: string) => ({ assignmentId, effectiveFrom });

  it('keeps a right that began before the day or on it, drops one that begins after (granted later, in the new department)', () => {
    const seats = [
      seat('before', '2026-11-13'),
      seat('long-ago', '2026-01-05'),
      seat('same-day', '2026-11-16'),
      seat('after', '2026-11-18'),
    ];

    expect(heldOnOrBefore(seats, '2026-11-16').map((item) => item.assignmentId)).toEqual([
      'before',
      'long-ago',
      'same-day',
    ]);
  });

  it('keeps nothing of nobody', () => {
    expect(heldOnOrBefore([], '2026-11-16')).toEqual([]);
  });
});

// VD A-26: transferPhase has only 4 phases (PENDING, REVOKING, CLOSED, CANCELLED).
describe('transferPhase (VD A-26)', () => {
  it.each([
    ['waiting transfer is PENDING', { status: 'PENDING' as const, closed: false }, 'PENDING'],
    ['cancelled transfer is CANCELLED', { status: 'CANCELLED' as const, closed: false }, 'CANCELLED'],
    [
      'effective unclosed transfer is REVOKING immediately',
      { status: 'EFFECTIVE' as const, closed: false },
      'REVOKING',
    ],
    ['effective closed transfer is CLOSED', { status: 'EFFECTIVE' as const, closed: true }, 'CLOSED'],
  ] as const)('%s', (_name, transfer, expected) => {
    expect(transferPhase(transfer)).toBe(expected);
  });
});

describe('transferRevocationDueOn (VD A-28: max(effectiveOn, openedOn), calendar day)', () => {
  it.each([
    ['opened later than effectiveOn uses openedOn', '2026-12-14', '2026-12-16', '2026-12-16'],
    ['weekend effectiveOn opened same day stays on Saturday', '2026-12-19', '2026-12-19', '2026-12-19'],
    ['opened on effectiveOn uses effectiveOn', '2026-12-14', '2026-12-14', '2026-12-14'],
    ['opened earlier than effectiveOn clamps to effectiveOn', '2026-12-16', '2026-12-14', '2026-12-16'],
  ])('%s', (_name, effectiveOn, openedOn, expected) => {
    expect(transferRevocationDueOn(effectiveOn, openedOn)).toBe(expected);
  });
});

describe('whether a right held is a right of the old department', () => {
  const picture = ['seat-1', 'seat-2'];

  it('is one the picture of the day the transfer took effect names, whatever day it began', () => {
    expect(
      isOldRightOf(
        { effectiveOn: '2026-11-16', pictureIds: picture },
        { assignmentId: 'seat-2', effectiveFrom: '2026-09-01' },
      ),
    ).toBe(true);
  });

  it('is not one the picture does not name: a right granted afterwards is the new department’s, even if it began before', () => {
    expect(
      isOldRightOf(
        { effectiveOn: '2026-11-16', pictureIds: picture },
        { assignmentId: 'seat-9', effectiveFrom: '2026-09-01' },
      ),
    ).toBe(false);
  });

  it('returns false when no snapshot picture exists (m-17 fallback removed)', () => {
    const transfer = { effectiveOn: '2026-11-16', pictureIds: null };

    expect(isOldRightOf(transfer, { assignmentId: 'a', effectiveFrom: '2026-11-16' })).toBe(false);
    expect(isOldRightOf(transfer, { assignmentId: 'a', effectiveFrom: '2026-10-01' })).toBe(false);
  });
});
