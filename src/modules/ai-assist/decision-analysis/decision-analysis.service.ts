import { Injectable, Optional } from '@nestjs/common';
import { pageOf } from '../../../core/application/pagination';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import { DecisionAnalysisReadRepo } from './decision-analysis-read.repo';
import { DecisionAnalysisModelPort, type AnalysisModelView } from './decision-analysis-model.types';
import { DecisionAnalysisError } from './decision-analysis.errors';
import { AnalysisFactsService } from './facts/analysis-facts.service';
import type { AnalysisFacts } from './analysis-facts.types';
import { levelOfItems, ruleAnalysisOf } from './rules/analysis-rules.policy';
import type { AnalysisLevel } from './decision-analysis.types';

export const ANALYSIS_LIST_LIMIT = 200;
const FACT_LIMIT = 24;

type ModelState = {
  analysisId: string | null;
  invocationId: string | null;
  modelStatus: 'OFF' | 'PENDING' | 'DONE' | 'FAILED';
  simulated: boolean;
};
type ListQuery = { page: number; pageSize: number; levels?: readonly AnalysisLevel[] };

function stepKindOf(row: AnalysisFacts) {
  return row.role === 'NEED' ? ('NEED' as const) : ('SPEND' as const);
}

function policyOf(row: AnalysisFacts) {
  const checks = row.policyChecks.map((item) => ({
    questionCode: item.questionCode,
    result: item.systemResult,
    factCode: item.factCode,
  }));
  return {
    checks,
    passed: checks.filter((item) => item.result === 'PASS').length,
    total: checks.filter((item) => item.result !== 'SYSTEM_CHECKED').length,
  };
}

function analysisOf(row: AnalysisFacts, model: ModelState | AnalysisModelView) {
  const policy = policyOf(row);
  const readings = 'readings' in model ? (model.readings.get(row.requestId) ?? null) : null;
  const { level, findings: found, questions } = ruleAnalysisOf(row, readings);
  const facts = row.facts.slice(0, FACT_LIMIT).map((entry) => ({
    code: entry.code,
    label: entry.label,
    sourceKind: entry.source,
    sourceRoute: null,
    computedAt: entry.observedAt,
  }));
  return {
    analysisId: model.analysisId,
    invocationId: model.invocationId,
    modelStatus: model.modelStatus,
    simulated: model.simulated,
    requestId: row.requestId,
    stepId: row.stepId,
    stepKind: stepKindOf(row),
    level,
    provisional: model.modelStatus !== 'DONE',
    sourcesChecked: { done: facts.filter((entry) => entry.code !== 'DATA_MISSING').length, total: facts.length },
    policyChecks: policy.checks,
    policyPassed: { passed: policy.passed, total: policy.total },
    findings: found,
    facts,
    questions: questions.map((entry) => {
      const suggestion =
        'questions' in model
          ? model.questions.find((item) => item.requestId === row.requestId && item.findingCode === entry.findingCode)
          : undefined;
      return { findingCode: entry.findingCode, text: suggestion?.text ?? entry.text, byModel: Boolean(suggestion) };
    }),
  };
}

function listItemOf(row: AnalysisFacts, model?: AnalysisModelView) {
  const policy = policyOf(row);
  const { level, findings: found } = ruleAnalysisOf(row, model?.readings.get(row.requestId) ?? null);
  const main = found[0];
  return {
    requestId: row.requestId,
    employeeId: null,
    stepKind: stepKindOf(row),
    ticketRef: row.ticketId,
    level,
    provisional: model?.modelStatus !== 'DONE',
    mainFinding: main ? { code: main.code, label: main.sentence } : null,
    policyPassed: { passed: policy.passed, total: policy.total },
  };
}

@Injectable()
export class DecisionAnalysisService {
  constructor(
    private readonly facts: AnalysisFactsService,
    private readonly requests: RequestsDecisionFactsApi,
    private readonly parameters: OperatingParametersApi,
    private readonly analyses: DecisionAnalysisReadRepo,
    @Optional() private readonly model?: DecisionAnalysisModelPort,
  ) {}

  async forRequest(actor: AuthenticatedPrincipal, id: string) {
    const [row] = await this.facts.collect(actor, [id]);
    if (!row)
      throw new DecisionAnalysisError((await this.requests.requestExists(id)) ? 'NOT_STEP_HOLDER' : 'NOT_FOUND');
    if (row.subjectKind === 'GROUP') throw new DecisionAnalysisError('EMPLOYEE_REQUIRED');
    return { analysis: analysisOf(row, await this.resolveModel('REQUEST', id, [row])) };
  }

