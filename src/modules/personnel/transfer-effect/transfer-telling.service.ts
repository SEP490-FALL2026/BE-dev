import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import type { SystemActor } from '../../licensing/public/licensing.types';
import { personnelAuditEvent, personnelSystemAuditEvent } from '../personnel-audit-event.mapper';
import type { HeldTransfer } from './transfer-effect.types';

/** Records the audit event when transfer revocations open (sweep or manual reopen). Notifications are sent once in `takeEffect`. */
@Injectable()
export class TransferTellingService {
  constructor(private readonly audit: AuditApi) {}

  /** Records `DEPARTMENT_TRANSFER.REVOCATION_OPENED`; sends no in-app notification. */
  async revocationOpened(
    tx: DbTx,
    held: HeldTransfer,
    done: { created: number; reasonAdded: number },
    actor: AuthenticatedPrincipal | SystemActor,
    bySubstitute = false,
  ): Promise<void> {
    const after = {
      employeeId: held.employeeId,
      tasksCreated: done.created,
      reasonsAdded: done.reasonAdded,
      ...(bySubstitute ? { bySubstitute: true } : {}),
    };
    const event =
      'kind' in actor && actor.kind === 'SYSTEM'
        ? personnelSystemAuditEvent(
            held.organizationId,
            'DEPARTMENT_TRANSFER.REVOCATION_OPENED',
            'DepartmentTransfer',
            held.id,
            actor.correlationId,
            null,
            after,
          )
        : personnelAuditEvent(
            { kind: 'USER', principal: actor as AuthenticatedPrincipal },
            held.organizationId,
            'DEPARTMENT_TRANSFER.REVOCATION_OPENED',
            'DepartmentTransfer',
            held.id,
            null,
            after,
          );
    await this.audit.record(tx, event);
  }
}
