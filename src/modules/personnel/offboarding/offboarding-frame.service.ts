import { Injectable } from '@nestjs/common';
import { businessDateAt, type BusinessDate } from '../../../core/business-date';
import { EvidenceFileInvalidError } from '../../../core/evidence/evidence.errors';
import { assertEvidenceFileList, requireEvidenceFiles } from '../../../core/evidence/evidence-files.policy';
import { TransactionRunner, readSqlState, type DbTx } from '../../../infrastructure/database/transaction-runner';
import { isCheckViolation } from '../../../infrastructure/database/unique-violation';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { DocumentAttachRefusedError } from '../../catalog/public/catalog.errors';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationHistoryApi } from '../../organization/public/organization-history.api';
import { EmployeeNotFoundError, EmployeeNotStartedError } from '../../organization/public/organization.errors';
import { OrganizationApi } from '../../organization/public/organization.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { unplacedWorkKey } from '../../organization/public/organization.types';
import { PersonnelAccessRefusedError } from '../public/personnel.errors';
import { technicalStepRefusal } from '../personnel-self-action.policy';
import type { PersonnelActor } from '../public/personnel.types';
import { TransferGuardService } from '../transfer/transfer-guard.service';
import { OffboardingRefusedError } from './offboarding.errors';
import { OffboardingRepo } from './offboarding.repo';
import type { OffboardingRecord } from './offboarding.types';

/** What a command on a case that exists works with once it holds its locks. */
export interface OffboardingCommandContext {
  held: OffboardingRecord;
  today: BusinessDate;
  /** The day the case was written, in the calendar of the organization. */
  recordedOn: BusinessDate;
  bySubstitute?: boolean;
}

interface FrameOptions {
  lockDepartment?: boolean;
  successorEmployeeId?: string | null;
}

/**
 * The frame the commands on a case share (the lock protocol): the case is read, the department (when the command moves its head)
 * and the employee are locked, a chosen successor is locked shared, and the case is read again under the locks; the command then
 * works in the one transaction. The database has the last word on the periods put back: a change someone made between the record and
 * now answers `CONCURRENT_CHANGE`, and nothing is saved. Two kinds of command: an event of the person (moving the last day,
 * cancelling, becoming `LEFT`), which only the Super Admin writes and never about themselves, and a technical step that follows it (the
 * lock of the account, the revocations, the closing), which is the IT Admin's.
 */
