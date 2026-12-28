import { Injectable } from '@nestjs/common';
import { searchKey } from '../../../core/search-key';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { licensingAuditEvent } from '../licensing-audit-event.mapper';
import {
  DepartmentSoftwareNotInCatalogError,
  ToolsDepartmentNotFoundError,
  ToolsDepartmentOutOfScopeError,
} from '../public/licensing.errors';
import { DepartmentSoftwareAccessService } from './department-software-access.service';
import { DepartmentSoftwareChangesService } from './department-software-changes.service';
import { DepartmentSoftwareNotice } from './department-software-notice.service';
import { DepartmentSoftwareViewService } from './department-software-view.service';
import {
  newApplicationAcceptanceBodySchema,
  type SoftwareProposalBodyInput,
  type SoftwareProposalWire,
} from './department-software.dto';
import {
  DepartmentSoftwareAcceptanceInvalidError,
  DepartmentSoftwareAlreadyInCatalogError,
  DepartmentSoftwareAlreadyListedError,
  DepartmentSoftwareApplicationMismatchError,
  DepartmentSoftwareKindMismatchError,
  DepartmentSoftwareOwnProposalError,
  DepartmentSoftwareProposalDecidedError,
  DepartmentSoftwareProposalNotFoundError,
  DepartmentSoftwareProposalOpenError,
  DepartmentSoftwareSecurityOpinionRequiredError,
} from './department-software.errors';
import {
  applicationMatchRefusal,
  decidedByRefusal,
  decisionRefusal,
  internalKindMismatchRefusal,
  newApplicationCatalogConflictRefusal,
  proposerDepartment,
  sensitiveOpinionRefusal,
  type DepartmentSoftwareItem,
} from './department-software.policy';
import { DepartmentSoftwareRepo } from './department-software.repo';
import type { NewApplicationIntake, SoftwareProposal } from './department-software.types';

const place = (item: { applicationId: string | null; planId: string | null }) => ({
  applicationId: item.applicationId,
  planId: item.planId,
});

function nonEmptyOrNull(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();

  return trimmed === '' ? null : trimmed;
}

function parseAcceptanceBody(rawBody: unknown) {
  const parsed = newApplicationAcceptanceBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({ code: issue.code, path: issue.path.join('.') }));
    throw new DepartmentSoftwareAcceptanceInvalidError(issues);
  }

  return parsed.data;
}

/**
 * The proposals of the head of a department to add software to its list (`QĐ-110t`, `QĐ-111c`, SPEC P18). Only the head proposes, for the
 * department they lead, and only a place the catalog offers; one open proposal for each place is decided by the unique index, so a second is
 * a conflict and nothing is checked before the insert. The IT Admin in charge accepts (the place goes in the list, at once and once) or rejects
 * with a reason, and never one they proposed themselves (`SoD-4`); a proposal is decided once, by whoever's update finds it still open. A proposal an IT Admin is not in charge of is not found. Each
 * step is one transaction with its Audit Trail event and its notice: the IT Admin is told of a proposal, the head of its decision.
 */
