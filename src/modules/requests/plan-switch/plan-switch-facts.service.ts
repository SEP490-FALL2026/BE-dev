import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import type { AssignmentRecord } from '../../licensing/public/licensing.types';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  AccessRequestHoldsOtherPlanError,
  AccessRequestOtherPlanRequestOpenError,
  AccessRequestSwitchSourceBusyError,
  AccessRequestSwitchSourceInvalidError,
} from '../access-request/access-request.errors';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import { RenewalRequestRepo } from '../renewal-apply/renewal-request.repo';
import { RequestLimitsRepo } from '../request-limits/request-limits.repo';
import {
  isSwitchableProvisioningType,
  judgeGh4,
  type Gh4Verdict,
  type HeldOtherPlan,
  type OtherPlanFacts,
  type SwitchSourceInvalid,
} from './plan-switch.policy';

export function throwGh4Refusal(verdict: Gh4Verdict): void {
  if (verdict.ok) return;
  if (verdict.code === 'HOLDS_OTHER_PLAN') {
    throw new AccessRequestHoldsOtherPlanError(
      verdict.held.map(({ assignmentId, planId, planName }) => ({ assignmentId, planId, planName })),
    );
  }
  if (verdict.code === 'OTHER_PLAN_REQUEST_OPEN') {
    throw new AccessRequestOtherPlanRequestOpenError(verdict.requestId, verdict.planId);
  }
  if (verdict.code === 'SWITCH_SOURCE_INVALID') {
    throw new AccessRequestSwitchSourceInvalidError(verdict.reason);
  }
  throw new AccessRequestSwitchSourceBusyError(verdict.reason, verdict.requestId);
}

export interface OtherPlanFactsInput {
  employeeId: string;
  planId: string;
  today: BusinessDate;
  switchFromAssignmentId: string | null;
  excludeRequestId?: string;
}

export interface OtherPlanFactsResult {
  facts: OtherPlanFacts;
  invalidSource: SwitchSourceInvalid | null;
  heldSeats: AssignmentRecord[];
}

interface SwitchablePlan {
  id: string;
  name: string;
  provisioningType: 'K1' | 'K2';
}

function isAssignmentHeldOnDay(assignment: AssignmentRecord, employeeId: string, today: BusinessDate): boolean {
  if (assignment.employeeId !== employeeId) return false;
  if (assignment.kind !== 'PERSONAL' || assignment.isMachineAccount) return false;
  if (assignment.failedAt !== null || assignment.cancelledAt !== null) return false;
  return assignment.validUntil === null || assignment.validUntil > today;
}

/**
 * Gathers GH-4 facts (other K1/K2 plans of the same application held or requested, excluding machine accounts and role
 * rights) and classifies invalid switch sources (SPEC §3.1, §3.6).
 */
