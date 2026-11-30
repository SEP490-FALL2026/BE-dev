import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import { DecisionAnalysisFeedbackRepo } from './decision-analysis-feedback.repo';
import { DecisionAnalysisError } from './decision-analysis.errors';
import { DecisionAnalysisService } from './decision-analysis.service';

@Injectable()
export class DecisionAnalysisFeedbackService {
  constructor(
    private readonly analyses: DecisionAnalysisService,
    private readonly requests: RequestsDecisionFactsApi,
    private readonly transactions: TransactionRunner,
    private readonly feedback: DecisionAnalysisFeedbackRepo,
    private readonly audit: AuditApi,
  ) {}

  async record(
    actor: AuthenticatedPrincipal,
    requestId: string,
    input: {
      findingCode?: string;
      factCode?: string;
      verdict: 'USEFUL' | 'WRONG';
      note?: string;
    },
    employeeId?: string,
  ) {
    const { analysis } = await this.analyses.forRequest(actor, requestId, employeeId);
    const target = input.findingCode
      ? analysis.findings.some((item) => item.code === input.findingCode)
      : analysis.facts.some((item) => item.code === input.factCode);
    if (!target) throw new DecisionAnalysisError('NOT_FOUND');

    return this.transactions.run(async (tx) => {
      const steps = await this.requests.factsOf(actor.employeeId, [requestId], tx);
      const step = steps.find(
        (row) => row.stepId === analysis.stepId && (employeeId === undefined || row.employeeId === employeeId),
      );
      if (!step) throw new DecisionAnalysisError('NOT_STEP_HOLDER');
      const saved = await this.feedback.create(tx, {
        organizationId: step.organizationId,
        requestId,
        actorAppUserId: actor.appUserId,
        verdict: input.verdict,
        findingCode: input.findingCode ?? null,
        factCode: input.factCode ?? null,
        note: input.note ?? null,
      });
      await this.audit.record(tx, {
        action: 'AI_FEEDBACK.RECORDED',
        organizationId: step.organizationId,
        actorKind: 'USER',
        actorAppUserId: actor.appUserId,
        actorRoles: actor.roles,
        resourceType: 'DecisionAnalysisFeedback',
        resourceId: saved.id,
        correlationId: actor.sessionId,
        after: {
          requestId,
          verdict: input.verdict,
          ...(employeeId ? { lineEmployeeId: employeeId } : {}),
          findingCode: input.findingCode ?? null,
          factCode: input.factCode ?? null,
        },
      });
      return { feedbackId: saved.id };
    });
  }
}
