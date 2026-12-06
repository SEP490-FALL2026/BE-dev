import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { k1PaidThroughOn } from '../../../core/term-limit';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { RequestPartyIneligibleError } from '../../identity-access/public/request-party.errors';
import { RequestPartyEligibilityApi } from '../../identity-access/public/request-party-eligibility.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AccessRequestNoDepartmentError } from '../access-request/access-request.errors';
import type { PreviewBodyDto, PreviewWire } from './request-preview.dto';
import { buildChain, spendSubmissionOf } from './request-preview.policy';
import { PricingViewService, costTermOf } from '../request-view/pricing-view.service';
import { RequestFactsService } from '../access-request/request-facts.service';
import type { PricingRecord } from '../access-request/access-request.types';
import { annualVendorAmountOf } from '../access-request/pricing.policy';
import { RequestLimitsService } from '../request-limits/request-limits.service';
import type { LimitVerdict } from '../request-limits/request-limits.policy';
import { judgeGh4, type Gh4Verdict } from '../plan-switch/plan-switch.policy';
import { PlanSwitchFactsService, type OtherPlanFactsResult } from '../plan-switch/plan-switch-facts.service';
import type { AssignmentRecord } from '../../licensing/public/licensing.types';

type PreviewLimitRefusal = 'HAS_OPEN_REQUEST' | 'OPEN_LIMIT_REACHED' | 'HOLDS_OTHER_PLAN' | 'OTHER_PLAN_REQUEST_OPEN';

function mergeLimitRefusal(
  limits: Pick<LimitVerdict, 'refusal' | 'openRequestId'>,
  gh4Verdict: Gh4Verdict,
): { refusal: PreviewLimitRefusal | null; openRequestId: string | null } {
  if (limits.refusal === 'HAS_OPEN_REQUEST')
    return { refusal: 'HAS_OPEN_REQUEST', openRequestId: limits.openRequestId };
  if (!gh4Verdict.ok) {
    if (gh4Verdict.code === 'OTHER_PLAN_REQUEST_OPEN') {
      return { refusal: 'OTHER_PLAN_REQUEST_OPEN', openRequestId: gh4Verdict.requestId };
    }
    if (gh4Verdict.code === 'HOLDS_OTHER_PLAN') return { refusal: 'HOLDS_OTHER_PLAN', openRequestId: null };
  }
  return { refusal: limits.refusal, openRequestId: limits.openRequestId };
}

function paidThroughForHeld(seat: AssignmentRecord | undefined, today: BusinessDate): BusinessDate | null {
  if (!seat || !seat.billingAnchorOn || !seat.personalCommitmentMonths) return null;
  return k1PaidThroughOn(seat.billingAnchorOn, today, seat.personalCommitmentMonths);
}

function limitsWireOf(
  limits: LimitVerdict,
  limitSettings: { weeklyLimit: number },
  gh4Verdict: Gh4Verdict,
): PreviewWire['limits'] {
  const merged = mergeLimitRefusal(limits, gh4Verdict);
  return {
    openNewCount: limits.sentThisWeek,
    openNewMax: limitSettings.weeklyLimit,
    resetsOn: limits.resetsOn,
    refusal: merged.refusal,
    openRequestId: merged.openRequestId,
  };
}

const costTermInput = (
  pricing: PricingRecord,
  assessed: { term: Parameters<typeof costTermOf>[0]; target: { provisioningType: Parameters<typeof costTermOf>[3] } },
) =>
  pricing.budgetYear === null
    ? null
    : costTermOf(assessed.term, pricing.budgetYear, pricing.amountMonths, assessed.target.provisioningType);

/** The request can be sent as it is: nobody holds it already, nothing blocks the parties, and the time of use is one the plan takes (`FR-2.8`, `QĐ-111i`). */
const canSubmitOf = (
  assessed: { heldAccess: unknown; graceHold: unknown; termRefusal: string | null },
  blockedBy: unknown,
  limits: { refusal: PreviewLimitRefusal | null },
  gh4Verdict: Gh4Verdict,
): boolean =>
  // A right held from before a transfer in its grace does not stop the person asking for it again (`QĐ-110q`).
  (assessed.heldAccess === null || assessed.graceHold !== null) &&
  blockedBy === null &&
  assessed.termRefusal === null &&
  limits.refusal === null &&
  gh4Verdict.ok;

