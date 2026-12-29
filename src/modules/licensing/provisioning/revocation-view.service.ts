import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { AssignmentChainRepo } from '../seat-history/assignment-chain.repo';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type {
  HeldSoftware,
  PersonalSeat,
  ProvisioningKind,
  RevocationSource,
  RightChain,
  TerminatingAccess,
} from '../public/licensing.types';
import { ProvisioningK1Checklist } from './k1-checklist/provisioning-k1-checklist.service';
import { RevocationReadRepo } from './revocation-read.repo';

function grantChainFacts(grant: Awaited<ReturnType<AssignmentChainRepo['grantOfChain']>>) {
  return {
    ...(grant ? { employeeId: grant.employeeId } : {}),
    grantRequestId: grant?.requestId ?? null,
    grantedStartDate: grant?.startDate ?? null,
    grantedEndDate: grant?.endDate ?? null,
  };
}

/**
 * What the lists that come after a revocation read through the facade (`g6-offboarding-record`, `g6-transfer-tool-review`): the
 * personal seats of a person, with how each is taken away and the revocation that is under way, and the K1 seats whose access
 * runs on to the end of a paid period. Each is a fixed number of statements, however many seats it covers.
 */
@Injectable()
export class RevocationViewService {
  constructor(
    private readonly reads: RevocationReadRepo,
    private readonly catalog: CatalogApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly k1Checklists: ProvisioningK1Checklist,
    private readonly chains: AssignmentChainRepo,
  ) {}

  listRevocationsOfReference(tx: DbTx, input: { source: RevocationSource; referenceId: string }) {
    return this.reads.listRevocationsOfReference(tx, input);
  }

  async personalSeatsOf(employeeId: string, onDate: BusinessDate, tx?: DbTx): Promise<PersonalSeat[]> {
    const rows = await this.reads.personalSeatsOf(employeeId, onDate, tx);
    const plans = new Map(
      (await this.catalog.getPlanRevocationInfo([...new Set(rows.map((row) => row.planId))], tx)).map((plan) => [
        plan.planId,
        plan,
      ]),
    );

    return rows.flatMap((row) => {
      const plan = plans.get(row.planId);

      return plan
        ? [
            {
              assignmentId: row.assignmentId,
              employeeId: row.employeeId,
              planId: row.planId,
              planName: plan.planName,
              applicationId: plan.applicationId,
              applicationName: plan.applicationName,
              provisioningType: plan.provisioningType,
              revocationNote: plan.revocationNote,
              subscriptionId: row.subscriptionId,
              grantReason: row.grantReason,
              effectiveFrom: row.effectiveFrom,
              grantedOn: row.grantedOn,
              validUntil: row.validUntil,
              revocation: row.revocation,
            },
          ]
        : [];
    });
  }

  /**
   * The software a person holds on `onDate`, one page and how many there are in all: the plan and its application by name, and the
   * days the seat begins and ends, with the earliest deadline of an open revocation. The number of statements is bounded
   * for any page size.
   */
  async heldSoftwareOf(
    employeeId: string,
    onDate: BusinessDate,
    page: { skip: number; take: number },
    tx?: DbTx,
  ): Promise<{ items: HeldSoftware[]; total: number }> {
    const { items, total } = await this.reads.heldPage(employeeId, onDate, page, tx);
    const planIds = [...new Set(items.map((row) => row.planId))];
    const plans = new Map(
      (planIds.length > 0 ? await this.catalog.getPlanSummaries(planIds, tx) : []).map((plan) => [plan.planId, plan]),
    );

    return {
      items: items.flatMap((row) => {
        const plan = plans.get(row.planId);

        return plan
          ? [
              {
                assignmentId: row.assignmentId,
                applicationName: plan.applicationName,
                planName: plan.planName,
                grantedOn: row.effectiveFrom,
                endsOn: row.validUntil,
                revocation: row.revocation,
              },
            ]
          : [];
      }),
      total,
    };
  }

  /** How many personal seats each person holds on `onDate` or will, one statement for any number of people (none: absent). */
  countPersonalSeats(employeeIds: readonly string[], onDate: BusinessDate, tx?: DbTx): Promise<Map<string, number>> {
    return this.reads.countPersonalSeats(employeeIds, onDate, tx);
  }

