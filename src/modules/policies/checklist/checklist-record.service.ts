import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type {
  ChecklistCrossCheckResult,
  ChecklistDecision,
  ChecklistSubject,
  ChecklistVerdict,
} from '../public/policy-checklist.types';
import { ChecklistRepo } from './checklist.repo';

/** Keeps one row for each subject, with the cross-check result of that request and person. */
@Injectable()
export class ChecklistRecordService {
  constructor(private readonly repo: ChecklistRepo) {}

  record(
    tx: DbTx,
    input: {
      organizationId: string;
      verdict: ChecklistVerdict;
      decision: ChecklistDecision;
      decidedByEmployeeId: string;
      decidedAt: Date;
      subjects: readonly ChecklistSubject[];
    },
    crossCheckResults: readonly ChecklistCrossCheckResult[] = [],
  ): Promise<void> {
    return this.repo.insertMany(
      tx,
      input.subjects.map((subject) => ({
        organizationId: input.organizationId,
        verdict: {
          ...input.verdict,
          answers: input.verdict.answers.map((item) => {
            const answer = { itemCode: item.itemCode, answer: item.answer, check: item.check };
            const result =
              (subject.decision ?? input.decision) === 'APPROVE' && item.crossCheck
                ? crossCheckResults.find(
                    (entry) =>
                      entry.subjectId === subject.id &&
                      entry.lineEmployeeId === (subject.lineEmployeeId ?? null) &&
                      entry.questionCode === item.itemCode,
                  )
                : undefined;
            return result
              ? {
                  ...answer,
                  systemResult: result.systemResult,
                  confirmedNote: result.confirmedNote,
                  ...(result.heldPlans === undefined ? {} : { heldPlans: result.heldPlans }),
                }
              : answer;
          }),
        },
        subject,
        decision: subject.decision ?? input.decision,
        decidedByEmployeeId: input.decidedByEmployeeId,
        decidedAt: input.decidedAt,
      })),
    );
  }

  hasConfirmedCrossCheck(
    requestId: string,
    options: { lineEmployeeIds?: readonly string[] },
    tx?: DbTx,
  ): Promise<boolean> {
    return this.repo.hasConfirmedCrossCheck(requestId, options, tx);
  }

  confirmedCrossCheckRequests(requestIds: readonly string[], tx?: DbTx): Promise<Set<string>> {
    return this.repo.confirmedCrossCheckRequests(requestIds, tx);
  }
}
