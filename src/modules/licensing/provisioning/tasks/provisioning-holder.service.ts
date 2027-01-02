import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { InvalidEmailError, normalizeEmail } from '../../../../core/email';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { IdentityAccessApi } from '../../../identity-access/public/identity-access.api';
import { RequestPartyEligibilityApi } from '../../../identity-access/public/request-party-eligibility.api';
import { EmployeeNotFoundError } from '../../../organization/public/organization.errors';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import { beneficiaryGrantRefusal } from '../../assignment/assignment.policy';
import { hasInvalidCharacters, normalizeAccountIdentifier } from '../../public/account-identifier.policy';
import {
  ProvisioningAccountOfOtherEmployeeError,
  ProvisioningBeneficiaryDepartedError,
  ProvisioningBeneficiaryNotStartedError,
  ProvisioningContractEndedError,
  ProvisioningPersonalAccountError,
  ProvisioningResponsibleInvalidError,
  ProvisioningResponsibleNotInDepartmentError,
} from '../../public/licensing.errors';
import type { AssignmentHolder, ProvisioningKind, ServiceAccountGrant } from '../../public/licensing.types';
import { GrantRequestGateHook } from '../../public/licensing.extension-points';
import { AssignmentChainRepo } from '../../seat-history/assignment-chain.repo';
import { chooseAccount } from '../provisioning.policy';
import { ProvisioningTaskFrame } from '../provisioning-task-frame.service';
import { ProvisioningTaskRepo } from '../provisioning-task.repo';
import type { ProvisioningTaskRecord } from '../provisioning-task.types';

/** The holder of the assignment of a grant, and whether the IT Admin who grants answers for it themselves (null: the rule does not apply). */
export interface GrantHolder extends AssignmentHolder {
  selfExecuted: boolean | null;
}

/**
 * The holder of the seat of a grant, judged inside the transaction of the grant while the person is held `FOR SHARE`, so that
 * they cannot leave meanwhile. A personal seat belongs to the beneficiary of the request, under a company account. A service
 * account belongs to the department of the request and is answered for by a person of that department: the one the request
 * names, or the one the IT Admin names instead when they moved while the request was open (`QĐ-86c`).
 */
