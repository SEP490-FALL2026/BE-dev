import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import type { AuditValue } from '../../audit/public/audit.types';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { ActingItAdminsResult } from '../../organization/public/organization.types';
import { ghostSeatAuditEvent, type GhostSeatActor } from '../optimization-audit-event.mapper';
import { GhostSeatRepo, type GhostSeatPatch } from './ghost-seat.repo';
import { canMove, settlementOf, type SettlementInput } from './ghost-seat-state.policy';
import type { GhostSeatCloseReason, GhostSeatRecord, NewGhostSeat } from './ghost-seat.types';

const EMPTY_ACTING: ActingItAdminsResult = { inCharge: null, substitute: null, defaultAssignee: null, actors: [] };

const snapshot = (record: GhostSeatRecord): { [key: string]: AuditValue } => ({
  group: record.group,
  state: record.state,
  closeReason: record.closeReason,
  freeSeats: record.freeSeats,
  revocationTaskId: record.revocationTaskId,
});

/**
 * The acts on a recommendation, each in the transaction of the caller and each audited: make it, change the free seats of a `G1`,
 * close it, replace it by another (`QĐ-108i`), tie it to a reclaim, put it back to open when the reclaim failed, and mark that the
 * holder of a seat already decided on has left. A caller that also calls licensing locks the recommendation first (`DA6-23`).
 */
@Injectable()
export class GhostSeatService {
  constructor(
    private readonly repo: GhostSeatRepo,
    private readonly audit: AuditApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
  ) {}

  /** Resolves acting IT Admins for the given department or, when absent, the employee's work department. */
  async actingItAdminsFor(
    tx: DbTx,
    departmentId: string | null,
    employeeId?: string | null,
    today?: BusinessDate,
  ): Promise<ActingItAdminsResult> {
    let effectiveDeptId = departmentId;
    if (!effectiveDeptId && employeeId) {
      const resolvedToday = today ?? (await this.organizationReads.businessToday(new Date(), tx));
      effectiveDeptId =
        (await this.organizationReads.workDepartmentsOf([employeeId], resolvedToday, tx)).get(employeeId) ?? null;
    }
    if (!effectiveDeptId) return EMPTY_ACTING;
    const byDept = await this.organizationReads.itAdminsActingFor(
      [effectiveDeptId],
      (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
      tx,
    );

    return byDept.get(effectiveDeptId) ?? EMPTY_ACTING;
  }

  async create(tx: DbTx, input: NewGhostSeat, actor: GhostSeatActor): Promise<GhostSeatRecord> {
    const record = await this.repo.insert(tx, input);
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(actor, record.organizationId, 'GHOST_SEAT.CREATED', record.id, null, snapshot(record)),
    );

    return record;
  }

