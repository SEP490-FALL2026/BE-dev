import { Injectable, OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { RevocationListeners, type RevocationEvent } from '../../licensing/public/licensing.extension-points';
import { TransferClosureService } from './transfer-closure.service';
import { TransferEffectRepo } from './transfer-effect.repo';

/** The name the transfers take among the listeners of a revocation. */
const TRANSFER_CLOSURE_LISTENER = 'personnel.transfer-closure';

/**
 * Closes an effective transfer when a revocation task of the moved employee completes (`RevocationListeners`, `AFTER_WORK`, `COMPLETED`).
 * Takes the transfer `FOR UPDATE SKIP LOCKED` so completion never waits on another command; the hourly sweep closes it otherwise.
 */
@Injectable()
export class TransferClosureListener implements OnModuleInit {
  /** The extension points this class registers with (gate extension-wiring, R1). */
  static readonly binds = [RevocationListeners] as const;

  constructor(
    private readonly revocation: RevocationListeners,
    private readonly graces: TransferEffectRepo,
    private readonly closing: TransferClosureService,
  ) {}

  onModuleInit(): void {
    this.revocation.add(TRANSFER_CLOSURE_LISTENER, (tx, event) => this.revoked(tx, event));
  }

  private async revoked(tx: DbTx, event: RevocationEvent): Promise<void> {
    if (event.moment !== 'AFTER_WORK' || event.task.status !== 'COMPLETED') return;
    const held = await this.graces.lockUnclosedOf(tx, event.task.employeeId, { skipLocked: true });
    if (held) await this.closing.closeIfDue(tx, held, event.now);
  }
}
