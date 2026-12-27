import type { RenewalChainRow } from '../../seat-history/assignment-chain.repo';
import { endingPlanOf } from './revocation-ending.policy';

const today = '2026-12-05';

function right(
  assignmentId: string,
  validFrom: string,
  validUntil: string | null,
  source: RenewalChainRow['source'] = 'RENEWAL_CARRY',
): RenewalChainRow {
  return { assignmentId, employeeId: 'lan', planId: 'figma', subscriptionId: 'k2', source, validFrom, validUntil };
}

describe('ending a carried revocation', () => {
  const carried = right('S', '2027-01-01', null);
  const held = right('A', '2026-12-01', '2027-01-01', 'REQUEST');
  it('cancels the future carry and ends the still-current original right on the chosen day', () => {
    expect(endingPlanOf([carried, held], today)).toEqual({
      kind: 'CARRIED',
      endedOn: today,
      held: 'A',
      cancel: ['S'],
    });
  });

  it('cancels two contiguous future carries newest first', () => {
    expect(endingPlanOf([right('S', '2027-02-01', null), right('B', '2027-01-01', '2027-02-01'), held], today)).toEqual(
      { kind: 'CARRIED', endedOn: today, held: 'A', cancel: ['S', 'B'] },
    );
  });

  it('cancels only the future rights when no predecessor is in force', () => {
    expect(endingPlanOf([carried], today)).toEqual({
      kind: 'CARRIED',
      endedOn: today,
      held: null,
      cancel: ['S'],
    });
  });

  it('keeps a one-day interval when the original right started today', () => {
    expect(endingPlanOf([carried, { ...held, validFrom: today }], today)).toEqual({
      kind: 'CARRIED',
      endedOn: '2026-12-06',
      held: 'A',
      cancel: ['S'],
    });
  });

  it.each([
    ['already in force', { ...carried, validFrom: today }],
    ['not a carry', { ...carried, source: 'REQUEST' as const }],
    ['already ended', { ...carried, validUntil: '2027-02-01' }],
  ])('uses the usual completion for a right %s', (_label, first) => {
    expect(endingPlanOf([first], today)).toEqual({ kind: 'PLAIN' });
  });
});
