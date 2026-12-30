import { Injectable } from '@nestjs/common';
import { compareSeatLockOrder } from '../../../core/seat-lock-order';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { BudgetsApi } from '../../budgets/public/budgets.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import type { GrantTaskRef } from '../../licensing/public/licensing-open-grants.types';
import type { SystemActor } from '../../licensing/public/licensing.types';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { LineRecord, LineState } from '../access-request/group-request.types';
import { holdsMoney } from '../group-request/group-withdrawal.policy';
import { GroupWithdrawalAftermath } from '../group-request/group-withdrawal-aftermath.service';
import { grantStageOf } from '../grant-stage/grant-stage.policy';
import { RequestLineRepo } from '../group-request/request-line.repo';
import type {
  BeneficiaryGoneInput,
  BeneficiaryGonePreview,
  BeneficiaryGonePreviewItem,
  BeneficiaryGoneResult,
} from '../public/requests.types';
import { BeneficiaryGoneClosing } from './beneficiary-gone-closing.service';
import { BeneficiaryGoneItNotice } from './beneficiary-gone-it-notice.service';
import { goneCauseOf, verdictOf, type GoneVerdict } from './beneficiary-gone-scope.policy';
import { cancelRefundOf, type CancelRefundLineAmount } from './cancel-refund.policy';

function cancelledGrantAssignmentIdOf(verdict: GoneVerdict, taskRef: GrantTaskRef | null): string | null {
  if (verdict !== 'CANCEL' || taskRef === null) return null;

  return taskRef.status === 'QUEUED' && taskRef.kind === 'GRANT' ? taskRef.assignmentId : null;
}

function toPreviewItem(
  requestId: string,
  request: AccessRequestRecord,
  line: LineRecord | null,
): BeneficiaryGonePreviewItem {
  const lineState = line?.state ?? null;
  return {
    requestId,
    line: line !== null,
    type: request.type,
    state: lineState ?? request.state,
    grantStage: grantStageOf({ type: request.type, requestState: request.state, lineState }) ?? 'NOT_APPROVED',
  };
}

/**
 * The system closes the open requests of a person who is gone (`QĐ-110d`, `QĐ-110o`, M-12), in the transaction of the caller (the sweep
 * of the day access is blocked, the sweep of the day a transfer takes effect). Nobody is the actor: it is the system, and the request ends
 * with a cause of the system and no employee who closed it. The requests to look at are the open ones of the person, which the facade
 * `RequestsApi` lists (the group that knows what open means is not reached from here).
 *
 * Each of them that is in the scope (`beneficiary-gone-scope.policy.ts`) is judged under its lock, taken as the IT Admin who
 * works its grant takes them, the task of the grant first and then the request (and the line): where no grant task has begun the request
 * ends as cancelled and what was held for it goes back to the budget (`BeneficiaryGoneClosing`); where the grant is being carried out
 * nothing is cancelled and the IT Admin in charge is told in the inbox, to check the vendor and close it by hand. For a request for a
 * group it is the line of the person that ends, and the others carry on. The person has few open requests, so one transaction closes them
 * all; run again, it finds nothing left to close and tells the IT Admin nothing twice.
 */
@Injectable()
export class BeneficiaryGoneCancellation {
  constructor(
    private readonly requests: AccessRequestRepo,
    private readonly lines: RequestLineRepo,
    private readonly groupWithdrawal: GroupWithdrawalAftermath,
    private readonly licensing: LicensingApi,
    private readonly closing: BeneficiaryGoneClosing,
    private readonly itNotice: BeneficiaryGoneItNotice,
    private readonly budgets: BudgetsApi,
  ) {}

