import { Inject, Injectable } from '@nestjs/common';
import {
  CONFIRMATION_CODE_STORE,
  type ConfirmationCodeStore,
} from '../../../infrastructure/confirmation-code/confirmation-code-store.port';

/** Seed-only facade to resolve a confirmation challenge's outbox row id from the confirmation code store. */
@Injectable()
export class LocalDemoConfirmationChallengeApi {
  constructor(@Inject(CONFIRMATION_CODE_STORE) private readonly store: ConfirmationCodeStore) {}

  findOutboxId(challengeId: string): Promise<string | null> {
    return this.store.findOutboxId(challengeId);
  }
}
