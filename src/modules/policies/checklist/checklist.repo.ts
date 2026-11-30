import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { policyContentJson, type PolicyContent } from '../library/library.json';
import type { ChecklistDecision, ChecklistSubject, ChecklistVerdict } from '../public/policy-checklist.types';
import { checklistAnswersJson } from './checklist.json';

/** The version in force of a policy: the highest published one. */
export interface VersionInForce {
  policyCode: string;
  policyVersionId: string;
  versionNumber: number;
  content: PolicyContent;
}

export interface NewDecisionChecklist {
  organizationId: string;
  verdict: ChecklistVerdict;
  subject: ChecklistSubject;
  decision: ChecklistDecision;
  decidedByEmployeeId: string;
  decidedAt: Date;
}

/** The versions in force that the questions are read from, and the rows of answers added to `decision_checklists`. */
@Injectable()
export class ChecklistRepo {
  constructor(private readonly prisma: PrismaService) {}

  /** Both steps are read once; a need confirmation of a person refused at spend never flags the request. */
  async confirmedCrossCheckRequests(requestIds: readonly string[], tx?: DbTx): Promise<Set<string>> {
    if (requestIds.length === 0) return new Set();
    const rows = await (tx ?? this.prisma).decisionChecklist.findMany({
      where: { subjectKind: 'ACCESS_REQUEST', subjectId: { in: [...requestIds] }, stepCode: { in: ['1.2', '1.7'] } },
      orderBy: [{ decidedAt: 'desc' }, { id: 'desc' }],
      distinct: ['subjectId', 'lineEmployeeId', 'stepCode'],
      select: { subjectId: true, lineEmployeeId: true, stepCode: true, decision: true, answers: true },
    });
    const key = (row: (typeof rows)[number]) => `${row.subjectId}:${row.lineEmployeeId ?? ''}`;
    const approved = new Set(rows.filter((row) => row.stepCode === '1.7' && row.decision === 'APPROVE').map(key));
    const confirmed = rows.filter(
      (row) =>
        row.decision === 'APPROVE' &&
        approved.has(key(row)) &&
        checklistAnswersJson
          .decode(row.answers)
          .some(
            (item) =>
              item.itemCode === `${row.stepCode}-08` &&
              item.check === 'PERSON' &&
              item.answer === 'YES' &&
              item.systemResult === 'FAIL' &&
              item.confirmedNote !== undefined,
          ),
    );

    return new Set(confirmed.map((row) => row.subjectId));
  }

  /** Each selected line contributes only its latest successful need approval. Null notes still mean confirmed. */
  async hasConfirmedCrossCheck(
    requestId: string,
    options: { lineEmployeeIds?: readonly string[] },
    tx?: DbTx,
  ): Promise<boolean> {
    if (options.lineEmployeeIds?.length === 0) return false;
    const rows = await (tx ?? this.prisma).decisionChecklist.findMany({
      where: {
        subjectKind: 'ACCESS_REQUEST',
        subjectId: requestId,
        stepCode: '1.2',
        decision: 'APPROVE',
        ...(options.lineEmployeeIds ? { lineEmployeeId: { in: [...options.lineEmployeeIds] } } : {}),
      },
      orderBy: [{ decidedAt: 'desc' }, { id: 'desc' }],
      distinct: ['lineEmployeeId'],
      select: { answers: true },
    });
    const answers = rows.flatMap((row) => checklistAnswersJson.decode(row.answers));
    return answers.some(
      (item) =>
        item.itemCode === '1.2-08' &&
        item.check === 'PERSON' &&
        item.answer === 'YES' &&
        item.systemResult === 'FAIL' &&
        item.confirmedNote !== undefined,
    );
  }

  /** The version in force of every policy of the organization. */
  async versionsInForce(tx: DbTx, organizationId: string): Promise<VersionInForce[]> {
    const rows = await tx.policyVersion.findMany({
      where: { organizationId, versionNumber: { not: null } },
      orderBy: [{ policyId: 'asc' }, { versionNumber: 'desc' }],
      distinct: ['policyId'],
      select: { id: true, versionNumber: true, content: true, policy: { select: { code: true } } },
    });

    return rows.map((row) => ({
      policyCode: row.policy.code,
      policyVersionId: row.id,
      versionNumber: row.versionNumber ?? 0,
      content: policyContentJson.decode(row.content),
    }));
  }

  /** Appends each subject's answers in the transaction of its decision. */
  async insertMany(tx: DbTx, rows: readonly NewDecisionChecklist[]): Promise<void> {
    if (rows.length === 0) return;
    await tx.decisionChecklist.createMany({
      data: rows.map((row) => ({
        organizationId: row.organizationId,
        policyVersionId: row.verdict.policyVersionId,
        stepCode: row.verdict.stepCode,
        subjectKind: row.subject.kind,
        subjectId: row.subject.id,
        lineEmployeeId: row.subject.lineEmployeeId ?? null,
        decidedByEmployeeId: row.decidedByEmployeeId,
        decision: row.decision,
        answers: checklistAnswersJson.encode(row.verdict.answers),
        hasNo: row.verdict.hasNo,
        decidedAt: row.decidedAt,
      })),
    });
  }
}