/**
 * What a person is shown before they send a request (`US-05-01`): the cost with its estimated tax, the chain of people who
 * will decide it with the time each step may take, and whether they already hold it. It is a read: it takes no lock, writes no request, no audit event and no row of any kind, and it reads
 * the facts through the same assessment that sending uses, so the answer is what sending would fix on the same day.
 */
@Injectable()
export class RequestPreviewService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly assessment: RequestFactsService,
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
    private readonly pricing: PricingViewService,
    private readonly requestParties: RequestPartyEligibilityApi,
    private readonly limits: RequestLimitsService,
    private readonly planSwitch: PlanSwitchFactsService,
  ) {}

  /** Throws RequestPartyIneligibleError (only `UNPLACED`), AccessRequestNoDepartmentError, AccessRequestPlanNotFoundError, AccessRequestApplicationRetiredError and AccessRequestSpendDateNotAllowedError. */
  async preview(actor: AuthenticatedPrincipal, body: PreviewBodyDto): Promise<PreviewWire> {
    const { assessed, vendorId, blockedBy, limits, limitSettings, gh4, otherPlanPrices } = await this.read(actor, body);
    const { unit, target, policy, pricing, routing } = assessed;
    // A plan of the catalog is always one of the first two branches; only a proposal takes the third.
    if (policy.branch === 'NEW_SOFTWARE') throw new Error('A plan of the catalog cannot be a proposal.');
    const chain = buildChain(policy, routing.decision, routing.facts);
    const peopleIds = [...new Set(chain.flatMap((step) => (step.assigneeEmployeeId ? [step.assigneeEmployeeId] : [])))];

    const [department, costCenters, people, priceView, costEstimate, otherPlansHeld] = await Promise.all([
      this.organizationReads.getDepartmentBrief(unit.departmentId),
      unit.costCenter ? this.organizationReads.costCentersByIds([unit.costCenter.id]) : Promise.resolve([]),
      this.organizationReads.getEmployees(peopleIds),
      this.pricing.view(pricing),
      this.pricing.costEstimate(pricing, vendorId),
      this.buildOtherPlansHeld(gh4, otherPlanPrices, assessed.today),
    ]);
    const costCenter = costCenters[0] ?? null;
    if (!department || (unit.costCenter && !costCenter)) throw new AccessRequestNoDepartmentError();
    const person = (id: string | null) => {
      const found = id === null ? undefined : people.find((candidate) => candidate.id === id);

      return found ? { employeeId: found.id, employeeCode: found.employeeCode, fullName: found.fullName } : null;
    };
    const gh4Verdict = judgeGh4(gh4.facts, body.switchFromAssignmentId ?? null, gh4.invalidSource);
    const limitsWire = limitsWireOf(limits, limitSettings, gh4Verdict);

    return {
      plan: {
        planId: target.planId,
        planName: target.planName,
        applicationId: target.applicationId,
        applicationName: target.applicationName,
      },
      branch: policy.branch,
      termMonths: assessed.term.months,
      termRefusal: assessed.termRefusal,
      department: { id: department.id, code: department.code, name: department.name },
      costCenter: costCenter && { id: costCenter.id, code: costCenter.code, name: costCenter.name },
      annualVendorAmount: await this.annualVendorAmountOf(pricing),
      existingAccess: assessed.heldAccess,
      otherPlansHeld,
      blockedBy,
      limits: limitsWire,
      limitExemption: assessed.graceHold ? ('TRANSFER_GRACE' as const) : null,
      canSubmit: canSubmitOf(assessed, blockedBy, limitsWire, gh4Verdict),
      budgetYear: pricing.budgetYear,
      pricing: priceView,
      priceSource: pricing.status === 'PRICED' ? (pricing.priceSource ?? null) : null,
      cost: await this.pricing.costView(pricing, costTermInput(pricing, assessed)),
      costEstimate,
      spendSubmission: spendSubmissionOf(policy, pricing.status),
      chain: chain.map(({ assigneeEmployeeId, ...step }) => ({ ...step, assignee: person(assigneeEmployeeId) })),
      totalExpectedWorkingDays: chain.reduce((sum, step) => sum + step.expectedWorkingDays, 0),
    };
  }

  /** The year of the price of the plan at the vendor, written for a reader; null when nothing is priced. */
  private async annualVendorAmountOf(pricing: PricingRecord) {
    if (pricing.status !== 'PRICED' || pricing.kind === null || pricing.unitPrice === null) return null;
    const annual = annualVendorAmountOf({
      kind: pricing.kind,
      unitPrice: pricing.unitPrice,
      monthlyPriceMinor: pricing.monthlyPriceMinor,
      billingCycle: pricing.billingCycle,
    });

    return annual && (await this.pricing.moneyView(annual));
  }

  /** What the preview is made of, read in one transaction that locks nothing: who is refused (before the department is read), the facts of sending and the vendor. */
  private async read(actor: AuthenticatedPrincipal, body: PreviewBodyDto) {
    const settings = await this.assessment.settings();
    const limitSettings = await this.limits.settings();

    return this.runner.run(async (tx) => {
      const now = new Date();
      const blockedBy = await this.requestParties.blockOf(
        { requesterEmployeeId: actor.employeeId, beneficiaryEmployeeIds: [actor.employeeId] },
        tx,
      );
      if (blockedBy?.reason === 'UNPLACED') throw new RequestPartyIneligibleError(blockedBy);
      const assessed = await this.assessment.assess(tx, {
        employeeId: actor.employeeId,
        planId: body.planId,
        termMonths: body.termMonths,
        now,
        settings,
        lockDepartment: false,
      });
      const limits = await this.limits.judgeOne(tx, {
        employeeId: actor.employeeId,
        planId: body.planId,
        now,
        settings: limitSettings,
        exemptions: assessed.graceHold ? new Map([[actor.employeeId, 'TRANSFER_GRACE' as const]]) : undefined,
      });
      const gh4 = await this.planSwitch.otherPlanFacts(tx, {
        employeeId: actor.employeeId,
        planId: body.planId,
        today: assessed.today,
        switchFromAssignmentId: body.switchFromAssignmentId ?? null,
      });
      const otherPlanPrices = await this.readOtherPlanPrices(tx, gh4);

      return {
        blockedBy,
        assessed,
        limits,
        limitSettings,
        gh4,
        otherPlanPrices,
        vendorId: await this.catalog.getPlanVendorId(body.planId, tx),
      };
    });
  }

  private async readOtherPlanPrices(
    tx: DbTx,
    gh4: OtherPlanFactsResult,
  ): Promise<Map<string, { amountMinor: bigint; currency: string } | null>> {
    const planIds = [...new Set(gh4.facts.held.map((item) => item.planId))];
    const prices = new Map<string, { amountMinor: bigint; currency: string } | null>();
    for (const planId of planIds) {
      const quote = await this.catalog.getPlanPrice(planId, tx);
      if (!quote || quote.kind !== 'RECURRING' || !quote.unitPrice) {
        prices.set(planId, null);
        continue;
      }
      const divisor = quote.billingCycle === 'ANNUAL' ? 12n : quote.billingCycle === 'QUARTERLY' ? 3n : 1n;
      prices.set(planId, {
        amountMinor: quote.unitPrice.amountMinor / divisor,
        currency: quote.unitPrice.currency,
      });
    }

    return prices;
  }

  private async buildOtherPlansHeld(
    gh4: OtherPlanFactsResult,
    prices: ReadonlyMap<string, { amountMinor: bigint; currency: string } | null>,
    today: BusinessDate,
  ): Promise<PreviewWire['otherPlansHeld']> {
    const seatById = new Map(gh4.heldSeats.map((seat) => [seat.id, seat]));

    return Promise.all(
      gh4.facts.held.map(async (item) => {
        const monthly = prices.get(item.planId) ?? null;
        return {
          assignmentId: item.assignmentId,
          planId: item.planId,
          planName: item.planName,
          provisioningType: item.provisioningType,
          monthlyPrice: monthly ? await this.pricing.moneyView(monthly) : null,
          paidThroughOn:
            item.provisioningType === 'K1' ? paidThroughForHeld(seatById.get(item.assignmentId), today) : null,
          revocationUnderWay: item.revocationUnderWay,
        };
      }),
    );
  }
}
