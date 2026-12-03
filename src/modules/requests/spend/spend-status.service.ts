import { Injectable } from '@nestjs/common';
import { hasSpendStep } from '../access-request/access-request.policy';
import type { AccessRequestRecord, SpendStage } from '../access-request/access-request.types';
import type { BlockReason } from './budget-check.policy';
import { BudgetCheckRepo, type CheckRecord } from './budget-check.repo';
import { SpendDecisionRepo } from './spend-decision.repo';
import { SpendStepRepo } from './spend-step.repo';

/** The reasons a check of a request made before the three outcomes gave, read as the reasons they are now. */
const LEGACY_REASONS = (check: Pick<CheckRecord, 'staleCostEvidence'>): BlockReason[] =>
  check.staleCostEvidence ? ['PRICE_EXPIRED'] : ['NO_APPROVED_BUDGET'];

export interface SpendStatusView {
  stage: SpendStage;
  /** Why the request is blocked, every reason that applies; empty unless the stage is `BLOCKED`. */
  blockedReasons: (BlockReason | 'PRICE_MISSING')[];
  /**
   * How much the request is over what it may use, in the reporting currency: over the base when it waits for the head to confirm the
   * reserve (`RESERVE_CONFIRMATION`), over the reserve when it is blocked for being over it. Null otherwise. Never what is left.
   */
  overBy: { minor: bigint; currency: string } | null;
  /** What the spending approver wrote when they refused it. */
  refusalReason: string | null;
  /** What the first check took from the reserve, with the cap it was judged against (budget-lite H2); null when it took nothing. */
  reserveDraw: { minor: bigint; currency: string } | null;
  reserveDrawCap: { minor: bigint; currency: string } | null;
}

export type QueuedCheck = Pick<
  CheckRecord,
  'outcome' | 'route' | 'blockReasons' | 'staleCostEvidence' | 'overBaseByMinor' | 'overByMinor' | 'currency' | 'ranAt'
>;

const status = (stage: SpendStage, rest: Partial<SpendStatusView> = {}): SpendStatusView => ({
  stage,
  blockedReasons: [],
  overBy: null,
  refusalReason: null,
  reserveDraw: null,
  reserveDrawCap: null,
  ...rest,
});

const minorAmount = (minor: bigint | null, currency: string): { minor: bigint; currency: string } | null =>
  minor === null ? null : { minor, currency };

/** Single predicate for whether a Spending Approver return occurred strictly after the latest budget check (`QĐ-117k`(2)). */
export function isSpendReturnedAfterCheck(ranAt: Date, returnedAt: Date | null): boolean {
  return returnedAt !== null && returnedAt.getTime() > ranAt.getTime();
}

/**
 * Where a request in the queue of the head stands, from its newest check: blocked (and why), waiting for the head to confirm the reserve,
 * or not yet sent on. A request returned by a spending approver after its newest check shows `NOT_SUBMITTED` (`QĐ-117k`(2)).
 * A check made before the three outcomes that blocked the request is read with the reasons it gave then.
 */
export function queuedStatus(check: QueuedCheck | null, returnedAfterCheck: boolean): SpendStatusView {
  if (!check) return status('NOT_SUBMITTED');
  if (check.outcome === 'USES_RESERVE' && !returnedAfterCheck) {
    return status('RESERVE_CONFIRMATION', { overBy: minorAmount(check.overBaseByMinor, check.currency) });
  }
  const blocked = check.outcome === 'BLOCKED' || (check.outcome === null && check.route === 'BLOCKED');
  if (blocked) {
    return status('BLOCKED', {
      blockedReasons: check.outcome === null ? LEGACY_REASONS(check) : check.blockReasons,
      overBy: minorAmount(check.overByMinor, check.currency),
    });
  }

  return status('NOT_SUBMITTED');
}