@Injectable()
export class DepartmentSoftwareProposalService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly repo: DepartmentSoftwareRepo,
    private readonly access: DepartmentSoftwareAccessService,
    private readonly changes: DepartmentSoftwareChangesService,
    private readonly view: DepartmentSoftwareViewService,
    private readonly notice: DepartmentSoftwareNotice,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
  ) {}

  /**
   * Throws ToolsDepartmentOutOfScopeError (the caller heads no department), DepartmentSoftwareNotInCatalogError,
   * DepartmentSoftwareAlreadyListedError, DepartmentSoftwareAlreadyInCatalogError and DepartmentSoftwareProposalOpenError.
   */
  async propose(
    actor: AuthenticatedPrincipal,
    input: SoftwareProposalBodyInput | { applicationId: string; planId: string | null; reason: string },
  ): Promise<SoftwareProposalWire> {
    const departmentId = proposerDepartment({ headedDepartmentId: await this.access.headedDepartment(actor) });
    if (departmentId === null) throw new ToolsDepartmentOutOfScopeError();
    const organization = await this.requireOrganization();

    const made =
      'kind' in input && input.kind === 'NEW_APPLICATION'
        ? await this.proposeNewApplication(actor, organization, departmentId, input)
        : await this.proposeCatalog(actor, organization, departmentId, {
            applicationId: input.applicationId,
            planId: input.planId ?? null,
            reason: input.reason,
          });

    return (await this.view.proposals([made]))[0];
  }

  private async proposeCatalog(
    actor: AuthenticatedPrincipal,
    organization: string,
    departmentId: string,
    input: { applicationId: string; planId: string | null; reason: string },
  ): Promise<SoftwareProposal> {
    const item: DepartmentSoftwareItem = { applicationId: input.applicationId, planId: input.planId };

    return this.runner.run(async (tx) => {
      if (!(await this.organizationReads.lockDepartmentShared(tx, departmentId)))
        throw new ToolsDepartmentNotFoundError();
      // What the catalog offers is read in the transaction that writes, once the department is held (DS-R3).
      await this.view.assertInCatalog([item], tx);
      if (await this.repo.findEntryByPlace(tx, departmentId, item))
        throw new DepartmentSoftwareAlreadyListedError([item]);
      const proposal = await this.repo.insertProposal(tx, {
        organizationId: organization,
        departmentId,
        item,
        reason: input.reason,
        proposedByEmployeeId: actor.employeeId,
      });
      if (!proposal) throw new DepartmentSoftwareProposalOpenError();
      await this.audit.record(
        tx,
        licensingAuditEvent(
          actor,
          organization,
          'DEPARTMENT_SOFTWARE.PROPOSED',
          'DepartmentSoftwareProposal',
          proposal.id,
          null,
          { departmentId, ...place(item) },
        ),
      );
      await this.notice.proposed(tx, proposal);

      return proposal;
    });
  }

  private async proposeNewApplication(
    actor: AuthenticatedPrincipal,
    organization: string,
    departmentId: string,
    input: Extract<SoftwareProposalBodyInput, { kind: 'NEW_APPLICATION' }>,
  ): Promise<SoftwareProposal> {
    const intake: NewApplicationIntake = {
      softwareName: input.softwareName,
      normalizedSoftwareName: searchKey(input.softwareName),
      homepageUrl: input.homepageUrl,
      vendorName: input.vendorName,
      purpose: input.purpose,
      expectedUsers: input.expectedUsers,
      dataClass: input.dataClass,
      needsSso: input.needsSso,
      integrationNote: nonEmptyOrNull(input.integrationNote),
      alternativesConsidered: input.alternativesConsidered,
      internalSoftware: input.internalSoftware,
      expectedPlanNote: nonEmptyOrNull(input.expectedPlanNote),
      referenceUrl: nonEmptyOrNull(input.referenceUrl),
    };

    return this.runner.run(async (tx) => {
      if (!(await this.organizationReads.lockDepartmentShared(tx, departmentId)))
        throw new ToolsDepartmentNotFoundError();
      const match = await this.view.findCatalogEntryOfSoftware(tx, {
        name: intake.softwareName,
        homepageUrl: intake.homepageUrl,
      });
      if (newApplicationCatalogConflictRefusal(match?.entry.applicationId ?? null) !== null) {
        throw new DepartmentSoftwareAlreadyInCatalogError(match!.entry.applicationId);
      }
      const proposal = await this.repo.insertNewApplicationProposal(tx, {
        organizationId: organization,
        departmentId,
        intake,
        reason: input.reason,
        proposedByEmployeeId: actor.employeeId,
      });
      if (!proposal) throw new DepartmentSoftwareProposalOpenError();
      await this.audit.record(
        tx,
        licensingAuditEvent(
          actor,
          organization,
          'DEPARTMENT_SOFTWARE.PROPOSED',
          'DepartmentSoftwareProposal',
          proposal.id,
          null,
          { departmentId, kind: 'NEW_APPLICATION', softwareName: intake.softwareName },
        ),
      );
      await this.notice.proposed(tx, proposal);

      return proposal;
    });
  }

  /**
   * Accepts the proposal: the place goes in the list (nothing to write when an IT Admin put it there meanwhile) and the head is told.
   * For NEW_APPLICATION, validates the IT review payload, catalog match, and internal/K5 rule before recording the decision.
   */
  async accept(
    actor: AuthenticatedPrincipal,
    proposalId: string,
    rawBody?: unknown,
  ): Promise<{ proposal: SoftwareProposalWire; entryId: string }> {
    const proposal = await this.inCharge(actor, proposalId);
    const organization = await this.requireOrganization();

    if (proposal.kind === 'NEW_APPLICATION') {
      return this.acceptNewApplication(actor, organization, proposal, rawBody);
    }

    if (proposal.applicationId === null) {
      throw new Error(`Catalog proposal ${proposal.id} has no applicationId`);
    }
    const item: DepartmentSoftwareItem = { applicationId: proposal.applicationId, planId: proposal.planId };

    const done = await this.runner.run(async (tx) => {
      await this.lockDepartment(tx, proposal.departmentId);
      const { bySubstitute } = await this.access.assertMayDecideProposal(actor, proposal.departmentId, tx);
      // What the catalog offers is read in the transaction that decides, so a place that stops being offered leaves the proposal open (DS-R3).
      await this.view.assertInCatalog([item], tx);
      const decided = await this.decide(tx, actor, proposal, { state: 'ACCEPTED', reason: null });
      const { entry } = await this.changes.ensureEntry(tx, actor, organization, proposal.departmentId, item, null, {
        bySubstitute,
      });
      await this.recordDecision(tx, actor, organization, decided, 'ACCEPTED', bySubstitute);
      await this.notice.decided(tx, decided, { state: 'ACCEPTED', reason: null });

      return { decided, entryId: entry.id };
    });

    return { proposal: (await this.view.proposals([done.decided]))[0], entryId: done.entryId };
  }

  private async acceptNewApplication(
    actor: AuthenticatedPrincipal,
    organization: string,
    proposal: SoftwareProposal,
    rawBody: unknown,
  ): Promise<{ proposal: SoftwareProposalWire; entryId: string }> {
    const body = parseAcceptanceBody(rawBody);
    const intake = proposal.intake;
    if (!intake) throw new Error(`NEW_APPLICATION proposal ${proposal.id} has no intake`);

    const done = await this.runner.run(async (tx) => {
      await this.lockDepartment(tx, proposal.departmentId);
      const { bySubstitute } = await this.access.assertMayDecideProposal(actor, proposal.departmentId, tx);
      if (sensitiveOpinionRefusal(intake.dataClass, body.review.securityOpinion) !== null) {
        throw new DepartmentSoftwareSecurityOpinionRequiredError();
      }
      const item: DepartmentSoftwareItem = { applicationId: body.applicationId, planId: body.planId };
      await this.view.assertInCatalog([item], tx);
      const match = await this.view.findCatalogEntryOfSoftware(tx, {
        name: intake.softwareName,
        homepageUrl: intake.homepageUrl,
      });
      if (applicationMatchRefusal(match?.entry.applicationId ?? null, body.applicationId) !== null) {
        throw new DepartmentSoftwareApplicationMismatchError(intake.softwareName, new URL(intake.homepageUrl).hostname);
      }
      const plans = await this.view.getPlansOfApplication(body.applicationId, tx);
      const chosenPlan = plans.find((plan) => plan.id === body.planId);
      if (!chosenPlan) throw new DepartmentSoftwareNotInCatalogError([item]);
      if (internalKindMismatchRefusal(intake.internalSoftware, chosenPlan.provisioningType) !== null) {
        throw new DepartmentSoftwareKindMismatchError();
      }
      const decided = await this.decide(tx, actor, proposal, {
        state: 'ACCEPTED',
        reason: null,
        applicationId: body.applicationId,
        planId: body.planId,
        review: {
          ...body.review,
          securityOpinion: nonEmptyOrNull(body.review.securityOpinion),
        },
      });
      const { entry } = await this.changes.ensureEntry(tx, actor, organization, proposal.departmentId, item, null, {
        bySubstitute,
      });
      await this.recordDecision(tx, actor, organization, decided, 'ACCEPTED', bySubstitute);
      await this.notice.decided(tx, decided, { state: 'ACCEPTED', reason: null });

      return { decided, entryId: entry.id };
    });

    return { proposal: (await this.view.proposals([done.decided]))[0], entryId: done.entryId };
  }

  /**
   * Rejects the proposal with the reason the head reads (`QĐ-110t`). Throws DepartmentSoftwareProposalNotFoundError,
   * DepartmentSoftwareNotInChargeError, DepartmentSoftwareOwnProposalError and DepartmentSoftwareProposalDecidedError.
   */
  async reject(actor: AuthenticatedPrincipal, proposalId: string, reason: string): Promise<SoftwareProposalWire> {
    const proposal = await this.inCharge(actor, proposalId);
    const organization = await this.requireOrganization();

    const decided = await this.runner.run(async (tx) => {
      await this.lockDepartment(tx, proposal.departmentId);
      const { bySubstitute } = await this.access.assertMayDecideProposal(actor, proposal.departmentId, tx);
      const rejected = await this.decide(tx, actor, proposal, { state: 'REJECTED', reason });
      await this.recordDecision(tx, actor, organization, proposal, 'REJECTED', bySubstitute);
      await this.notice.decided(tx, rejected, { state: 'REJECTED', reason });

      return rejected;
    });

    return (await this.view.proposals([decided]))[0];
  }

  /**
   * The proposal, for an acting IT Admin of its department: one outside read scope is not found (404), one in read scope but
   * outside acting scope is forbidden (403). The person who made it does not decide it (`SoD-4`): that is asked after the scope
   * and before anything is written.
   */
  private async inCharge(actor: AuthenticatedPrincipal, proposalId: string): Promise<SoftwareProposal> {
    const proposal = await this.repo.findProposal(proposalId);
    if (!proposal) throw new DepartmentSoftwareProposalNotFoundError();
    await this.access.assertMayDecideProposal(actor, proposal.departmentId);
    if (decidedByRefusal({ employeeId: actor.employeeId }, proposal) !== null)
      throw new DepartmentSoftwareOwnProposalError();

    return proposal;
  }

  /** Decides the open proposal; the update holds the row, so two IT Admins who decide together leave one decision and DepartmentSoftwareProposalDecidedError for the other. */
  private async decide(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    proposal: SoftwareProposal,
    decision: {
      state: 'ACCEPTED' | 'REJECTED';
      reason: string | null;
      applicationId?: string;
      planId?: string;
      review?: SoftwareProposal['review'] extends infer R ? Exclude<R, null> : never;
    },
  ): Promise<SoftwareProposal> {
    if (decisionRefusal(proposal.state) !== null) throw new DepartmentSoftwareProposalDecidedError();
    const won = await this.repo.decide(tx, proposal.id, { ...decision, byAppUserId: actor.appUserId, at: new Date() });
    if (!won) throw new DepartmentSoftwareProposalDecidedError();
    const after = await this.repo.findProposal(proposal.id, tx);
    if (!after) throw new DepartmentSoftwareProposalNotFoundError();

    return after;
  }

  private async recordDecision(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    organizationId: string,
    proposal: SoftwareProposal,
    state: 'ACCEPTED' | 'REJECTED',
    bySubstitute: boolean,
  ): Promise<void> {
    await this.audit.record(
      tx,
      licensingAuditEvent(
        actor,
        organizationId,
        state === 'ACCEPTED' ? 'DEPARTMENT_SOFTWARE.PROPOSAL_ACCEPTED' : 'DEPARTMENT_SOFTWARE.PROPOSAL_REJECTED',
        'DepartmentSoftwareProposal',
        proposal.id,
        { state: 'PENDING' },
        {
          state,
          departmentId: proposal.departmentId,
          ...place(proposal),
          ...(state === 'ACCEPTED' && proposal.kind === 'NEW_APPLICATION'
            ? { kind: proposal.kind, proposalId: proposal.id }
            : {}),
          ...(bySubstitute ? { bySubstitute: true } : {}),
        },
      ),
    );
  }

  private async lockDepartment(tx: DbTx, departmentId: string): Promise<void> {
    if (!(await this.organizationReads.lockDepartmentShared(tx, departmentId)))
      throw new ToolsDepartmentNotFoundError();
  }

  private async requireOrganization(): Promise<string> {
    const organization = await this.organizationReads.getOrganization();
    if (!organization)
      throw new Error('A proposal for the list of software of a department was made before installation');

    return organization.id;
  }
}