  async run(
    tx: DbTx,
    actor: SystemActor,
    input: BeneficiaryGoneInput,
    openRequestIds: readonly string[],
  ): Promise<BeneficiaryGoneResult> {
    if (input.scope.kind === 'PAID_OLD_DEPARTMENT') {
      return this.runPaidOldDepartment(tx, actor, input, openRequestIds);
    }

    const now = input.now ?? new Date();
    const cancelled: BeneficiaryGoneResult['cancelled'] = [];
    const needsItCheck: BeneficiaryGoneResult['needsItCheck'] = [];
    const byRequest = new Map<string, bigint>();
    for (const requestId of openRequestIds) {
      const judged = await this.judge(tx, requestId, input);
      if (judged === null || judged.verdict === 'SKIP') continue;

      const item = { requestId, line: judged.line !== null };
      if (judged.verdict === 'NEEDS_IT_CHECK') {
        await this.itNotice.tell(tx, judged.request, input.employeeId, input.scope);
        needsItCheck.push(item);
        continue;
      }
      const cause = goneCauseOf(input.scope);
      const items =
        judged.line === null
          ? await this.closing.cancelRequest(tx, actor, judged.request, cause, now)
          : await this.closing.cancelLine(tx, actor, judged.request, judged.line, cause, now);
      const sum = items.reduce((acc, released) => acc + released.releasedMinor, 0n);
      if (sum > 0n) byRequest.set(requestId, (byRequest.get(requestId) ?? 0n) + sum);
      cancelled.push(item);
    }

    return { cancelled, needsItCheck, released: await this.releasedByCurrency(tx, byRequest), grantsCancelled: 0 };
  }

  /**
   * Three-phase cancellation for `PAID_OLD_DEPARTMENT` (SPEC 0.10 §14.2):
   * Phase 1 locks GRANT/EXTEND tasks in `t.id ASC`; Phase 2 locks requests in `id ASC` + group line;
   * Phase 3a cancels QUEUED tasks in `compareSeatLockOrder`; Phase 3b closes requests/lines in `request.id ASC`.
   */
  private async runPaidOldDepartment(
    tx: DbTx,
    actor: SystemActor,
    input: BeneficiaryGoneInput,
    openRequestIds: readonly string[],
  ): Promise<BeneficiaryGoneResult> {
    const now = input.now ?? new Date();
    const { ordered, lockedTasks } = await this.lockPaidOldTasks(tx, input.employeeId, openRequestIds);
    const { needsItCheck, toCancel } = await this.lockAndJudgePaidOld(tx, ordered, lockedTasks, input);
    const grantsCancelled = await this.cancelQueuedTasks(tx, actor, toCancel, input.employeeId, now);
    const { cancelled, byRequest } = await this.closePaidOldRequests(
      tx,
      actor,
      toCancel,
      goneCauseOf(input.scope),
      now,
    );

    return { cancelled, needsItCheck, released: await this.releasedByCurrency(tx, byRequest), grantsCancelled };
  }

  private async lockPaidOldTasks(tx: DbTx, employeeId: string, openRequestIds: readonly string[]) {
    const candidates: AccessRequestRecord[] = [];
    for (const requestId of openRequestIds) {
      const found = await this.requests.findById(requestId, tx);
      if (found) candidates.push(found);
    }
    const refs = candidates.map((request) => ({
      requestId: request.id,
      employeeId: request.type === 'GROUP_GRANT' ? employeeId : undefined,
    }));
    const lockedTasks = await this.licensing.lockGrantTasksOf(tx, refs);
    const ordered = [...candidates].sort((a, b) => a.id.localeCompare(b.id));

    return { ordered, lockedTasks };
  }

  private async lockAndJudgePaidOld(
    tx: DbTx,
    ordered: readonly AccessRequestRecord[],
    lockedTasks: ReadonlyMap<string, GrantTaskRef>,
    input: BeneficiaryGoneInput,
  ) {
    const needsItCheck: BeneficiaryGoneResult['needsItCheck'] = [];
    const toCancel: Array<{ request: AccessRequestRecord; line: LineRecord | null; taskRef: GrantTaskRef | null }> = [];
    for (const candidate of ordered) {
      const request = await this.requests.lockById(tx, candidate.id);
      if (!request) continue;
      const [line = null] =
        request.type === 'GROUP_GRANT' ? await this.lines.lock(tx, request.id, [input.employeeId]) : [];
      const taskRef = lockedTasks.get(request.id) ?? null;
      const verdict = verdictOf(input.scope, request, line?.state ?? null, taskRef?.status ?? null);
      if (verdict === 'SKIP') continue;
      if (verdict === 'NEEDS_IT_CHECK') {
        await this.itNotice.tell(tx, request, input.employeeId, input.scope);
        needsItCheck.push({ requestId: request.id, line: line !== null });
        continue;
      }
      toCancel.push({ request, line, taskRef });
    }

    return { needsItCheck, toCancel };
  }

