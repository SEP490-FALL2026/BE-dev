import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { DevicesApi } from '../../devices/public/devices.api';
import { LicensingDeviceActivationApi } from '../../licensing/public/licensing-device-activation.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { AccessRequestRepo } from '../access-request/access-request.repo';
import { AccessRequestNotFoundError } from '../access-request/access-request.errors';
import { MAX_CROSS_CHECK_CANDIDATES } from '../access-request/access-request.types';
import { PolicyCrossCheckUnconfirmedError } from './policy-cross-check.errors';
import { crossCheckKey, evaluateCrossChecks, findMismatches } from './policy-cross-check.policy';
import type {
  CrossCheckInput,
  CrossCheckResult,
  CrossCheckTarget,
  HoldingPair,
  SimilarPlanCandidates,
} from './policy-cross-check.types';

/** Read-only cross-checking of authorized subjects; the deciding caller repeats it after taking its request lock. */
@Injectable()
export class PolicyCrossCheckService {
  constructor(
    private readonly repo: AccessRequestRepo,
    private readonly catalog: CatalogApi,
    private readonly licensing: LicensingApi,
    private readonly devices: DevicesApi,
    private readonly activations: LicensingDeviceActivationApi,
    private readonly organization: OrganizationReadApi,
  ) {}

  async check(tx: DbTx, input: CrossCheckInput): Promise<CrossCheckResult[]> {
    const questions = input.answers.filter(
      (item) => item.crossCheck === 'SAME_GROUP_HELD' && item.itemCode.startsWith(`${input.stepCode}-`),
    );
    if (input.decision !== 'APPROVE' || input.items.length === 0 || questions.length === 0) return [];
    if (input.mode === 'SKIP') throw new Error('Approval cross-checks cannot be skipped.');
    const targets = await this.targetsOf(tx, input.items);
    const planIds = [...new Set(targets.flatMap((item) => (item.planId === null ? [] : [item.planId])))];
    const day = await this.organization.businessToday(new Date(), tx);
    const similar =
      planIds.length > 0
        ? await this.catalog.similarPlanIdsOf(planIds, { includeSameApplication: true }, tx)
        : new Map<string, SimilarPlanCandidates>();
    const pairs = targets.flatMap((item) => {
      const candidate = item.planId === null ? undefined : similar.get(item.planId);
      return candidate &&
        !candidate.truncated &&
        candidate.planIds.length <= MAX_CROSS_CHECK_CANDIDATES &&
        candidate.planIds.length > 0
        ? [{ key: item.key, employeeId: item.employeeId, planIds: candidate.planIds }]
        : [];
    });
    const held = await this.excludeSwitchPlans(tx, targets, await this.heldPlansOf(tx, pairs, day));
    const heldIds = [...new Set([...held.values()].flat())];
    const summaries = heldIds.length > 0 ? await this.catalog.getPlanSummaries(heldIds, tx) : [];
    const names = new Map(summaries.map((item) => [item.planId, item.planName]));
    const sources = targets.flatMap((target) =>
      questions.map((question) => {
        const candidate = target.planId === null ? undefined : similar.get(target.planId);
        return {
          requestId: target.requestId,
          lineEmployeeId: target.lineEmployeeId,
          employeeId: target.employeeId,
          questionCode: question.itemCode,
          planId: target.planId,
          answer: question.answer,
          similarPlanIds: candidate?.planIds ?? [],
          truncated: candidate?.truncated ?? false,
          groupName: candidate?.groupName ?? null,
          heldPlanIds: held.get(target.key) ?? [],
          heldPlanNames: names,
        };
      }),
    );
    const results = evaluateCrossChecks(sources);
    const mismatches = findMismatches(results, input.confirmations, input.decision);
    if (mismatches.length > 0) throw new PolicyCrossCheckUnconfirmedError(mismatches);
    return results;
  }

  private async targetsOf(tx: DbTx, items: CrossCheckInput['items']): Promise<CrossCheckTarget[]> {
    const records = await this.repo.findByIds([...new Set(items.map((item) => item.requestId))], tx);
    const byId = new Map(records.map((row) => [row.id, row]));
    return items.map((item) => {
      const request = byId.get(item.requestId);
      if (!request) throw new AccessRequestNotFoundError();
      const employeeId = item.lineEmployeeId ?? request.beneficiaryEmployeeIds[0];
      if (!employeeId) throw new Error('Cross-check subject has no beneficiary.');
      return {
        requestId: item.requestId,
        lineEmployeeId: item.lineEmployeeId ?? null,
        planId: request.planId,
        employeeId,
        key: crossCheckKey(item.requestId, item.lineEmployeeId),
        switchFromAssignmentId: request.switchFromAssignmentId ?? null,
      };
    });
  }

  private async excludeSwitchPlans(
    tx: DbTx,
    targets: readonly CrossCheckTarget[],
    held: Map<string, string[]>,
  ): Promise<Map<string, string[]>> {
    const switchIds = [
      ...new Set(targets.flatMap((t) => (t.switchFromAssignmentId ? [t.switchFromAssignmentId] : []))),
    ];
    if (switchIds.length === 0) return held;
    const rows = await this.licensing.findAssignmentsByIds(switchIds, tx);
    const planByAssignment = new Map(rows.map((r) => [r.id, r.planId]));
    const next = new Map(held);
    for (const target of targets) {
      const excluded = target.switchFromAssignmentId ? planByAssignment.get(target.switchFromAssignmentId) : undefined;
      if (!excluded) continue;
      next.set(
        target.key,
        (next.get(target.key) ?? []).filter((id) => id !== excluded),
      );
    }
    return next;
  }

  private async heldPlansOf(
    tx: DbTx,
    pairs: readonly HoldingPair[],
    day: BusinessDate,
  ): Promise<Map<string, string[]>> {
    if (pairs.length === 0) return new Map();
    const personal = await this.licensing.personalHoldingsIn(pairs, day, tx);
    const byEmployee = await this.devices.devicesHeldBy([...new Set(pairs.map((item) => item.employeeId))], day, tx);
    const deviceIds = [...new Set([...byEmployee.values()].flat())];
    const byDevice =
      deviceIds.length > 0 ? await this.activations.openPlansOfDevices(deviceIds, tx) : new Map<string, string[]>();
    return new Map(
      pairs.map((pair) => {
        const candidates = new Set(pair.planIds);
        const devicePlans = (byEmployee.get(pair.employeeId) ?? []).flatMap((id) => byDevice.get(id) ?? []);
        return [
          pair.key,
          [...new Set([...(personal.get(pair.key) ?? []), ...devicePlans].filter((id) => candidates.has(id)))],
        ];
      }),
    );
  }
}