@Injectable()
export class PlanSwitchFactsService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly catalog: CatalogApi,
    private readonly licensing: LicensingApi,
    private readonly identity: IdentityAccessApi,
    private readonly limitsRepo: RequestLimitsRepo,
    private readonly renewalsRepo: RenewalRequestRepo,
  ) {}

  async otherPlanFacts(tx: DbTx, input: OtherPlanFactsInput): Promise<OtherPlanFactsResult> {
    const [target] = await this.catalog.findPlanSeatTargets([input.planId], tx);
    if (!target) {
      return {
        facts: { targetType: '', held: [], openOtherPlanRequest: null },
        invalidSource: input.switchFromAssignmentId ? 'NOT_HELD' : null,
        heldSeats: [],
      };
    }

    if (!isSwitchableProvisioningType(target.provisioningType)) {
      return {
        facts: { targetType: target.provisioningType, held: [], openOtherPlanRequest: null },
        invalidSource: input.switchFromAssignmentId ? 'TYPE_NOT_SWITCHABLE' : null,
        heldSeats: [],
      };
    }

    const otherPlans = await this.otherSwitchablePlansOf(tx, target.applicationId, input.planId);
    const otherPlanById = new Map(otherPlans.map((plan) => [plan.id, plan]));
    const openOtherPlanRequest = await this.findOpenOtherPlanRequest(tx, input, otherPlanById);
    const isRoleHolder = await this.isRoleHolder(tx, input.employeeId);
    const { eligibleSeats, roleRightIds } = await this.readEligibleSeats(
      tx,
      input.employeeId,
      otherPlans.map((plan) => plan.id),
      isRoleHolder,
    );
    const held = await this.buildHeldOtherPlans(tx, eligibleSeats, otherPlanById, input.excludeRequestId);
    const invalidSource = await this.classifyInvalidSwitchSource(tx, {
      ...input,
      targetApplicationId: target.applicationId,
      eligibleIds: new Set(eligibleSeats.map((seat) => seat.id)),
      roleRightIds,
      isRoleHolder,
    });

    return {
      facts: { targetType: target.provisioningType, held, openOtherPlanRequest },
      invalidSource,
      heldSeats: eligibleSeats,
    };
  }

  /** Evaluates GH-4 for a single submission or ticket item and throws the matching refusal error if blocked. */
  async assertGh4(tx: DbTx, input: OtherPlanFactsInput): Promise<void> {
    const gh4 = await this.otherPlanFacts(tx, input);
    throwGh4Refusal(judgeGh4(gh4.facts, input.switchFromAssignmentId, gh4.invalidSource));
  }

  /** Re-checks GH-4 on resubmission of a GRANT request using its stored `switchFromAssignmentId`. */
  async assertResubmissionGh4(tx: DbTx, request: AccessRequestRecord, now: Date): Promise<void> {
    if (request.type !== 'GRANT' || request.planId == null) return;
    const beneficiaryId = request.beneficiaryEmployeeIds?.[0] ?? request.requesterEmployeeId;
    const today = await this.organizationReads.businessToday(now, tx);
    await this.assertGh4(tx, {
      employeeId: beneficiaryId,
      planId: request.planId,
      today,
      switchFromAssignmentId: request.switchFromAssignmentId ?? null,
      excludeRequestId: request.id,
    });
  }

  private async otherSwitchablePlansOf(tx: DbTx, applicationId: string, planId: string): Promise<SwitchablePlan[]> {
    const appPlans = await this.catalog.getPlansOfApplication(applicationId, tx);
    return appPlans.filter(
      (plan): plan is SwitchablePlan => plan.id !== planId && isSwitchableProvisioningType(plan.provisioningType),
    );
  }

  private async findOpenOtherPlanRequest(
    tx: DbTx,
    input: OtherPlanFactsInput,
    otherPlanById: ReadonlyMap<string, SwitchablePlan>,
  ): Promise<{ requestId: string; planId: string } | null> {
    const openRequests = (await this.limitsRepo.openNewRequestsOf(tx, [input.employeeId], { includeExempt: true })).get(
      input.employeeId,
    );
    const found = openRequests?.find(
      (req) => req.planId !== null && otherPlanById.has(req.planId) && req.requestId !== input.excludeRequestId,
    );
    return found && found.planId ? { requestId: found.requestId, planId: found.planId } : null;
  }

  private async isRoleHolder(tx: DbTx, employeeId: string): Promise<boolean> {
    const spendingApproverId = await this.identity.getSpendingApproverEmployeeId(tx);
    if (employeeId === spendingApproverId) return true;
    const superAdminId = await this.identity.findUsableSuperAdminEmployeeId(tx);
    return employeeId === superAdminId;
  }

  private async readEligibleSeats(
    tx: DbTx,
    employeeId: string,
    otherPlanIds: readonly string[],
    isRoleHolder: boolean,
  ): Promise<{ eligibleSeats: AssignmentRecord[]; roleRightIds: Set<string> }> {
    const rawHeld =
      otherPlanIds.length > 0
        ? (await this.licensing.getSeatsHeldInPlans(employeeId, otherPlanIds, { skip: 0, take: 100 }, tx)).items
        : [];
    const nonMachineHeld = rawHeld.filter((seat) => !seat.isMachineAccount);
    const roleRightIds = new Set<string>();
    if (isRoleHolder && nonMachineHeld.length > 0) {
      const chains = await this.licensing.listRightChainsOf(
        tx,
        nonMachineHeld.map((seat) => seat.id),
      );
      for (const chain of chains) {
        if (chain.grantRequestId === null) roleRightIds.add(chain.assignmentId);
      }
    }

    return {
      eligibleSeats: nonMachineHeld.filter((seat) => !roleRightIds.has(seat.id)),
      roleRightIds,
    };
  }

  private async buildHeldOtherPlans(
    tx: DbTx,
    eligibleSeats: readonly AssignmentRecord[],
    otherPlanById: ReadonlyMap<string, SwitchablePlan>,
    excludeRequestId?: string,
  ): Promise<HeldOtherPlan[]> {
    const eligibleIds = eligibleSeats.map((seat) => seat.id);
    if (eligibleIds.length === 0) return [];
    const liveRevocations = await this.licensing.listLiveRevocationAssignmentIds(tx, eligibleIds);
    const pendingRenewals = await this.renewalsRepo.pendingOf(eligibleIds, tx);
    const openSwitches = await this.limitsRepo.openSwitchRequestsOf(tx, eligibleIds, excludeRequestId);

    return eligibleSeats.flatMap((seat) => {
      const plan = otherPlanById.get(seat.planId);
      if (!plan) return [];
      const pendingRenewal = pendingRenewals.get(seat.id);

      return [
        {
          assignmentId: seat.id,
          planId: seat.planId,
          planName: plan.name,
          provisioningType: plan.provisioningType,
          revocationUnderWay: liveRevocations.has(seat.id),
          renewalOpenRequestId: pendingRenewal ? pendingRenewal.requestId : null,
          beingSwitchedByRequestId: openSwitches.get(seat.id) ?? null,
        },
      ];
    });
  }

  private async classifyInvalidSwitchSource(
    tx: DbTx,
    input: OtherPlanFactsInput & {
      targetApplicationId: string;
      eligibleIds: ReadonlySet<string>;
      roleRightIds: ReadonlySet<string>;
      isRoleHolder: boolean;
    },
  ): Promise<SwitchSourceInvalid | null> {
    const sourceId = input.switchFromAssignmentId;
    if (sourceId === null) return null;
    if (input.eligibleIds.has(sourceId)) {
      return (await this.licensing.hasPendingGrantTask(tx, sourceId)) ? 'NOT_GRANTED' : null;
    }
    if (input.roleRightIds.has(sourceId)) return 'ROLE_RIGHT';

    const [assignment] = await this.licensing.findAssignmentsByIds([sourceId], tx);
    if (!assignment || !isAssignmentHeldOnDay(assignment, input.employeeId, input.today)) return 'NOT_HELD';

    return this.classifyHeldNonEligibleSource(tx, assignment, input);
  }

  private async classifyHeldNonEligibleSource(
    tx: DbTx,
    assignment: AssignmentRecord,
    input: { planId: string; targetApplicationId: string; isRoleHolder: boolean },
  ): Promise<SwitchSourceInvalid> {
    const [sourcePlan] = await this.catalog.findPlanSeatTargets([assignment.planId], tx);
    if (!sourcePlan || sourcePlan.applicationId !== input.targetApplicationId) return 'NOT_SAME_APPLICATION';
    if (assignment.planId === input.planId) return 'SAME_PLAN';
    if (!isSwitchableProvisioningType(sourcePlan.provisioningType)) return 'TYPE_NOT_SWITCHABLE';

    if (input.isRoleHolder) {
      const [chain] = await this.licensing.listRightChainsOf(tx, [assignment.id]);
      if (chain && chain.grantRequestId === null) return 'ROLE_RIGHT';
    }

    return (await this.licensing.hasPendingGrantTask(tx, assignment.id)) ? 'NOT_GRANTED' : 'NOT_HELD';
  }
}