  private async cancelQueuedTasks(
    tx: DbTx,
    actor: SystemActor,
    toCancel: readonly { request: AccessRequestRecord; line: LineRecord | null; taskRef: GrantTaskRef | null }[],
    employeeId: string,
    now: Date,
  ): Promise<number> {
    const queued = toCancel
      .filter(
        (item): item is { request: AccessRequestRecord; line: LineRecord | null; taskRef: GrantTaskRef } =>
          item.taskRef !== null && item.taskRef.status === 'QUEUED',
      )
      .sort((a, b) =>
        compareSeatLockOrder(
          { subscriptionId: a.taskRef.subscriptionId, assignmentId: a.taskRef.assignmentId },
          { subscriptionId: b.taskRef.subscriptionId, assignmentId: b.taskRef.assignmentId },
        ),
      );
    for (const item of queued) {
      const result = await this.licensing.cancelGrantOfRequest(tx, actor, {
        organizationId: item.request.organizationId,
        requestId: item.request.id,
        employeeId: item.line !== null ? employeeId : undefined,
        now,
        cause: 'TRANSFER_EFFECTIVE',
      });
      if (result.status !== 'CANCELLED') {
        throw new Error(`Expected CANCELLED for queued grant task of request ${item.request.id}, got ${result.status}`);
      }
    }

    return queued.length;
  }

  private async closePaidOldRequests(
    tx: DbTx,
    actor: SystemActor,
    toCancel: readonly { request: AccessRequestRecord; line: LineRecord | null }[],
    cause: ReturnType<typeof goneCauseOf>,
    now: Date,
  ) {
    const cancelled: BeneficiaryGoneResult['cancelled'] = [];
    const byRequest = new Map<string, bigint>();
    for (const item of toCancel) {
      const items =
        item.line === null
          ? await this.closing.cancelRequest(tx, actor, item.request, cause, now)
          : await this.closing.cancelLine(tx, actor, item.request, item.line, cause, now);
      const sum = items.reduce((acc, released) => acc + released.releasedMinor, 0n);
      if (sum > 0n) byRequest.set(item.request.id, (byRequest.get(item.request.id) ?? 0n) + sum);
      cancelled.push({ requestId: item.request.id, line: item.line !== null });
    }

    return { cancelled, byRequest };
  }

  /**
   * What `run` would do, read and never written (`P23`): each open request is judged by the same policy, from its state as it is read now,
   * and nothing is locked, so a request that moves meanwhile is judged again when the system really closes it. What the requests and group
   * lines that end hold of the budget is computed through `cancelRefundOf`.
   */
  async preview(
    tx: DbTx,
    input: BeneficiaryGoneInput,
    openRequestIds: readonly string[],
  ): Promise<BeneficiaryGonePreview> {
    const wouldCancel: BeneficiaryGonePreviewItem[] = [];
    const needsItCheck: BeneficiaryGonePreviewItem[] = [];
    const cancelledAssignmentIds: string[] = [];
    for (const requestId of openRequestIds) {
      const evaluated = await this.previewOne(tx, requestId, input);
      if (!evaluated) continue;
      if (evaluated.verdict === 'CANCEL') {
        wouldCancel.push(evaluated.item);
        if (evaluated.cancelledGrantAssignmentId) cancelledAssignmentIds.push(evaluated.cancelledGrantAssignmentId);
      } else {
        needsItCheck.push(evaluated.item);
      }
    }

    const facts = await this.refundFactsOf(tx, input.employeeId, wouldCancel);
    const heldToRelease = wouldCancel.flatMap((item) => cancelRefundOf(item, facts));

    return { wouldCancel, needsItCheck, heldToRelease, cancelledAssignmentIds };
  }