  /** How many personal seats each of these people holds on `onDate` or will without a completed task of revocation, in one statement (none: absent). */
  countPersonalSeatsWithoutCompletedTask(
    employeeIds: readonly string[],
    onDate: BusinessDate,
    tx?: DbTx,
  ): Promise<Map<string, number>> {
    return this.reads.countPersonalSeatsWithoutCompletedTask(employeeIds, onDate, tx);
  }

  /** How many personal seats of one kind of provisioning a person holds on `onDate` or will without a completed task of revocation. */
  async countPersonalSeatsOfKindWithoutCompletedTask(
    employeeId: string,
    kind: ProvisioningKind,
    onDate: BusinessDate,
    tx?: DbTx,
  ): Promise<number> {
    const counts = await this.reads.countPersonalSeatsByPlanWithoutCompletedTask(employeeId, onDate, tx);
    if (counts.size === 0) return 0;
    const plans = await this.catalog.getPlanRevocationInfo([...counts.keys()], tx);
    return plans.reduce(
      (count, plan) => count + (plan.provisioningType === kind ? (counts.get(plan.planId) ?? 0) : 0),
      0,
    );
  }

  /** Which of these people have a completed K1 revocation that ticked the lock of the mailbox of a departure, in one statement. */
  mailboxLockTickedAmong(people: readonly { employeeId: string; since: Date }[], tx?: DbTx): Promise<Set<string>> {
    return this.k1Checklists.mailboxLockedAmong(people, tx);
  }

  /** Which of these seats a revocation asked for with this reference is under way for (one statement). */
  openedByReference(
    sources: readonly RevocationSource[],
    referenceId: string,
    assignmentIds: readonly string[],
    tx?: DbTx,
  ): Promise<Set<string>> {
    return this.reads.openedByReference(sources, referenceId, assignmentIds, tx);
  }

  /**
   * The request that made each of these rights and the assignments each continues, one entry for each assignment given and in its order, so the
   * module of requests finds the money held for the right without a completed task (the day a transfer takes effect, `QĐ-111bg`). A statement
   * or two for each assignment: the rights of one person, which a task bounds.
   */
  async rightChainsOf(tx: DbTx, assignmentIds: readonly string[]): Promise<RightChain[]> {
    const found: RightChain[] = [];
    for (const assignmentId of assignmentIds) {
      const grant = await this.chains.grantOfChain(tx, assignmentId);
      const k1Terms = await this.chains.k1TermsOf(tx, assignmentId);
      found.push({
        assignmentId,
        ...grantChainFacts(grant),
        chainAssignmentIds: await this.chains.chainOf(tx, assignmentId),
        k1RootAssignmentId: await this.chains.k1RootOf(tx, assignmentId),
        personalCommitmentMonths: k1Terms?.personalCommitmentMonths ?? null,
        billingAnchorOn: k1Terms?.billingAnchorOn ?? null,
      });
    }

    return found;
  }

  async terminatingAccess(employeeIds: readonly string[], tx?: DbTx): Promise<TerminatingAccess[]> {
    return this.reads.terminatingOf(employeeIds, await this.organizationReads.businessToday(new Date(), tx), tx);
  }

  transferIdsWithFailedRevocation(transferIds: readonly string[], tx?: DbTx): Promise<Set<string>> {
    return this.reads.listTransferIdsWithFailedRevocation(transferIds, tx);
  }

  hasPendingGrantTask(tx: DbTx, assignmentId: string): Promise<boolean> {
    return this.reads.hasPendingGrantTask(tx, assignmentId);
  }

  liveRevocationAssignmentIds(tx: DbTx, assignmentIds: readonly string[]): Promise<Set<string>> {
    return this.reads.liveRevocationAssignmentIds(tx, assignmentIds);
  }

  liveSuccessorOf(tx: DbTx, assignmentId: string, employeeId: string): Promise<string | null> {
    return this.chains.liveSuccessorOf(tx, assignmentId, employeeId);
  }

  findSwitchSource(
    tx: DbTx,
    assignmentId: string,
  ): Promise<{ assignmentId: string; planId: string; subscriptionId: string | null } | null> {
    return this.reads.findSwitchSource(tx, assignmentId);
  }

  renewalCarryChainsOf(
    tx: DbTx | undefined,
    assignmentIds: readonly string[],
    employeeId: string,
  ): Promise<Map<string, string[]>> {
    return this.chains.renewalCarryChainsOf(tx, assignmentIds, employeeId);
  }
}
