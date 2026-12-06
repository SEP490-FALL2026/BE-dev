import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';

@Injectable()
export class DecisionAnalysisFeedbackRepo {
  create(
    tx: DbTx,
    input: {
      organizationId: string;
      requestId: string;
      actorAppUserId: string;
      verdict: 'USEFUL' | 'WRONG';
      findingCode: string | null;
      factCode: string | null;
      note: string | null;
    },
  ) {
    return tx.decisionAnalysisFeedback.create({ data: input, select: { id: true } });
  }
}
