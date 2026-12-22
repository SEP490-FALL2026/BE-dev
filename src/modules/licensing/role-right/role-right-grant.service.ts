import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { EvidenceFileInvalidError } from '../../../core/evidence/evidence.errors';
import { TransactionRunner, type DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationApi } from '../../organization/public/organization.api';
import { EmployeeNotFoundError } from '../../organization/public/organization.errors';
import type { EmployeeRecord } from '../../organization/public/organization.types';
import { toAssignmentFailure } from '../assignment/assignment-conflicts.repo';
import { beneficiaryGrantRefusal } from '../assignment/assignment.policy';
import { AssignmentRepo, type NewAssignment } from '../assignment/assignment.repo';
import { licensingAuditEvent } from '../licensing-audit-event.mapper';
import { isCompanyAccount, normalizeAccountIdentifier } from '../public/account-identifier.policy';
import { AssignmentConflictError } from '../public/licensing.errors';
import type { RoleRightGrantDto, RoleRightItem } from './role-right.dto';
import { RoleRightError, RoleRightEvidenceInvalidError } from './role-right.errors';
import { RoleRightQueryService } from './role-right-query.service';
import { RoleRightSourceService } from './role-right-source.service';

@Injectable()
export class RoleRightGrantService {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly organization: OrganizationApi,
    private readonly identity: IdentityAccessApi,
    private readonly catalog: CatalogApi,
    private readonly sources: RoleRightSourceService,
    private readonly queries: RoleRightQueryService,
    private readonly assignments: AssignmentRepo,
    private readonly audit: AuditApi,
  ) {}

  grant(actor: AuthenticatedPrincipal, input: RoleRightGrantDto): Promise<RoleRightItem> {
    return this.transactions.run(async (tx) => {
      const source = await this.sources.read(tx, input.source);
      const { beneficiaryEmployeeId, expectedEndDate } = input;
      await this.lockBeneficiary(tx, beneficiaryEmployeeId);
      const today = await this.queries.today(tx);
      const account = await this.validateGrantDetails(tx, input, today);

      const assignmentId = randomUUID();
      await this.attachEvidence(tx, actor, assignmentId, input.evidenceDocumentIds);
      const keyId = await this.sources.lock(tx, actor, source, today);
      await this.assertNoHoldOrPendingInPlace(tx, source, beneficiaryEmployeeId, account, today);
      await this.insert(
        tx,
        this.buildGrantRow(actor, source, assignmentId, beneficiaryEmployeeId, account, today, expectedEndDate),
      );
      if (source.kind === 'LICENSE_LOT' && keyId) await this.sources.assignKey(tx, actor, source, assignmentId, keyId);
      await this.audit.record(
        tx,
        licensingAuditEvent(
          actor,
          source.organizationId,
          'ROLE_RIGHT.GRANTED',
          'LicenseAssignment',
          assignmentId,
          null,
          {
            assignmentId,
            source: input.source,
            planId: source.planId,
            beneficiaryEmployeeId,
          },
        ),
      );

      return this.queries.itemOf(tx, assignmentId);
    });
  }

  private async assertNoHoldOrPendingInPlace(
    tx: DbTx,
    source: { planId: string; subscriptionId: string | null },
    beneficiaryEmployeeId: string,
    account: string,
    today: BusinessDate,
  ): Promise<void> {
    if (await this.assignments.personalOfPlan(tx, beneficiaryEmployeeId, source.planId, today)) {
      throw new RoleRightError({ code: 'ALREADY_HELD' });
    }
    if (source.subscriptionId === null) return;
    if (await this.assignments.findPendingInPlaceByEmployee(tx, source.subscriptionId, beneficiaryEmployeeId)) {
      throw new RoleRightError({ code: 'ALREADY_HELD' });
    }
    if (
      await this.assignments.findPendingInPlaceByAccount(tx, source.subscriptionId, normalizeAccountIdentifier(account))
    ) {
      throw new RoleRightError({ code: 'IDENTIFIER_IN_USE' });
    }
  }

  private buildGrantRow(
    actor: AuthenticatedPrincipal,
    source: { kind: string; id: string; organizationId: string; planId: string; subscriptionId: string | null },
    assignmentId: string,
    beneficiaryEmployeeId: string,
    account: string,
    today: BusinessDate,
    expectedEndDate: BusinessDate | undefined,
  ) {
    return {
      id: assignmentId,
      organizationId: source.organizationId,
      kind: 'PERSONAL' as const,
      source: 'ROLE_RIGHT' as const,
      planId: source.planId,
      subscriptionId: source.subscriptionId,
      employeeId: beneficiaryEmployeeId,
      accountIdentifier: account,
      normalizedAccountIdentifier: normalizeAccountIdentifier(account),
      reason: null,
      costCenterId: null,
      owningDepartmentId: null,
      effectiveFrom: today,
      effectiveFromBasis: 'ACTUAL' as const,
      expectedEndDate: expectedEndDate ?? null,
      grantedOn: today,
      predecessorId: null,
      baselineImportId: null,
      isMachineAccount: false,
      machineAccountNote: null,
      roleRight: true,
      roleRightOriginId: assignmentId,
      roleRightLotId: source.kind === 'LICENSE_LOT' ? source.id : null,
      createdByAppUserId: actor.appUserId,
    };
  }

  private async lockBeneficiary(tx: DbTx, employeeId: string): Promise<void> {
    try {
      await this.organization.lockEmployeeForUpdate(tx, employeeId);
    } catch (error) {
      if (error instanceof EmployeeNotFoundError) throw new RoleRightError({ code: 'BENEFICIARY_NOT_FOUND' });
      throw error;
    }
    const approver = await this.identity.lockSpendingApproverAmong(tx, [employeeId]);
    if (approver !== employeeId) throw new RoleRightError({ code: 'NOT_SPENDING_APPROVER' });
  }

  private async validateGrantDetails(
    tx: DbTx,
    { beneficiaryEmployeeId, expectedEndDate, accountIdentifier }: RoleRightGrantDto,
    today: BusinessDate,
  ): Promise<string> {
    const { employee, companyDomains } = await this.queries.beneficiaryOf(tx, beneficiaryEmployeeId);
    if (!employee) throw new RoleRightError({ code: 'BENEFICIARY_NOT_FOUND' });
    await this.requireEligibleBeneficiary(tx, employee, today);
    if (expectedEndDate && expectedEndDate < today) throw new RoleRightError({ code: 'PAST_EXPECTED_END' });
    const account = accountIdentifier.trim();
    if (!isCompanyAccount(account, companyDomains)) throw new RoleRightError({ code: 'PERSONAL_ACCOUNT' });

    return account;
  }

  private async requireEligibleBeneficiary(tx: DbTx, employee: EmployeeRecord, today: BusinessDate): Promise<void> {
    const block = employee.status === 'ACTIVE' ? await this.identity.findDepartureBlock(employee.id, tx) : null;
    const reason = beneficiaryGrantRefusal({
      status: employee.status,
      accessBlocked: block !== null && block.blockedFrom <= today,
    });
    if (reason) throw new RoleRightError({ code: 'BENEFICIARY_NOT_ELIGIBLE', reason });
    if (employee.hireDate > today) {
      throw new RoleRightError({ code: 'BENEFICIARY_NOT_ELIGIBLE', reason: 'NOT_STARTED' });
    }
    if (employee.employmentType !== 'STAFF' && employee.contractEndDate && employee.contractEndDate < today) {
      throw new RoleRightError({ code: 'BENEFICIARY_NOT_ELIGIBLE', reason: 'CONTRACT_ENDED' });
    }
  }

  private async attachEvidence(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    assignmentId: string,
    documentIds: string[],
  ): Promise<void> {
    try {
      await this.catalog.attachRequiredEvidence(tx, actor, {
        owner: { kind: 'LICENSE_ASSIGNMENT', id: assignmentId },
        purpose: 'ROLE_RIGHT_EVIDENCE',
        documentIds,
      });
    } catch (error) {
      if (error instanceof EvidenceFileInvalidError) {
        const reason: unknown = error.problem;
        if (typeof reason === 'string') throw new RoleRightEvidenceInvalidError(reason);
      }
      throw error;
    }
  }

  private async insert(tx: DbTx, input: NewAssignment): Promise<void> {
    try {
      await this.assignments.insert(tx, input);
    } catch (error) {
      const conflict = toAssignmentFailure(error, 0);
      if (!(conflict instanceof AssignmentConflictError)) throw error;
      switch (conflict.conflict) {
        case 'SEAT_CAPACITY':
          throw new RoleRightError({ code: 'NO_FREE_SEAT', reason: 'NO_FREE_SEAT' });
        case 'EXPECTED_END_REQUIRED':
          throw new RoleRightError({ code: 'EXPECTED_END_REQUIRED' });
        case 'IDENTIFIER_IN_USE':
          throw new RoleRightError({ code: 'IDENTIFIER_IN_USE' });
        case 'OVERLAP':
          throw new RoleRightError({ code: 'ALREADY_HELD' });
        default:
          throw error;
      }
    }
  }
}
