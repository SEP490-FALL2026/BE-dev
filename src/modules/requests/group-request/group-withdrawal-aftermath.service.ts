import { Injectable } from '@nestjs/common';
import { businessDateAt } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { BudgetsApi } from '../../budgets/public/budgets.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { accessRequestAuditEvent } from '../access-request/access-request-audit-event.mapper';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { LineRecord } from '../access-request/group-request.types';
import { GroupSeatReleaseService } from './seat-release/group-seat-release.service';
import { RequestOutcomeService } from '../outcome/request-outcome.service';

const firstOfMonth = (day: string): string => `${day.slice(0, 7)}-01`;
import { GroupResolutionService } from './group-resolution.service';
import { withdrawalAuditOf, type Withdrawn } from './group-withdrawal.policy';
import { LineAmountRepo } from './line-amount.repo';

/**
 * What follows the withdrawal of the people of a group in the same transaction (`US-05-08`, `US-06-14` AC-14): the money they hold
 * goes back to the budget once for all of them (or adjusts confirmed lot allocations via `WITHDRAWAL` per `F13c`), each line is
 * recorded in the Audit Trail, the line of a person who was withdrawn ends for them without a grant, and the request follows its lines.
 */
@Injectable()
export class GroupWithdrawalAftermath {
  constructor(
    private readonly amounts: LineAmountRepo,
    private readonly budgets: BudgetsApi,
    private readonly audit: AuditApi,
    private readonly outcomes: RequestOutcomeService,
    private readonly resolution: GroupResolutionService,
    private readonly lots: LicenseLotApi,
    private readonly orgs: OrganizationReadApi,
    private readonly seatRelease: GroupSeatReleaseService,
  ) {}

  /** The budget release for one withdrawn line, read without locking the commitment. */
  previewAmountsOf(tx: DbTx, requestId: string, employeeId: string) {
    return this.seatRelease.previewAmountsOf(tx, requestId, employeeId);
  }

  /** Gives back what the people hold, once for all of them, says what happened to each and lets the request follow its lines. */
  async after(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    request: AccessRequestRecord,
    withdrawn: readonly { line: LineRecord; done: Withdrawn }[],
    why: { reason: string | null; release: 'PARTICIPANT_WITHDRAWN' | 'REQUEST_WITHDRAWN'; now: Date },
  ): Promise<void> {
    const { now } = why;
    const toRelease = withdrawn.filter((entry) => entry.done.kind === 'ENDED' && entry.done.released);
    const invoicedLot = toRelease.length > 0 ? await this.lockInvoicedLot(tx, request) : null;
    if (invoicedLot) {
      await this.adjustInvoicedLotWithdrawals(tx, request, invoicedLot.id, toRelease, now);
    } else {
      const amounts = await this.seatRelease.amountsOf(
        tx,
        request.id,
        toRelease.map((entry) => entry.line.employeeId),
      );
      if (amounts.length > 0) {
        await this.budgets.releaseForRequest(tx, { requestId: request.id, reason: why.release, amounts, now });
      }
      for (const entry of toRelease) await this.amounts.markReleased(tx, request.id, entry.line.employeeId, now);
    }

    for (const { line, done } of withdrawn) {
      const recorded = withdrawalAuditOf(request, line, done, {
        actorEmployeeId: actor.employeeId,
        reason: why.reason,
      });
      await this.audit.record(
        tx,
        accessRequestAuditEvent(
          actor,
          request.organizationId,
          recorded.action,
          'ACCESS_REQUEST',
          request.id,
          recorded.detail,
        ),
      );
      // The line of a person who was withdrawn ended for them without a grant; one that waits for the IT Admin has not ended yet.
      if (done.kind === 'ENDED') await this.outcomes.ended(tx, request, [line.employeeId], now);
    }
    await this.resolution.resolve(tx, actor, request.id, now);
  }

  /** F-18: lock the lot at tier 6a BEFORE checking `invoiceActualMinor` so a concurrent invoice confirmation settles first. */
  private async lockInvoicedLot(tx: DbTx, request: AccessRequestRecord) {
    if (!request.planId) return null;
    const found = await this.lots.findLotOfRequest(request.id, tx);
    if (!found) return null;
    const locked = await this.lots.lockLot(tx, found.id);

    return locked && locked.invoiceActualMinor !== null ? locked : null;
  }

  private async adjustInvoicedLotWithdrawals(
    tx: DbTx,
    request: AccessRequestRecord,
    licenseLotId: string,
    toRelease: readonly { line: LineRecord; done: Withdrawn }[],
    now: Date,
  ): Promise<void> {
    const costCenterId =
      request.costCenterId ??
      (await this.orgs.getUnitCostCenterIds([request.departmentId], tx)).get(request.departmentId) ??
      null;
    if (!costCenterId) return;
    const org = await this.orgs.getOrganization(tx);
    const withdrawalMonth = firstOfMonth(businessDateAt(now, org?.timeZone ?? 'Asia/Ho_Chi_Minh'));
    for (const entry of toRelease) {
      await this.budgets.recordLotWithdrawalAfterInvoice(tx, {
        licenseLotId,
        requestId: request.id,
        costCenterId,
        withdrawalMonth,
        reference: `withdraw:${request.id}:${entry.line.employeeId}`,
        now,
      });
      await this.amounts.markReleased(tx, request.id, entry.line.employeeId, now);
    }
  }
}
