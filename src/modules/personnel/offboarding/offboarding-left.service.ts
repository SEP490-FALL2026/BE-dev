import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationHistoryApi } from '../../organization/public/organization-history.api';
import { PersonnelFileHooks } from '../event-notice/personnel-file-hooks.service';
import { actorColumns, userActor, type PersonnelActor } from '../public/personnel.types';
import { TransferGuardService } from '../transfer/transfer-guard.service';
import { OffboardingAuditService } from './offboarding-audit.service';
import { OffboardingRefusedError } from './offboarding.errors';
import { OffboardingFrame } from './offboarding-frame.service';
import { accountLockRefusal, markLeftRefusal, mayTakeRightsAway, ownBlock } from './offboarding.policy';
import { OffboardingRepo } from './offboarding.repo';
import type { AccountLockInput, OffboardingRecord } from './offboarding.types';

/**
 * The person becomes `LEFT` and the lock of their company account is written (`US-03-04` AC-3, AC-9, AC-10, AC-18, `QĐ-77i`). The
 * handover under way turns into the departure when the Super Admin records it or the hourly sweep finds the last working day has passed.
 * From the next action the sign-in and the guard refuse the person because the employee has the status
 * `TERMINATED`. Nothing here takes a seat away: the rights are listed, and the IT Admin revokes them, after the lock of the account.
 */
@Injectable()
export class OffboardingLeftService {
  constructor(
    private readonly frame: OffboardingFrame,
    private readonly repo: OffboardingRepo,
    private readonly history: OrganizationHistoryApi,
    private readonly identity: IdentityAccessApi,
    private readonly audit: OffboardingAuditService,
    private readonly hooks: PersonnelFileHooks,
    private readonly guard: TransferGuardService,
  ) {}

  /**
   * Turns a handover under way into the departure: an event of the person, which only the Super Admin records and never about
   * themselves. Throws OffboardingRefusedError and PersonnelAccessRefusedError.
   */
  markLeft(actor: PersonnelActor, id: string, outer?: DbTx): Promise<OffboardingRecord> {
    return this.frame.runEvent(actor, id, { outer }, async (tx, { held, today }) => {
      const refusal = markLeftRefusal({ state: held.state, today, lastWorkingDay: held.lastWorkingDay });
      if (refusal) throw new OffboardingRefusedError(refusal.code, refusal.details);
      // The person left on their last working day, whenever the Super Admin marks it; the lock of the account is the IT Admin's step.
      const leftOn = held.lastWorkingDay;
      const account = await this.guard.standIn(tx, actor);
      const left = await this.repo.markLeft(tx, held.id, { appUserId: account.appUserId, leftOn });
      await this.leaveInTx(tx, actor, left, leftOn, 'HANDING_OVER');

      return (await this.repo.find(held.id, tx)) ?? left;
    });
  }

  /** The employee, the account and the listeners, in the transaction that wrote the case as `LEFT`. */
  async leaveInTx(
    tx: DbTx,
    actor: PersonnelActor,
    record: OffboardingRecord,
    leftOn: BusinessDate,
    from: 'HANDING_OVER' | 'RECORDING',
  ): Promise<void> {
    await this.history.markEmployeeLeft(tx, record.employeeId, leftOn);
    await this.identity.markEmployeeLeft(tx, record.employeeId, leftOn);
    const system = actor.kind === 'SYSTEM';
    const by = actorColumns(actor);
    await this.repo.insertChange(tx, {
      caseId: record.id,
      kind: system ? 'MARKED_LEFT_BY_SYSTEM' : 'MARKED_LEFT',
      detail: { leftOn, accessBlockMode: record.accessBlockMode, from, ...(system ? { by: 'SYSTEM' } : {}) },
      changedByAppUserId: by.appUserId,
      changedByTicketId: by.ticketId,
    });
    // The alert of the highest level for the IT Admin and the reminder for the Super Admin to lock the account (`AC-3`, `QĐ-77c`).
    await this.audit.changed(
      tx,
      actor,
      record,
      'OFFBOARDING_CASE.LEFT',
      { state: from === 'HANDING_OVER' ? 'HANDING_OVER' : null },
      {
        state: 'LEFT',
        leftOn,
        accessBlockMode: record.accessBlockMode,
        lastWorkingDay: record.lastWorkingDay,
        alert: 'VERY_HIGH',
      },
    );
    await this.audit.accountLockReminder(tx, record);
    await this.hooks.onLeft(tx, {
      fileKind: 'OFFBOARDING',
      fileId: record.id,
      employeeId: record.employeeId,
      dueOn: record.departureEffectiveOn,
    });
  }

  /** Writes who locked the company account, when and what was done, once (`QĐ-77i`). Throws OffboardingRefusedError. */
  recordAccountLock(actor: AuthenticatedPrincipal, id: string, input: AccountLockInput): Promise<OffboardingRecord> {
    return this.frame.runTechnical(actor, id, {}, async (tx, { held, today, bySubstitute }) => {
      const block = await this.identity.findDepartureBlock(held.employeeId, tx);
      const refusal = accountLockRefusal({
        blocked: mayTakeRightsAway(held, ownBlock(block, held.id), today),
        locked: held.accountLockAt !== null,
      });
      if (refusal) throw new OffboardingRefusedError(refusal.code, refusal.details);
      await this.writeAccountLock(tx, actor, held, input, { bySubstitute });

      return (await this.repo.find(held.id, tx)) ?? held;
    });
  }

  /** The write the lock of the account has wherever it is asked for: with the departure, with the revocations, or alone. */
  async writeAccountLock(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    record: OffboardingRecord,
    input: AccountLockInput,
    options?: { bySubstitute?: boolean | undefined; evidenceField?: string },
  ): Promise<void> {
    const evidenceDocumentIds = await this.frame.attachLockEvidence(tx, actor, record.id, {
      purpose: 'ACCOUNT_LOCK_EVIDENCE',
      field: options?.evidenceField ?? 'evidenceDocumentIds',
      ids: input.evidenceDocumentIds,
    });
    const note = input.note?.trim() || null;
    if (!(await this.repo.recordAccountLock(tx, record.id, { appUserId: actor.appUserId, note })))
      throw new OffboardingRefusedError('ALREADY_RECORDED');
    await this.repo.insertChange(tx, {
      caseId: record.id,
      kind: 'ACCOUNT_LOCK_RECORDED',
      detail: { urgent: record.accessBlockMode === 'BLOCK_NOW' },
      changedByAppUserId: actor.appUserId,
      changedByTicketId: null,
    });
    await this.audit.changed(tx, userActor(actor), record, 'OFFBOARDING_CASE.ACCOUNT_LOCK_RECORDED', null, {
      employeeId: record.employeeId,
      urgent: record.accessBlockMode === 'BLOCK_NOW',
      evidenceDocumentIds,
      ...(options?.bySubstitute ? { bySubstitute: true } : {}),
    });
  }
}