  async forTicket(actor: AuthenticatedPrincipal, id: string) {
    const requestIds = await this.requests.ticketRequestIds(id);
    if (requestIds === null) throw new DecisionAnalysisError('NOT_FOUND');
    const rows = await this.facts.collect(actor, requestIds);
    if (rows.length === 0) throw new DecisionAnalysisError('NOT_STEP_HOLDER');
    const model = await this.resolveModel('TICKET', id, rows);
    const sections = rows.map((row) => analysisOf(row, model));
    return {
      analysis: {
        analysisId: model.analysisId,
        invocationId: model.invocationId,
        modelStatus: model.modelStatus,
        simulated: model.simulated,
        ticketId: id,
        level: levelOfItems(sections),
        provisional: model.modelStatus !== 'DONE',
        sourcesChecked: {
          done: sections.reduce((sum, entry) => sum + entry.sourcesChecked.done, 0),
          total: sections.reduce((sum, entry) => sum + entry.sourcesChecked.total, 0),
        },
        policyPassed: {
          passed: sections.reduce((sum, entry) => sum + entry.policyPassed.passed, 0),
          total: sections.reduce((sum, entry) => sum + entry.policyPassed.total, 0),
        },
        policyChecks: sections.flatMap((row) =>
          row.policyChecks.map((entry) => ({ ...entry, requestId: row.requestId })),
        ),
        findings: sections
          .flatMap((row) => row.findings.map((entry) => ({ ...entry, requestId: row.requestId })))
          .slice(0, 5),
        facts: sections
          .flatMap((row) => row.facts.map((entry) => ({ ...entry, requestId: row.requestId })))
          .slice(0, FACT_LIMIT),
        questions: sections
          .flatMap((row) => row.questions.map((entry) => ({ ...entry, requestId: row.requestId })))
          .slice(0, 2),
        pairs: 'pairs' in model ? model.pairs : [],
      },
    };
  }

  async list(actor: AuthenticatedPrincipal, query: ListQuery) {
    const filtering = Boolean(query.levels?.length);
    const skip = (query.page - 1) * query.pageSize;
    const source = await this.requests.openStepsPage(
      actor.employeeId,
      filtering ? 0 : skip,
      filtering ? ANALYSIS_LIST_LIMIT : query.pageSize,
    );
    const rows = await this.facts.collect(
      actor,
      source.items.map((item) => item.requestId),
    );
    const models = await this.model?.resolveRequests(rows);
    const items = rows.map((row) => listItemOf(row, models?.get(row.requestId)));
    if (!filtering) return { ...pageOf(items, source.total, query.page, query.pageSize), truncated: false };
    const filtered = items.filter((item) => query.levels?.includes(item.level));
    return {
      ...pageOf(filtered.slice(skip, skip + query.pageSize), filtered.length, query.page, query.pageSize),
      truncated: source.total > ANALYSIS_LIST_LIMIT,
    };
  }

  private resolveModel(kind: 'REQUEST' | 'TICKET', id: string, rows: AnalysisFacts[]) {
    return (
      this.model?.resolve(kind, id, rows) ??
      this.modelOf(
        kind,
        id,
        rows.map((row) => row.stepId),
      )
    );
  }

  private async modelOf(
    kind: 'REQUEST' | 'TICKET' | 'GROUP',
    id: string,
    stepIds: readonly string[],
  ): Promise<ModelState> {
    const [global, feature] = await Promise.all([
      this.parameters.getValue('AI_ENABLED'),
      this.parameters.getValue('AI_APPROVER_ASSIST_ENABLED'),
    ]);
    if (global !== 'ON' || feature !== 'ON') {
      return { analysisId: null, invocationId: null, modelStatus: 'OFF', simulated: false };
    }
    const configured = await this.parameters.getValue('AI_PROVIDER_MODE');
    const provider = configured === 'MODEL' ? 'MODEL' : 'SIMULATED';
    const record = await this.analyses.current(kind, id, stepIds, provider);
    const status = record?.status;
    return {
      analysisId: record?.id ?? null,
      invocationId: record?.invocationId ?? null,
      modelStatus: status === 'DONE' || status === 'FAILED' ? status : 'PENDING',
      simulated: record?.providerMode === 'SIMULATED',
    };
  }
}