  private async previewOne(tx: DbTx, requestId: string, input: BeneficiaryGoneInput) {
    const request = await this.requests.findById(requestId, tx);
    if (!request) return null;
    const group = request.type === 'GROUP_GRANT';
    const [line = null] = group ? await this.lines.read(tx, requestId, [input.employeeId]) : [];
    const taskRef =
      input.scope.kind === 'PAID_OLD_DEPARTMENT'
        ? await this.licensing.grantTaskStatusOfRequest(tx, requestId, group ? input.employeeId : undefined)
        : null;
    const verdict = verdictOf(input.scope, request, line?.state ?? null, taskRef?.status ?? null);
    if (verdict === 'SKIP') return null;

    return {
      verdict,
      item: toPreviewItem(requestId, request, line),
      cancelledGrantAssignmentId: cancelledGrantAssignmentIdOf(verdict, taskRef),
    };
  }

  private async refundFactsOf(tx: DbTx, employeeId: string, wouldCancel: readonly BeneficiaryGonePreviewItem[]) {
    const wholeIds = wouldCancel.filter((item) => !item.line).map((item) => item.requestId);
    const heldByRequest = new Map<string, { currency: string; heldMinor: bigint }[]>();
    for (const row of await this.budgets.heldByRequests(wholeIds, tx)) {
      heldByRequest.set(row.requestId, [
        ...(heldByRequest.get(row.requestId) ?? []),
        { currency: row.currency, heldMinor: row.heldMinor },
      ]);
    }
    const lineAmountsByRequest = new Map<string, CancelRefundLineAmount[]>();
    const groupIds = wouldCancel
      .filter((item) => item.line && holdsMoney(item.state as LineState))
      .map((item) => item.requestId);
    const currencies = new Map(
      (await this.budgets.committedByRequests(groupIds, tx)).map(({ requestId, year, currency }) => [
        `${requestId}:${year}`,
        currency,
      ]),
    );
    for (const requestId of groupIds) {
      const amounts = await this.groupWithdrawal.previewAmountsOf(tx, requestId, employeeId);
      lineAmountsByRequest.set(
        requestId,
        amounts.flatMap(({ year, amountMinor }) => {
          const currency = currencies.get(`${requestId}:${year}`);
          return currency === undefined ? [] : [{ currency, amountMinor }];
        }),
      );
    }

    return { heldByRequest, lineAmountsByRequest };
  }

  private async releasedByCurrency(
    tx: DbTx,
    byRequest: ReadonlyMap<string, bigint>,
  ): Promise<BeneficiaryGoneResult['released']> {
    if (byRequest.size === 0) return [];
    const currencies = new Map(
      (await this.budgets.committedByRequests([...byRequest.keys()], tx)).map((item) => [
        item.requestId,
        item.currency,
      ]),
    );
    const totals = new Map<string, bigint>();
    for (const [requestId, amountMinor] of byRequest) {
      const currency = currencies.get(requestId);
      if (currency !== undefined && amountMinor > 0n) totals.set(currency, (totals.get(currency) ?? 0n) + amountMinor);
    }

    return [...totals]
      .map(([currency, amountMinor]) => ({ currency, amountMinor }))
      .sort((a, b) => a.currency.localeCompare(b.currency));
  }

  /**
   * Locks the request (after the task of its grant) and says what is to be done with it, from what is read under the lock. Null when the
   * request is gone or is not the person's. The line is the person's own, locked, for a request for a group.
   */
  private async judge(
    tx: DbTx,
    requestId: string,
    input: BeneficiaryGoneInput,
  ): Promise<{ request: AccessRequestRecord; line: LineRecord | null; verdict: GoneVerdict } | null> {
    const first = await this.requests.findById(requestId, tx);
    if (!first) return null;
    const group = first.type === 'GROUP_GRANT';
    // The task of the grant is locked before the request, as the IT Admin who works the task locks them.
    await this.licensing.lockGrantOfRequest(tx, requestId, group ? input.employeeId : undefined);
    const request = await this.requests.lockById(tx, requestId);
    if (!request) return null;
    const [line = null] = group ? await this.lines.lock(tx, requestId, [input.employeeId]) : [];

    return { request, line, verdict: verdictOf(input.scope, request, line?.state ?? null) };
  }
}