/** Resolves `queuedStatus` from the latest check and the latest `SPEND_APPROVAL` return timestamp (`QĐ-117k`(2)). */
export function queuedStatusFor(check: QueuedCheck | null, latestSpendReturnAt: Date | null): SpendStatusView {
  const returnedAfterCheck = check !== null && isSpendReturnedAfterCheck(check.ranAt, latestSpendReturnAt);
  return queuedStatus(check, returnedAfterCheck);
}

/** Who a view of a request is made for. */
export interface SpendStatusReader {
  employeeId: string;
  roles: readonly string[];
  /** The reader heads the department the request was sent from. */
  headsRequestDepartment?: boolean;
}

const BUDGET_ROLES: readonly string[] = ['SPENDING_APPROVER', 'FINANCE'];

/**
 * Who reads what a request takes from the reserve and its cap on the request itself (budget-lite SPEC §3.2): the one who asked, the head of
 * its department, the spending approver and Finance. Not an IT Admin, who never reads a figure of a budget (`QĐ-82m` `INF-06`), nor a
 * person the request is for, whatever other department they head.
 */
const readsReserveFigures = (reader: SpendStatusReader, request: Pick<AccessRequestRecord, 'requesterEmployeeId'>) =>
  reader.employeeId === request.requesterEmployeeId ||
  reader.headsRequestDepartment === true ||
  reader.roles.some((role) => BUDGET_ROLES.includes(role));

@Injectable()
export class SpendStatusService {
  constructor(
    private readonly checks: BudgetCheckRepo,
    private readonly steps: SpendStepRepo,
    private readonly decisions: SpendDecisionRepo,
  ) {}

  private async returnedToRequester(request: AccessRequestRecord): Promise<SpendStatusView> {
    if (request.oneStepBlockedReason)
      return status('RETURNED_TO_REQUESTER', { blockedReasons: [request.oneStepBlockedReason] });
    const check = await this.checks.latest(request.id);
    return status('RETURNED_TO_REQUESTER', {
      blockedReasons: check?.blockReasons ?? [],
      overBy: check?.overByMinor == null ? null : { minor: check.overByMinor, currency: check.currency },
    });
  }

  /** `reader` is who the view is made for; without one (a view after an action, or only the stage) no figure of the reserve is read. */
  async of(request: AccessRequestRecord, reader?: SpendStatusReader): Promise<SpendStatusView | null> {
    const view = await this.stageOf(request);
    if (!view || !reader || !readsReserveFigures(reader, request)) return view;
    const draw = (await this.checks.latestSubmissionDraws([request.id])).get(request.id);
    if (!draw) return view;

    return {
      ...view,
      reserveDraw: { minor: draw.drawMinor, currency: draw.currency },
      reserveDrawCap: { minor: draw.capMinor, currency: draw.currency },
    };
  }

  private async stageOf(request: AccessRequestRecord): Promise<SpendStatusView | null> {
    if (!hasSpendStep(request.policy)) return null;

    switch (request.state) {
      case 'AWAITING_REQUESTER_REVISION':
        return this.returnedToRequester(request);
      case 'AWAITING_SPEND_SUBMISSION': {
        const check = await this.checks.latest(request.id);
        const returnedAt =
          check?.outcome === 'USES_RESERVE' ? await this.decisions.latestSpendReturnAt(request.id) : null;
        return queuedStatusFor(check, returnedAt);
      }
      case 'AWAITING_SPEND_DECISION':
        return status('WAITING_SPEND_DECISION');
      case 'WAITING_CONTROLLED':
        return (await this.steps.findOpen(request.id, 'SPEND_APPROVAL')) ? status('WAITING_SPEND_DECISION') : null;
      case 'REJECTED': {
        // A refusal of the need is the head's, and is read from the need step; this is the one of the spending approver.
        const decided = await this.decisions.latest(request.id);

        return decided?.decision === 'REJECTED' ? status('REFUSED', { refusalReason: decided.reason }) : null;
      }
      default:
        return null;
    }
  }
}