  /** The free seats of an open `G1` changed (`US-10-01` AC-7): the evidence of the day it was made stays as it was. */
  async updateFreeSeats(tx: DbTx, record: GhostSeatRecord, freeSeats: number, actor: GhostSeatActor): Promise<void> {
    const updated = await this.repo.update(tx, record.id, { freeSeats });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(
        actor,
        record.organizationId,
        'GHOST_SEAT.G1_UPDATED',
        record.id,
        snapshot(record),
        snapshot(updated),
      ),
    );
  }

  async close(
    tx: DbTx,
    record: GhostSeatRecord,
    reason: GhostSeatCloseReason,
    actor: GhostSeatActor,
    now: Date = new Date(),
  ): Promise<void> {
    if (!canMove(record.state, 'CLOSED')) return;
    const updated = await this.repo.update(tx, record.id, {
      state: 'CLOSED',
      closeReason: reason,
      closedAt: now,
      closedByAppUserId: actor.kind === 'USER' ? actor.principal.appUserId : null,
    });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(
        actor,
        record.organizationId,
        'GHOST_SEAT.CLOSED',
        record.id,
        snapshot(record),
        snapshot(updated),
      ),
    );
  }

  /**
   * Closes `record` as replaced and makes `replacement` in its place, in one transaction (`QĐ-108i`, `Q-82`): the old one names the new
   * one's id before it exists (the key is checked at commit), so gate 8 never sees two unclosed ones for a seat.
   */
  async supersede(
    tx: DbTx,
    record: GhostSeatRecord,
    replacement: NewGhostSeat,
    actor: GhostSeatActor,
    now: Date = new Date(),
  ): Promise<GhostSeatRecord> {
    const replacementId = randomUUID();
    const closed = await this.repo.update(tx, record.id, {
      state: 'CLOSED',
      closeReason: 'SUPERSEDED',
      closedAt: now,
      closedByAppUserId: null,
      supersededById: replacementId,
    });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(actor, record.organizationId, 'GHOST_SEAT.SUPERSEDED', record.id, snapshot(record), {
        ...snapshot(closed),
        supersededById: replacementId,
      }),
    );

    return this.create(tx, { ...replacement, id: replacementId }, actor);
  }

  /** Applies `settlementOf` to a recommendation about a seat: closes it, puts it back to open, or leaves it. Returns what it did. */
  async settle(
    tx: DbTx,
    record: GhostSeatRecord,
    facts: Pick<SettlementInput, 'seatStillOpen' | 'task'>,
    actor: GhostSeatActor,
    now: Date = new Date(),
  ): Promise<'KEPT' | 'CLOSED' | 'REOPENED'> {
    const settlement = settlementOf({ group: record.group, state: record.state, ...facts });
    if (settlement.kind === 'CLOSE') {
      await this.close(tx, record, settlement.reason, actor, now);

      return 'CLOSED';
    }
    if (settlement.kind === 'REOPEN') {
      await this.reopen(tx, record, actor);

      return 'REOPENED';
    }

    return 'KEPT';
  }

  /**
   * A move of a recommendation that is not a close (routing to a head, waiting for one, a pause, a resume, a return): `to` must be a move
   * the state policy allows, `action` is the audit code and `facts` what the event adds (the departments, the day). Returns the row as it is.
   */
  async transition(
    tx: DbTx,
    record: GhostSeatRecord,
    to: GhostSeatRecord['state'],
    patch: GhostSeatPatch,
    action: string,
    actor: GhostSeatActor,
    facts: { [key: string]: AuditValue } = {},
  ): Promise<GhostSeatRecord> {
    if (!canMove(record.state, to)) return record;
    const updated = await this.repo.update(tx, record.id, { ...patch, state: to });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(actor, record.organizationId, action, record.id, snapshot(record), {
        ...snapshot(updated),
        deciderDepartmentId: updated.deciderDepartmentId,
        decisionDueOn: updated.decisionDueOn,
        ...facts,
      }),
    );

    return updated;
  }

  /** An act on a recommendation that changes none of its columns (a decision to keep it): only the audit says it happened. */
  async note(
    tx: DbTx,
    record: GhostSeatRecord,
    action: string,
    actor: GhostSeatActor,
    facts: { [key: string]: AuditValue },
  ): Promise<void> {
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(actor, record.organizationId, action, record.id, snapshot(record), {
        ...snapshot(record),
        ...facts,
      }),
    );
  }

  /**
   * A reclaim the head decided (`G3`/`G4`) was closed as failed and the IT Admin opens it again: the recommendation stays `RECLAIM_DECIDED`
   * and holds the new task (`Q-95`, `DA6-25`).
   */
  async relinkTask(
    tx: DbTx,
    record: GhostSeatRecord,
    taskId: string,
    actor: GhostSeatActor,
    bySubstitute?: boolean,
  ): Promise<void> {
    const updated = await this.repo.update(tx, record.id, { revocationTaskId: taskId });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(actor, record.organizationId, 'GHOST_SEAT.REOPENED', record.id, snapshot(record), {
        ...snapshot(updated),
        ...(bySubstitute ? { bySubstitute: true } : {}),
      }),
    );
  }

  /** The head and the IT Admin were told the decision is past due: said once for a recommendation, until a return makes the day new. */
  async markOverdueNoticed(tx: DbTx, record: GhostSeatRecord, at: Date, actor: GhostSeatActor): Promise<void> {
    const updated = await this.repo.update(tx, record.id, { overdueNoticedAt: at });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(actor, record.organizationId, 'GHOST_SEAT.OVERDUE_NOTICED', record.id, snapshot(record), {
        ...snapshot(updated),
        decisionDueOn: updated.decisionDueOn,
      }),
    );
  }

  /** The reclaim of a `G2` was opened (by the IT Admin) or found under way (by a run): the recommendation holds the task. */
  async markReclaimDecided(
    tx: DbTx,
    record: GhostSeatRecord,
    taskId: string,
    actor: GhostSeatActor,
    byInCharge?: boolean,
    bySubstitute?: boolean,
  ): Promise<void> {
    const updated = await this.repo.update(tx, record.id, { state: 'RECLAIM_DECIDED', revocationTaskId: taskId });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(actor, record.organizationId, 'GHOST_SEAT.RECLAIM_OPENED', record.id, snapshot(record), {
        ...snapshot(updated),
        ...(byInCharge === undefined ? {} : { byInCharge }),
        ...(bySubstitute ? { bySubstitute: true } : {}),
      }),
    );
  }

  /** The reclaim the recommendation waited for was closed as failed: the seat stays as it was, so the `G2` is open again (`US-07-05` AC-15). */
  async reopen(tx: DbTx, record: GhostSeatRecord, actor: GhostSeatActor): Promise<void> {
    if (!canMove(record.state, 'OPEN')) return;
    const updated = await this.repo.update(tx, record.id, { state: 'OPEN', revocationTaskId: null });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(
        actor,
        record.organizationId,
        'GHOST_SEAT.REOPENED',
        record.id,
        snapshot(record),
        snapshot(updated),
      ),
    );
  }

  /** The holder of a seat a head already decided on has left: said once, on the day the run found it (`DA6-04`). */
  async markHolderLeft(tx: DbTx, record: GhostSeatRecord, day: BusinessDate, actor: GhostSeatActor): Promise<void> {
    if (record.holderLeftOn) return;
    await this.repo.update(tx, record.id, { holderLeftOn: day });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(actor, record.organizationId, 'GHOST_SEAT.HOLDER_LEFT_MARKED', record.id, snapshot(record), {
        ...snapshot(record),
        holderLeftOn: day,
      }),
    );
  }

  /**
   * A `MONITOR` still open that rose a tier: its tier, numbers and evidence are read again before it reaches a head (`US-10-03` AC-5); the
   * trigger of the table lets only this rewrite the evidence.
   */
  async reassess(
    tx: DbTx,
    record: GhostSeatRecord,
    patch: Required<
      Pick<GhostSeatPatch, 'tier' | 'evidence' | 'confidence' | 'inactiveDays' | 'lastActiveDate' | 'otherAccountDays'>
    >,
    actor: GhostSeatActor,
  ): Promise<GhostSeatRecord> {
    const updated = await this.repo.update(tx, record.id, patch);
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(
        actor,
        record.organizationId,
        'GHOST_SEAT.TIER_RAISED',
        record.id,
        { ...snapshot(record), tier: record.tier },
        {
          ...snapshot(updated),
          tier: updated.tier,
          inactiveDays: updated.usage?.inactiveDays ?? null,
        },
      ),
    );

    return updated;
  }

  /**
   * The IT Admin pushes a `MONITOR` that is still `OPEN` to the review tier before the weekly pass would (`QĐ-111ay`): only the tier changes, the
   * evidence stays as the pass wrote it (the head reads the days it really had), and the audit names the batch, whether the IT Admin left a note
   * (the note itself is kept with the batch, never in the audit) and whether they are the one in charge of the holder's department.
   */
  async raiseTierEarly(
    tx: DbTx,
    record: GhostSeatRecord,
    actor: GhostSeatActor,
    facts: {
      escalationId: string;
      departmentId: string;
      hasNote: boolean;
      byInCharge: boolean;
      bySubstitute?: boolean;
    },
  ): Promise<GhostSeatRecord> {
    const updated = await this.repo.update(tx, record.id, { tier: 'REVIEW' });
    const { bySubstitute, ...restFacts } = facts;
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(
        actor,
        record.organizationId,
        'GHOST_SEAT.ESCALATED',
        record.id,
        { ...snapshot(record), tier: record.tier },
        {
          ...snapshot(updated),
          tier: updated.tier,
          ...restFacts,
          ...(bySubstitute ? { bySubstitute: true } : {}),
        },
      ),
    );

    return updated;
  }

  /** Activity came after a reclaim was decided: the row stays, the table flags the day and the IT Admin weighs giving the seat back (`Q-92`). */
  async flagActivityAfterDecision(
    tx: DbTx,
    record: GhostSeatRecord,
    day: BusinessDate,
    actor: GhostSeatActor,
  ): Promise<void> {
    if (record.activityAfterDecisionOn) return;
    await this.repo.update(tx, record.id, { activityAfterDecisionOn: day });
    await this.audit.record(
      tx,
      ghostSeatAuditEvent(
        actor,
        record.organizationId,
        'GHOST_SEAT.ACTIVITY_AFTER_DECISION',
        record.id,
        snapshot(record),
        {
          ...snapshot(record),
          activityAfterDecisionOn: day,
        },
      ),
    );
  }
}
