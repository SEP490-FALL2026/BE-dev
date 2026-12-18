import { ENDED_STATES, type AccessRequestState } from '../access-request/access-request.types';
import {
  MAX_TICKET_ITEMS,
  findDuplicates,
  orderByPosition,
  ticketSelection,
  ticketStatusOf,
} from './request-ticket.policy';

describe('request-ticket.policy', () => {
  it('defines MAX_TICKET_ITEMS as 6', () => {
    expect(MAX_TICKET_ITEMS).toBe(6);
  });

  describe('ticketStatusOf (§7.4)', () => {
    it.each(ENDED_STATES)('returns DONE when all items are in ended state %s', (state) => {
      expect(ticketStatusOf([state])).toBe('DONE');
    });

    it('returns IN_PROGRESS when any item is not in ENDED_STATES', () => {
      const states: AccessRequestState[] = ['COMPLETED', 'REJECTED', 'AWAITING_SPEND_DECISION'];

      expect(ticketStatusOf(states)).toBe('IN_PROGRESS');
    });

    it('returns DONE for an empty state list', () => {
      expect(ticketStatusOf([])).toBe('DONE');
    });
  });

  // OQ-W4-5 = A
  describe('findDuplicates (§7.2 step 3)', () => {
    it('flags a later item with the same planId as DUPLICATE_IN_TICKET pointing to the earlier position', () => {
      expect(
        findDuplicates([
          { position: 1, planId: 'plan-figma-full' },
          { position: 2, planId: 'plan-figma-full' },
        ]),
      ).toEqual([{ position: 2, duplicateOfPosition: 1 }]);
    });

    it('allows different plans of the same application including annual and monthly variants (L-1)', () => {
      expect(
        findDuplicates([
          { position: 1, planId: 'plan-figma-org-annual' },
          { position: 2, planId: 'plan-figma-org-monthly' },
        ]),
      ).toEqual([]);
    });

    it('sorts duplicate findings by position even when input items are unordered', () => {
      expect(
        findDuplicates([
          { position: 3, planId: 'plan-a' },
          { position: 1, planId: 'plan-a' },
          { position: 2, planId: 'plan-a' },
        ]),
      ).toEqual([
        { position: 2, duplicateOfPosition: 1 },
        { position: 3, duplicateOfPosition: 1 },
      ]);
    });
  });

  describe('orderByPosition', () => {
    it('returns a new array ordered by position without mutating the input', () => {
      const original = [
        { position: 3, id: 'c' },
        { position: 1, id: 'a' },
        { position: 2, id: 'b' },
      ];
      const snapshot = [...original];

      const ordered = orderByPosition(original);

      expect(ordered).toEqual([
        { position: 1, id: 'a' },
        { position: 2, id: 'b' },
        { position: 3, id: 'c' },
      ]);
      expect(original).toEqual(snapshot);
      expect(ordered).not.toBe(original);
    });
  });

  describe('ticketSelection', () => {
    const items = [
      { requestId: 'r3', position: 3 },
      { requestId: 'r1', position: 1 },
      { requestId: 'r2', position: 2 },
    ];
    const records = [{ id: 'r1' }, { id: 'r2' }];

    it('orders selected members by ascending position and appends foreign requestIds at the end in body order', () => {
      const selected = ticketSelection({
        items,
        visibleIds: new Set(['r1', 'r2', 'r3']),
        requestIds: ['foreign-a', 'r3', 'foreign-b', 'r1', 'r2'],
        records,
      });

      expect(selected).toEqual([
        { kind: 'SELECTED', requestId: 'r1', position: 1, record: { id: 'r1' } },
        { kind: 'SELECTED', requestId: 'r2', position: 2, record: { id: 'r2' } },
        { kind: 'NOT_IN_TICKET', requestId: 'r3' },
        { kind: 'NOT_IN_TICKET', requestId: 'foreign-a' },
        { kind: 'NOT_IN_TICKET', requestId: 'foreign-b' },
      ]);
    });

    it('treats invisible or missing-record members as NOT_IN_TICKET at their ticket position even without requestIds', () => {
      const selected = ticketSelection({
        items,
        visibleIds: new Set(['r1', 'r3']),
        records: [{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }],
      });

      expect(selected).toEqual([
        { kind: 'SELECTED', requestId: 'r1', position: 1, record: { id: 'r1' } },
        { kind: 'NOT_IN_TICKET', requestId: 'r2' },
        { kind: 'SELECTED', requestId: 'r3', position: 3, record: { id: 'r3' } },
      ]);

      expect(
        ticketSelection({
          items,
          visibleIds: new Set(['r1', 'r2', 'r3']),
          records,
        }),
      ).toEqual([
        { kind: 'SELECTED', requestId: 'r1', position: 1, record: { id: 'r1' } },
        { kind: 'SELECTED', requestId: 'r2', position: 2, record: { id: 'r2' } },
        { kind: 'NOT_IN_TICKET', requestId: 'r3' },
      ]);
    });
  });
});
