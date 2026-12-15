import { Injectable } from '@nestjs/common';
import { addDays, type BusinessDate } from '../../../core/business-date';
import { nthWorkingDayFrom } from '../../../core/working-days';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { DevicesApi } from '../../devices/public/devices.api';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { personnelSystemAuditEvent } from '../personnel-audit-event.mapper';
import { TransferEffectiveService } from '../transfer-effect/transfer-effective.service';
import { TransferRepo } from './transfer.repo';
import type { TransferRecord } from './transfer.types';

/**
 * A transfer reaches its day (`DEPARTMENT_TRANSFER.EFFECTIVE`): the system marks it effective and says so in the Audit Trail,
 * runs transfer effects (`TransferEffectiveService`: snapshot, cancel open requests, release commitments, notify), and opens
 * `PC` device return tasks for the old department (`DevicesApi.openReturnTasksForTransfer`, SPEC-0.5 §3.7).
 * Whoever sees the day first does it: the write of a transfer for today, the organization telling its listeners that the
 * placement began, or the next write for the same person when the hourly sweep has not run yet. Doing it twice is a no-op.
 */
@Injectable()
export class TransferSettlementService {
  constructor(
    private readonly transfers: TransferRepo,
    private readonly audit: AuditApi,
    private readonly grace: TransferEffectiveService,
    private readonly devices: DevicesApi,
    private readonly parameters: OperatingParametersApi,
  ) {}

  /** The transfer that opened this placement takes effect now; `source` names who noticed (kept in the audit event). */
  async settleByPlacement(tx: DbTx, placementId: string, source: string, changeId?: string): Promise<void> {
    const settled = await this.transfers.settleByOpenedPlacement(tx, placementId);
    if (settled) await this.record(tx, settled, source, changeId);
  }

  async settleOne(tx: DbTx, id: string, source: string): Promise<void> {
    const settled = await this.transfers.settle(tx, id);
    if (settled) await this.record(tx, settled, source);
  }

  /** The waiting transfers of the person whose day has come become effective. */
  async settleDueOf(tx: DbTx, employeeId: string, today: BusinessDate): Promise<void> {
    for (const settled of await this.transfers.settleDue(tx, employeeId, today)) {
      await this.record(tx, settled, 'NEXT_WRITE');
    }
  }

  private async record(tx: DbTx, transfer: TransferRecord, source: string, changeId?: string): Promise<void> {
    await this.audit.record(
      tx,
      personnelSystemAuditEvent(
        transfer.organizationId,
        'DEPARTMENT_TRANSFER.EFFECTIVE',
        'DepartmentTransfer',
        transfer.id,
        changeId ?? transfer.id,
        { status: 'PENDING' },
        { status: 'EFFECTIVE', effectiveOn: transfer.effectiveOn, noticedBy: source },
      ),
    );
    await this.grace.takeEffect(tx, transfer);
    const nonWorking = await this.parameters.getNonWorkingDates(
      transfer.effectiveOn,
      addDays(transfer.effectiveOn, 31),
    );
    const dueOn = nthWorkingDayFrom(transfer.effectiveOn, 1, nonWorking);
    await this.devices.openReturnTasksForTransfer(tx, {
      employeeId: transfer.employeeId,
      transferId: transfer.id,
      departmentId: transfer.fromDepartmentId,
      dueOn,
    });
  }
}