@Injectable()
export class ProvisioningHolderService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly frame: ProvisioningTaskFrame,
    private readonly requestParties: RequestPartyEligibilityApi,
    private readonly identity: IdentityAccessApi,
    private readonly grants: GrantRequestGateHook,
    private readonly chains: AssignmentChainRepo,
    private readonly tasks: ProvisioningTaskRepo,
  ) {}

  /**
   * Lock-order preparation for `ProvisioningService.complete` (SPEC §3.3 R2-2):
   * before the grant task is locked, if its request is a plan switch, lock employee (`FOR SHARE`) then the live
   * revocation task of the old right (`FOR UPDATE`) so completion matches departure lock order.
   */
  async lockPlanSwitchSource(tx: DbTx, probe: ProvisioningTaskRecord): Promise<void> {
    if (probe.kind !== 'GRANT' || !probe.requestId) return;
    // In-place plan switch holds only employee FOR SHARE (tier 1) and never locks REVOKE (tier 3b) to avoid deadlock with ghost-seat batches.
    if (probe.assignment.switchSourceAssignmentId !== null) {
      await this.holdBeneficiaryOfTask(tx, probe.assignment.employeeId);
      return;
    }
    const switchSourceId = await this.grants.get().switchSourceOf(tx, probe.requestId);
    if (!switchSourceId) return;
    await this.holdBeneficiaryOfTask(tx, probe.assignment.employeeId);
    const liveId = await this.chains.liveSuccessorOf(tx, switchSourceId, probe.assignment.employeeId);
    if (liveId) await this.tasks.lockLiveRevocation(tx, liveId);
  }

  /**
   * Holds the beneficiary employee `FOR SHARE` before locking the request,
   * keeping the standard lock order (`docs/rules/database-business.md`: employee before request).
   */
  lockPersonalEmployee(tx: DbTx, employeeId: string): Promise<void> {
    return this.organizationReads.lockEmployeeForShare(tx, employeeId);
  }

  /** Delegates acting IT Admin authorization for the beneficiary/department to the shared task frame. */
  requireActingItAdmin(
    tx: DbTx | undefined,
    actor: AuthenticatedPrincipal,
    target: { beneficiaryEmployeeId: string; departmentId?: string; taskId?: string; now?: Date },
  ): Promise<{ bySubstitute: boolean }> {
    return this.frame.requireActingItAdmin(tx, actor, target);
  }

  /**
   * No task to grant begins for a beneficiary who has left, nor from the day a departure blocks their access although they are not marked
   * left yet (`QĐ-77f`, `QĐ-110d`); a task already being worked is not touched. The grant and the claim of a queued task both ask it, in the
   * transaction of the act. Throws ProvisioningBeneficiaryDepartedError.
   */
  async requireCanBegin(tx: DbTx, requestId: string, employee: { id: string; status: string }): Promise<void> {
    const reason = beneficiaryGrantRefusal({
      status: employee.status,
      accessBlocked: employee.status === 'ACTIVE' && (await this.identity.isAccessBlocked(employee.id, tx)),
    });
    if (reason) throw new ProvisioningBeneficiaryDepartedError(requestId, reason);
  }

  /**
   * Holds the beneficiary of a task `FOR SHARE`, or answers false when there is no such employee. The claim of a queued task takes this before it locks the
   * task, as a departure that blocks the person holds the employee and then reaches the task, so the two never wait for each other's lock.
   */
  async holdBeneficiaryOfTask(tx: DbTx, employeeId: string): Promise<boolean> {
    try {
      await this.organizationReads.lockEmployeeForShare(tx, employeeId);
    } catch (error) {
      if (error instanceof EmployeeNotFoundError) return false;
      throw error;
    }

    return true;
  }

  /**
   * The same for the claim of a task that is queued: the beneficiary is held `FOR SHARE` first, as the grant holds them, so a departure that
   * blocks them in another transaction either finishes before the block is read here or waits for this one. Throws
   * ProvisioningBeneficiaryDepartedError.
   */
  async requireCanBeginTask(tx: DbTx, requestId: string, employeeId: string): Promise<void> {
    if (!(await this.holdBeneficiaryOfTask(tx, employeeId))) return;
    const employee = await this.organizationReads.getEmployee(employeeId, tx);
    if (employee) await this.requireCanBegin(tx, requestId, employee);
  }

  /**
   * Throws EmployeeNotFoundError, ProvisioningBeneficiaryDepartedError, ProvisioningBeneficiaryNotStartedError,
   * ProvisioningContractEndedError and ProvisioningPersonalAccountError.
   */
  async personal(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: {
      requestId: string;
      employeeId: string;
      accountIdentifier: string | undefined;
      provisioningType: ProvisioningKind;
      today: BusinessDate;
      /** Inherited account of the source seat for an in-place plan switch: bypasses company-domain re-check (`QĐ-127e`). */
      inheritedAccountIdentifier?: string;
    },
  ): Promise<GrantHolder> {
    await this.organizationReads.lockEmployeeForShare(tx, input.employeeId);
    const employee = await this.organizationReads.getEmployee(input.employeeId, tx);
    if (!employee) throw new ProvisioningBeneficiaryDepartedError(input.requestId);
    await this.requireCanBegin(tx, input.requestId, employee);
    if (employee.hireDate > input.today) {
      throw new ProvisioningBeneficiaryNotStartedError(input.requestId, employee.hireDate);
    }
    // A person with a term whose contract ended before today has no day left for a seat to run (`INV-07`, R-38): the day the contract ends is still one.
    const contractEnd = employee.contractEndDate ?? null;
    if (employee.employmentType !== 'STAFF' && contractEnd !== null && contractEnd < input.today) {
      throw new ProvisioningContractEndedError(input.requestId, contractEnd);
    }

    const mode = await this.frame.selfExecutionMode(actor, input.employeeId);
    const accountIdentifier =
      input.inheritedAccountIdentifier !== undefined
        ? input.inheritedAccountIdentifier
        : chooseAccount({
            workEmail: employee.workEmail,
            requested: input.accountIdentifier,
            companyDomains: await this.organizationReads.getCompanyEmailDomains(tx),
          });
    await this.assertAccountNotOtherEmployee(tx, input, accountIdentifier);

    return {
      employeeId: input.employeeId,
      accountIdentifier,
      kind: 'PERSONAL',
      reason: null,
      costCenterId: null,
      owningDepartmentId: null,
      // Only an IT Admin who grants their own request is marked; for anybody else the rule does not apply.
      selfExecuted: actor.employeeId === input.employeeId ? mode === 'ALLOW_SELF_EXECUTED' : null,
    };
  }

  private async assertAccountNotOtherEmployee(
    tx: DbTx,
    input: { employeeId: string; provisioningType: ProvisioningKind; inheritedAccountIdentifier?: string },
    accountIdentifier: string,
  ): Promise<void> {
    if (input.provisioningType !== 'K1' || input.inheritedAccountIdentifier !== undefined) return;
    const canonical = normalizeAccountIdentifier(accountIdentifier);
    if (hasInvalidCharacters(canonical)) throw new ProvisioningPersonalAccountError();
    let normalized: string;
    try {
      normalized = normalizeEmail(canonical);
    } catch (error) {
      if (error instanceof InvalidEmailError) throw new ProvisioningPersonalAccountError();
      throw error;
    }
    const owners = await this.organizationReads.getEmployeesByWorkEmails([normalized], tx);
    if (owners.some((owner) => owner.id !== input.employeeId)) {
      throw new ProvisioningAccountOfOtherEmployeeError(accountIdentifier);
    }
  }

  /**
   * `named` is the person the IT Admin chose in the place of the one the request names. Throws
   * ProvisioningResponsibleNotInDepartmentError (the one the request names is not there any more),
   * ProvisioningResponsibleInvalidError (the one the IT Admin named is not there), and RequestPartyIneligibleError (the one the IT Admin
   * named is the spending approver, `D-S21`).
   */
  async service(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    input: {
      requested: { employeeId: string; account: ServiceAccountGrant };
      named: string | undefined;
      accountIdentifier: string;
      today: BusinessDate;
    },
  ): Promise<GrantHolder> {
    const { account } = input.requested;
    const employeeId = input.named ?? input.requested.employeeId;
    const problem = await this.problemWith(tx, employeeId, account.departmentId, input.today, {
      judgeParty: input.named !== undefined,
    });
    if (problem) {
      throw input.named === undefined
        ? new ProvisioningResponsibleNotInDepartmentError()
        : new ProvisioningResponsibleInvalidError(problem);
    }
    const mode = await this.frame.selfExecutionMode(actor, employeeId);

    return {
      employeeId,
      accountIdentifier: input.accountIdentifier,
      kind: 'SERVICE',
      reason: account.purpose,
      costCenterId: account.costCenterId,
      owningDepartmentId: account.departmentId,
      selfExecuted: mode === 'ALLOW_SELF_EXECUTED',
    };
  }

  /**
   * Why the person cannot answer for an account of the department, or null; the person is locked `FOR SHARE` when they exist. A person
   * the IT Admin names (`judgeParty`) who cannot be a party of a Request is refused after that lock and before any state or department
   * is read; the person the request names was judged when it was sent.
   */
  private async problemWith(
    tx: DbTx,
    employeeId: string,
    departmentId: string,
    today: BusinessDate,
    options: { judgeParty: boolean },
  ): Promise<'NOT_FOUND' | 'NOT_ACTIVE' | 'OUTSIDE_DEPARTMENT' | null> {
    try {
      await this.organizationReads.lockEmployeeForShare(tx, employeeId);
    } catch (error) {
      if (error instanceof EmployeeNotFoundError) return 'NOT_FOUND';
      throw error;
    }
    if (options.judgeParty) {
      await this.requestParties.assertEligible(tx, { requesterEmployeeId: null, beneficiaryEmployeeIds: [employeeId] });
    }
    const employee = await this.organizationReads.getEmployee(employeeId, tx);
    if (!employee || employee.status !== 'ACTIVE') return 'NOT_ACTIVE';
    const unit = (await this.organizationReads.getOwningUnits([employeeId], today, tx)).get(employeeId);

    return unit?.departmentId === departmentId ? null : 'OUTSIDE_DEPARTMENT';
  }
}
