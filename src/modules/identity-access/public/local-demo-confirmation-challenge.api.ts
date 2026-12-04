import { Injectable } from '@nestjs/common';
import { ConfirmationChallengeRepo } from '../confirmation/confirmation-challenge.repo';

/** Seed-only facade to resolve a confirmation challenge's outbox row id without touching Prisma outside `identity-access`. */
@Injectable()
export class LocalDemoConfirmationChallengeApi {
  constructor(private readonly challenges: ConfirmationChallengeRepo) {}

  findOutboxId(challengeId: string): Promise<string | null> {
    return this.challenges.findOutboxId(challengeId);
  }
}