@Injectable()
export class OffboardingFrame {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly organization: OrganizationApi,
    private readonly organizationReads: OrganizationReadApi,
    private readonly history: OrganizationHistoryApi,
    private readonly guard: TransferGuardService,
    private readonly repo: OffboardingRepo,
    private readonly identity: IdentityAccessApi,
    private readonly catalog: CatalogApi,
  ) {}

  /** Attaches proof while the caller holds the case lock in the technical step's transaction. */
  async attachLockEvidence(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    caseId: string,
    input: { purpose: 'ACCOUNT_LOCK_EVIDENCE' | 'MAILBOX_LOCK_EVIDENCE'; field: string; ids?: readonly string[] },
  ): Promise<string[]> {
    const maxFiles = 3;
    const documentIds = assertEvidenceFileList(input.ids, maxFiles);
    requireEvidenceFiles(documentIds, { field: input.field, purpose: input.purpose, maxFiles });
    try {
      await this.catalog.attachEvidence(tx, actor, {
        owner: { kind: 'OFFBOARDING_CASE', id: caseId },
        purpose: input.purpose,
        documentIds,
      });
    } catch (error) {
      if (error instanceof DocumentAttachRefusedError) throw new EvidenceFileInvalidError(error.problem);
      throw error;
    }
    return documentIds;
  }

  /** An event of the person on a case. With `outer` it runs in the transaction of the caller (the controlled procedure). */
  runEvent<T>(
    actor: PersonnelActor,
    id: string,
    options: FrameOptions & { outer?: DbTx | undefined },
    apply: (tx: DbTx, context: OffboardingCommandContext) => Promise<T>,
  ): Promise<T> {
    return this.run(
      id,
      options,
      {
        beforeLocks: (seen) => this.guard.requireWriter(actor, seen.employeeId),
        afterLocks: (tx, seen) => this.guard.requireOperatorSubject(tx, actor, seen.employeeId),
      },
      apply,
    );
  }

  /** A technical step that follows the event: the IT Admin's, judged here and not only by the guard of the route. */
  runTechnical<T>(
    actor: AuthenticatedPrincipal,
    id: string,
    options: FrameOptions,
    apply: (tx: DbTx, context: OffboardingCommandContext) => Promise<T>,
  ): Promise<T> {
    let bySubstitute = false;
    return this.run(
      id,
      options,
      {
        beforeLocks: () => {
          const refused = technicalStepRefusal(actor);
          if (refused) throw new PersonnelAccessRefusedError(refused);
        },
        afterLocks: async (tx, held, today) => {
          const readScope = await this.organizationReads.getItAdminScope(
            actor.employeeId,
            (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
            tx,
          );
          if (held.departmentId !== null && !readScope.includes(held.departmentId)) {
            throw new OffboardingRefusedError('NOT_FOUND');
          }
          if (held.employeeId === actor.employeeId) {
            throw new OffboardingRefusedError('NOT_IN_CHARGE');
          }
          if (held.departmentId === null) {
            if ((await this.organizationReads.notStartedAmong([held.employeeId], today, tx)).has(held.employeeId)) {
              throw new EmployeeNotStartedError(held.employeeId);
            }
            const resolved = await this.organizationReads.itAdminsActingForUnplacedWork(
              [{ workKind: 'OFFBOARDING_CASE', workId: held.id, employeeId: held.employeeId }],
              (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
              tx,
            );
            const designee = resolved.get(unplacedWorkKey('OFFBOARDING_CASE', held.id)) ?? null;
            if (designee !== actor.employeeId) {
              throw new OffboardingRefusedError('NOT_IN_CHARGE');
            }
            bySubstitute = true;

            return;
          }
          const acting = (
            await this.organizationReads.itAdminsActingFor(
              [held.departmentId],
              (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
              tx,
            )
          ).get(held.departmentId);
          const allowedActors = (acting?.actors ?? []).filter((empId) => empId !== held.employeeId);
          if (!allowedActors.includes(actor.employeeId)) {
            throw new OffboardingRefusedError('NOT_IN_CHARGE');
          }
          bySubstitute = acting?.substitute === actor.employeeId;
        },
      },
      (tx, context) => apply(tx, { ...context, bySubstitute }),
    );
  }

  private async run<T>(
    id: string,
    options: FrameOptions & { outer?: DbTx | undefined },
    rules: {
      beforeLocks: (seen: OffboardingRecord) => void;
      afterLocks: (tx: DbTx, held: OffboardingRecord, today: BusinessDate) => Promise<void>;
    },
    apply: (tx: DbTx, context: OffboardingCommandContext) => Promise<T>,
  ): Promise<T> {
    const seen = await this.repo.find(id, options.outer);
    if (!seen) throw new OffboardingRefusedError('NOT_FOUND');
    rules.beforeLocks(seen);

    const work = async (tx: DbTx): Promise<T> => {
      const today = await this.organizationReads.businessToday(new Date(), tx);
      if (options.lockDepartment) {
        if (seen.departmentId) {
          await this.history.lockDepartments(tx, { updateIds: [seen.departmentId], shareIds: [] });
        } else if (seen.cancelledPlacementDepartmentId) {
          await this.history.lockDepartments(tx, { updateIds: [], shareIds: [seen.cancelledPlacementDepartmentId] });
        }
      }
      await this.organization.lockEmployeeForUpdate(tx, seen.employeeId);
      const chosen = options.successorEmployeeId ?? null;
      if (chosen) await this.lockShared(tx, chosen);
      const held = await this.repo.lock(tx, id);
      if (!held) throw new OffboardingRefusedError('NOT_FOUND');
      const earlier = held.headHandover?.successorEmployeeId ?? null;
      if (options.lockDepartment && earlier && earlier !== chosen) await this.lockShared(tx, earlier);
      await rules.afterLocks(tx, held, today);
      const zone = (await this.organizationReads.getOrganization(tx))?.timeZone ?? 'UTC';

      return apply(tx, { held, today, recordedOn: businessDateAt(held.recordedAt, zone) });
    };

    return options.outer ? work(options.outer) : this.guarded(() => this.runner.run(work));
  }

  private async lockShared(tx: DbTx, employeeId: string): Promise<void> {
    try {
      await this.organizationReads.lockEmployeeForShare(tx, employeeId);
    } catch (error) {
      if (!(error instanceof EmployeeNotFoundError)) throw error;
    }
  }

  /** The database refused the periods put back or a step off the life of the case: someone changed them meanwhile. */
  async guarded<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      const state = readSqlState(error);
      if (state === '23P01' || state === '55000' || isCheckViolation(error))
        throw new OffboardingRefusedError('CONCURRENT_CHANGE');
      throw error;
    }
  }
}
