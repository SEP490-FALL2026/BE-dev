import { retryOnceOnDeadlock } from '../../../infrastructure/database/retry-once-on-deadlock';
import { Injectable, Logger } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { describeForOperator, traceForOperator } from '../../../infrastructure/observability/operator-error';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { AssignmentNotOpenError } from '../../licensing/public/licensing.errors';
import { LicensingApi } from '../../licensing/public/licensing.api';
import type { ProvisioningTaskStatus, SystemActor } from '../../licensing/public/licensing.types';
import { OrganizationApi } from '../../organization/public/organization.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { TransferClosureService } from './transfer-closure.service';
import { TransferEffectRepo } from './transfer-effect.repo';
import { transferRightDueOn } from './transfer-effect.policy';
import type { HeldTransfer, SweptRef } from './transfer-effect.types';
import { TransferRevocationRefusedError } from './transfer-revocation.errors';
import { pictureIdsOf, revocationDue, rightsToTakeBack, sweptOf } from './transfer-sweep.policy';
import { TransferTellingService } from './transfer-telling.service';

/** How many transfers are read in one statement. */
const PAGE = 200;

/** What one pass did: the transfers whose rights it started to take back, the tasks it made or added a reason to, and the transfers it could not handle (tried again next pass). */
export interface RevocationPass {
  transfers: number;
  rights: number;
  /** The transfers the pass closed: nothing was left to take back (QĐ-110r). */
  closed: number;
  failed: number;
}

/** What taking back the rights of one transfer did. */
export interface TransfersRevoked {
  created: number;
  reasonAdded: number;
  closed: boolean;
}

/**
 * The grace is over: the system takes back the rights the person held from before the transfer (`QĐ-110p`, SPEC MF3-C.1). The day after the last day
 * of the grace, for every personal right held from the day the transfer took effect or before that is still in force, it asks the one gate of
 * licensing (`openRevocation`) for a revocation with the source `TRANSFER`, the system as the actor and the transfer as the reference, so the task is
 * in the queue of the IT Admin in charge of the new department (the department of the person today). Idempotent by the gate itself: asking again
 * for the same source and reference changes nothing, and a seat that has a live task of another source is given the reason besides, never a second
 * task (`provisioning_tasks_one_live_revocation_per_assignment`). A right that was asked for again on the same subscription in the grace was ended by the
 * grant (R-49) and is no longer in force, so it is left out by what it is, not by a list.
 *
 * Each transfer has a transaction of its own that locks the employee, then the transfer, reads it again and acts; one that fails is logged and tried
 * again at the next pass without stopping the others. The picture of the rights is kept now for a transfer that took effect before the grace existed
 * (m-17), which has none, so the closing can say what became of each right.
 */
@Injectable()
export class TransferRevocationService {
  private readonly logger = new Logger(TransferRevocationService.name);

  constructor(
    private readonly runner: TransactionRunner,
    private readonly graces: TransferEffectRepo,
    private readonly organization: OrganizationApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly licensing: LicensingApi,
    private readonly telling: TransferTellingService,
    private readonly closing: TransferClosureService,
  ) {}

  async sweep(now: Date = new Date()): Promise<RevocationPass> {
    const today = await this.organizationReads.businessToday(now);
    const pass: RevocationPass = { transfers: 0, rights: 0, closed: 0, failed: 0 };
    let afterId: string | null = null;
    for (;;) {
      const page: SweptRef[] = await this.graces.pageInForce({ afterId, take: PAGE });
      for (const ref of page) {
        try {
          const done = await retryOnceOnDeadlock(() =>
            this.runner.run((tx) => this.withinTransaction(tx, ref, today, now)),
          );
          if (done !== null && done.created + done.reasonAdded > 0) {
            pass.transfers += 1;
            pass.rights += done.created + done.reasonAdded;
          }
          if (done?.closed) pass.closed += 1;
        } catch (error) {
          pass.failed += 1;
          this.logger.error(
            `Taking back the rights of transfer ${ref.id} failed: ${describeForOperator(error)}`,
            traceForOperator(error),
          );
        }
      }
      if (page.length < PAGE) break;
      afterId = page[page.length - 1].id;
    }

    return pass;
  }

  /** Reopens failed transfer revocations manually when requested by an IT Admin after the grace period has ended. */
  reopen(
    actor: AuthenticatedPrincipal,
    transferId: string,
    now: Date = new Date(),
  ): Promise<{ created: number; reasonAdded: number }> {
    return retryOnceOnDeadlock(() => this.reopenOnce(actor, transferId, now));
  }

