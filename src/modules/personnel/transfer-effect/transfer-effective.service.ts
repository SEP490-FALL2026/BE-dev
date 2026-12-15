import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { AuditApi } from '../../audit/public/audit.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { PersonnelNotifier } from '../event-notice/personnel-notifier.service';
import { ItHandoverMilestoneService } from '../it-handover/it-handover-milestone.service';
import { personnelSystemAuditEvent } from '../personnel-audit-event.mapper';
import { TransferEffectsService } from './transfer-effects.service';
import { TransferEffectRepo } from './transfer-effect.repo';
import type { EffectiveTransferFacts, TransferTookEffect } from './transfer-effect.types';

/**
 * The day a transfer takes effect (called once inside `TransferSettlementService.record` after atomic `settle*`):
 * closes open paid requests of the old department, releases commitments held for old rights ({@link TransferEffectsService}),
 * keeps `snapshot_before` (always non-null, with `rights: []` when none), writes audit `DEPARTMENT_TRANSFER.TOOK_EFFECT`,
 * and sends the single `TRANSFER_RIGHTS_REVOKING` notice to the mover, both department heads, and IT Admins of both departments.
 */
@Injectable()
export class TransferEffectiveService {
  constructor(
    private readonly effects: TransferEffectsService,
    private readonly repo: TransferEffectRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
    private readonly notifier: PersonnelNotifier,
    private readonly handovers: ItHandoverMilestoneService,
  ) {}

  /** Applies effective-day effects and returns summary counts, or null when snapshot was already kept. */
  async takeEffect(
    tx: DbTx,
    transfer: EffectiveTransferFacts,
    now: Date = new Date(),
  ): Promise<TransferTookEffect | null> {
    const today = await this.organizationReads.businessToday(now, tx);
    const { snapshot, grantsCancelled } = await this.effects.apply(tx, transfer, today, now);
    if (!(await this.repo.keepSnapshot(tx, transfer.id, snapshot))) return null;
    await this.audit.record(
      tx,
      personnelSystemAuditEvent(
        transfer.organizationId,
        'DEPARTMENT_TRANSFER.TOOK_EFFECT',
        'DepartmentTransfer',
        transfer.id,
        `transfer-effect:${transfer.id}`,
        null,
        {
          rights: snapshot.rights.length,
          requestsCancelled: snapshot.requestsCancelled,
          grantsCancelled,
          requestsToCheck: snapshot.requestsToCheck,
        },
      ),
    );
    await this.notifier.transferRightsRevoking(tx, {
      organizationId: transfer.organizationId,
      transferId: transfer.id,
      employeeId: transfer.employeeId,
      fromDepartmentId: transfer.fromDepartmentId,
      toDepartmentId: transfer.toDepartmentId,
      rightCount: snapshot.rights.length,
      dueOn: transfer.effectiveOn,
    });
    // A moved IT Admin who still answers for something in the catalog: the Super Admin is told, the transfer is not held back (`R-26`).
    await this.handovers.reached(tx, {
      organizationId: transfer.organizationId,
      source: { kind: 'DEPARTMENT_TRANSFER', id: transfer.id },
      employeeId: transfer.employeeId,
      dueOn: transfer.effectiveOn,
    });

    return {
      rightCount: snapshot.rights.length,
      requestsCancelled: snapshot.requestsCancelled,
      requestsToCheck: snapshot.requestsToCheck,
    };
  }
}
