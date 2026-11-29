import { ENDED_STATES, type AccessRequestState } from '../access-request/access-request.types';

export const MAX_TICKET_ITEMS = 6;

const ENDED_STATE_SET: ReadonlySet<AccessRequestState> = new Set(ENDED_STATES);

/** Sort ticket-scoped items by position ascending without mutating the input array. */
export function orderByPosition<T extends { position: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.position - b.position);
}

/** Detect duplicate plans within a ticket; keeps only the earliest position per planId. */
export function findDuplicates(
  items: readonly { position: number; planId: string }[],
): { position: number; duplicateOfPosition: number }[] {
  const firstSeenByPlan = new Map<string, number>();
  const duplicates: { position: number; duplicateOfPosition: number }[] = [];

  for (const item of orderByPosition(items)) {
    const firstPosition = firstSeenByPlan.get(item.planId);
    if (firstPosition !== undefined) {
      duplicates.push({ position: item.position, duplicateOfPosition: firstPosition });
      continue;
    }
    firstSeenByPlan.set(item.planId, item.position);
  }

  return duplicates;
}

/** Determine which positions exceed the weekly open-request limit (GH-2), skipping exempt or already-refused items. */
export function openLimitRefusals(input: {
  sentThisWeek: number;
  weeklyLimit: number;
  items: readonly { position: number; refused: boolean; exempt: boolean }[];
}): number[] {
  const refusedPositions: number[] = [];
  let acceptedCount = 0;

  for (const item of orderByPosition(input.items)) {
    if (item.refused || item.exempt) continue;
    if (input.sentThisWeek + acceptedCount >= input.weeklyLimit) {
      refusedPositions.push(item.position);
      continue;
    }
    acceptedCount += 1;
  }

  return refusedPositions;
}

/** Derive ticket lifecycle status from all member request states. */
export function ticketStatusOf(states: readonly AccessRequestState[]): 'IN_PROGRESS' | 'DONE' {
  return states.every((state) => ENDED_STATE_SET.has(state)) ? 'DONE' : 'IN_PROGRESS';
}

export type TicketSelectedMember = { kind: 'SELECTED'; requestId: string; position: number };
export type TicketSelectedRecord<TRecord> = { kind: 'SELECTED'; requestId: string; position: number; record: TRecord };
export type TicketSelectionEntry<TRecord = never> =
  | ([TRecord] extends [never] ? TicketSelectedMember : TicketSelectedRecord<TRecord>)
  | { kind: 'NOT_IN_TICKET'; requestId: string };

function selectMember<TRecord>(
  item: { requestId: string; position: number },
  visibleIds: ReadonlySet<string>,
  recordById: ReadonlyMap<string, TRecord> | null,
): TicketSelectedMember | TicketSelectedRecord<TRecord> | { kind: 'NOT_IN_TICKET'; requestId: string } {
  if (!visibleIds.has(item.requestId)) return { kind: 'NOT_IN_TICKET', requestId: item.requestId };
  if (!recordById) return { kind: 'SELECTED', requestId: item.requestId, position: item.position };
  const record = recordById.get(item.requestId);

  return record
    ? { kind: 'SELECTED', requestId: item.requestId, position: item.position, record }
    : { kind: 'NOT_IN_TICKET', requestId: item.requestId };
}

/**
 * Selects ticket members in ascending `position` order, marks hidden/missing-record members as `NOT_IN_TICKET`,
 * and appends foreign `requestIds` at the end in caller body order.
 */
export function ticketSelection<TRecord extends { id: string }>(input: {
  items: readonly { requestId: string; position: number }[];
  visibleIds: ReadonlySet<string>;
  requestIds?: readonly string[];
  records: readonly TRecord[];
}): TicketSelectionEntry<TRecord>[];
export function ticketSelection(input: {
  items: readonly { requestId: string; position: number }[];
  visibleIds: ReadonlySet<string>;
  requestIds?: readonly string[];
}): TicketSelectionEntry[];
export function ticketSelection<TRecord extends { id: string }>(input: {
  items: readonly { requestId: string; position: number }[];
  visibleIds: ReadonlySet<string>;
  requestIds?: readonly string[];
  records?: readonly TRecord[];
}): Array<TicketSelectedMember | TicketSelectedRecord<TRecord> | { kind: 'NOT_IN_TICKET'; requestId: string }> {
  const selected = input.requestIds ? new Set(input.requestIds) : null;
  const members = new Set(input.items.map((item) => item.requestId));
  const recordById = input.records ? new Map(input.records.map((record) => [record.id, record])) : null;
  const entries: Array<
    TicketSelectedMember | TicketSelectedRecord<TRecord> | { kind: 'NOT_IN_TICKET'; requestId: string }
  > = [];

  for (const item of orderByPosition(input.items)) {
    if (selected && !selected.has(item.requestId)) continue;
    entries.push(selectMember(item, input.visibleIds, recordById));
  }

  for (const requestId of input.requestIds ?? []) {
    if (!members.has(requestId)) entries.push({ kind: 'NOT_IN_TICKET', requestId });
  }

  return entries;
}