  private async reopenOnce(actor: AuthenticatedPrincipal, transferId: string, now: Date) {
    const employeeId = await this.graces.findEmployeeId(transferId);
    if (!employeeId) throw new TransferRevocationRefusedError('NOT_FOUND');

    return this.runner.run(async (tx) => {
      const today = await this.organizationReads.businessToday(now, tx);
      await this.organization.lockEmployeeForUpdate(tx, employeeId);
      const held = await this.graces.lock(tx, transferId);
      if (!held) throw new TransferRevocationRefusedError('NOT_FOUND');
      const access = await this.resolveReopenAccess(tx, actor.employeeId, held);
      if (!access.inReadScope) throw new TransferRevocationRefusedError('NOT_FOUND');
      if (!access.isActing) throw new TransferRevocationRefusedError('NOT_IN_CHARGE');
      if (!revocationDue(sweptOf(held))) throw new TransferRevocationRefusedError('REVOCATION_NOT_DUE');

      const done = await this.takeBack(tx, held, today, now, {
        noReopenAfterFailure: false,
        actor,
        bySubstitute: access.bySubstitute,
      });
      if (done.created + done.reasonAdded === 0) throw new TransferRevocationRefusedError('NOTHING_TO_REVOKE');

      return done;
    });
  }

  /** The transfer, in a transaction of the caller that holds nothing yet: null when the transfer is not due (closed meanwhile, or the grace is not over). */
  private async withinTransaction(
    tx: DbTx,
    ref: SweptRef,
    today: BusinessDate,
    now: Date,
  ): Promise<TransfersRevoked | null> {
    await this.organization.lockEmployeeForUpdate(tx, ref.employeeId);
    const held = await this.graces.lock(tx, ref.id);
    if (!held || !revocationDue(sweptOf(held))) return null;

    const system: SystemActor = { kind: 'SYSTEM', correlationId: `transfer-effect:${held.id}` };
    const done = await this.takeBack(tx, held, today, now, { noReopenAfterFailure: true, actor: system });

    return { ...done, closed: await this.closing.closeIfDue(tx, held, now) };
  }

  /** Opens the revocation of every right of the held transfer, in the caller's transaction, which holds the employee and the transfer. */
  private async takeBack(
    tx: DbTx,
    held: HeldTransfer,
    today: BusinessDate,
    now: Date,
    options: { noReopenAfterFailure: boolean; actor: AuthenticatedPrincipal | SystemActor; bySubstitute?: boolean },
  ): Promise<Omit<TransfersRevoked, 'closed'>> {
    const seats = await this.licensing.listPersonalSeatsOf(held.employeeId, today, tx);
    const grantStatusOf = new Map<string, ProvisioningTaskStatus | null>();
    for (const seat of seats) {
      if (seat.grantedOn === null) {
        grantStatusOf.set(seat.assignmentId, await this.licensing.grantTaskStatusOfAssignment(tx, seat.assignmentId));
      }
    }
    const done = { created: 0, reasonAdded: 0 };
    const chains = await this.licensing.renewalCarryChainsOf(tx, pictureIdsOf(held) ?? [], held.employeeId);
    for (const right of rightsToTakeBack(
      seats,
      { effectiveOn: held.effectiveOn, pictureIds: [...chains.values()].flat() },
      grantStatusOf,
    )) {
      const dueOn = transferRightDueOn({
        effectiveOn: held.effectiveOn,
        today,
        grantedOn: right.grantedOn,
        useLateGrantDate: options.noReopenAfterFailure,
      });
      try {
        const opened = await this.licensing.openRevocation(tx, options.actor, {
          assignmentId: right.assignmentId,
          source: 'TRANSFER',
          decision: {
            decidedRole: 'TRANSFER_PROCESS',
            referenceKind: 'DEPARTMENT_TRANSFER',
            referenceId: held.id,
          },
          context: { departmentId: held.toDepartmentId },
          timing: { dueOn },
          noReopenAfterFailure: options.noReopenAfterFailure,
          now,
        });
        if (opened.created) done.created += 1;
        else if (opened.reasonAdded) done.reasonAdded += 1;
      } catch (error) {
        // The right ended between the reading and the asking: there is nothing left to take back.
        if (!(error instanceof AssignmentNotOpenError)) throw error;
      }
    }
    if (done.created + done.reasonAdded > 0) {
      await this.telling.revocationOpened(tx, held, done, options.actor, options.bySubstitute);
    }

    return done;
  }

  /** Resolves whether an IT Admin may see or reopen revocations for a department transfer, and whether they act as a substitute. */
  async resolveReopenAccess(
    tx: DbTx,
    actorEmployeeId: string,
    transfer: { fromDepartmentId: string; toDepartmentId: string },
  ): Promise<{ inReadScope: boolean; isActing: boolean; bySubstitute: boolean }> {
    const usableAmong = (ids: readonly string[]) => this.identity.findUsableItAdminEmployeeIds(ids, tx);
    const readScope = await this.organizationReads.getItAdminScope(actorEmployeeId, usableAmong, tx);
    const inReadScope = readScope.includes(transfer.fromDepartmentId) || readScope.includes(transfer.toDepartmentId);
    if (!inReadScope) return { inReadScope: false, isActing: false, bySubstitute: false };
    const acting = (await this.organizationReads.itAdminsActingFor([transfer.toDepartmentId], usableAmong, tx)).get(
      transfer.toDepartmentId,
    );
    const isActing = Boolean(acting?.actors.includes(actorEmployeeId));

    return { inReadScope: true, isActing, bySubstitute: isActing && acting?.substitute === actorEmployeeId };
  }
}
