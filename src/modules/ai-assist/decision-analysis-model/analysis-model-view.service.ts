import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { RequestsDecisionFactsApi } from '../../requests/public/requests-decision-facts.api';
import { DecisionAnalysisModelPort, type AnalysisModelView } from '../decision-analysis/decision-analysis-model.types';
import type { AnalysisReadings } from '../decision-analysis/decision-analysis.types';
import type { AnalysisFacts } from '../decision-analysis/analysis-facts.types';
import {
  RequestAnalysisRepo,
  type NewRequestAnalysis,
  type RequestAnalysisRecord,
} from '../invocation/request-analysis.repo';
import { ANALYSIS_CONTEXT_VERSION, composeAnalysisContext, fingerprintOf } from './analysis-context.policy';
import { AnalysisRunService } from './analysis-run.service';
import { AnalysisWorkService } from './analysis-work.service';

const payload = z.object({
  tasks: z.array(z.object({ requestId: z.string(), purpose: z.enum(['STATES_TASK', 'NO_TASK']) })),
  relations: z.array(
    z.object({
      requestId: z.string(),
      factCode: z.enum(['SAME_GROUP_HELD', 'DEPT_HAS_EQUIVALENT', 'EQUIVALENT_ASSESSED', 'TERM']),
      relation: z.enum(['SILENT', 'CONTRADICTS', 'CONSISTENT']),
      quote: z.string().nullable(),
    }),
  ),
  pairs: z.array(
    z.object({
      requestIdA: z.string(),
      requestIdB: z.string(),
      quoteA: z.string().nullable(),
      quoteB: z.string().nullable(),
      relation: z.enum(['SAME', 'ONE_MISSING', 'DISTINCT']),
    }),
  ),
  questions: z.array(z.object({ requestId: z.string(), findingCode: z.string(), text: z.string() })),
});

const empty = (modelStatus: AnalysisModelView['modelStatus']): AnalysisModelView => ({
  analysisId: null,
  invocationId: null,
  modelStatus,
  simulated: false,
  readings: new Map(),
  questions: [],
  pairs: [],
});

function storedView(record: RequestAnalysisRecord, rows: readonly AnalysisFacts[]): AnalysisModelView {
  const checked = payload.safeParse(record.readings);
  const status =
    record.status === 'FAILED' || (record.status === 'DONE' && !checked.success)
      ? 'FAILED'
      : record.status === 'DONE'
        ? 'DONE'
        : 'PENDING';
  const readings = new Map<string, AnalysisReadings>();
  if (checked.success) {
    for (const row of rows) {
      const id = row.requestId;
      const pair = checked.data.pairs.find(
        (value) => (value.requestIdA === id || value.requestIdB === id) && value.relation !== 'DISTINCT',
      );
      readings.set(id, {
        reason: checked.data.tasks.find((value) => value.requestId === id)?.purpose,
        facts: checked.data.relations
          .filter((value) => value.requestId === id)
          .map((value) => ({
            factCode: value.factCode,
            relation: value.relation,
            ...(value.quote ? { quote: value.quote } : {}),
          })),
        duplicate: pair?.relation,
      });
    }
  }
  return {
    analysisId: record.id,
    invocationId: record.invocationId,
    modelStatus: status,
    simulated: record.providerMode === 'SIMULATED',
    readings,
    questions: checked.success ? checked.data.questions : [],
    pairs: checked.success ? checked.data.pairs : [],
  };
}

@Injectable()
export class AnalysisModelViewService implements DecisionAnalysisModelPort {
  constructor(
    private readonly requests: RequestsDecisionFactsApi,
    private readonly queue: AnalysisWorkService,
    private readonly repository: RequestAnalysisRepo,
    private readonly loop: AnalysisRunService,
  ) {}

  async resolve(kind: 'REQUEST' | 'TICKET' | 'GROUP', id: string, facts: readonly AnalysisFacts[]) {
    const mode = await this.queue.mode();
    if (!mode) return empty('OFF');
    const first = facts[0];
    if (!first) return empty('PENDING');
    const step = await this.requests.openAnalysisStep(first.stepId);
    if (!step) return empty('PENDING');
    const source = await this.queue.prepare(step, mode, { kind, id }, [...facts]);
    if (!source) return empty('PENDING');

    let record = await this.repository.findLive(source.work);
    if (record?.status === 'DONE' && this.isStale(record, step)) {
      await this.repository.retireStale(record.id);
      record = null;
    }
    if (!record) {
      record = await this.queue.admit(source.work);
      this.loop.wake();
    }
    return record && !this.isStale(record, step) ? storedView(record, facts) : empty('PENDING');
  }

  private isStale(record: RequestAnalysisRecord, step: { stepId: string; assignedAt: Date | null }) {
    return (
      record.errorCode === 'AI.SOURCE_STALE' ||
      record.stepId !== step.stepId ||
      (step.assignedAt !== null && step.assignedAt > record.createdAt)
    );
  }

  async resolveRequests(facts: readonly AnalysisFacts[]): Promise<ReadonlyMap<string, AnalysisModelView>> {
    const mode = await this.queue.mode();
    if (!mode || facts.length === 0) return new Map();
    const inputs: NewRequestAnalysis[] = facts.flatMap((row) => {
      if (!row.organizationId) return [];
      const context = composeAnalysisContext([row]);
      return [
        {
          organizationId: row.organizationId,
          subjectKind: row.subjectKind,
          subjectId: row.requestId,
          stepId: row.stepId,
          stepKind: row.role === 'NEED' ? 'NEED' : 'SPEND',
          providerMode: mode,
          fingerprint: fingerprintOf(context, ANALYSIS_CONTEXT_VERSION, mode),
          attempt: 1,
        },
      ];
    });
    const records = await this.repository.findLiveFor(inputs);
    const byId = new Map(records.map((row) => [row.subjectId, row]));
    const views = new Map<string, AnalysisModelView>();
    for (const row of facts) {
      const found = byId.get(row.requestId);
      const input = inputs.find((entry) => entry.subjectId === row.requestId);
      if (!input) continue;
      const record = found ?? (await this.queue.admit(input));
      views.set(
        row.requestId,
        record?.stepId === row.stepId && record.errorCode !== 'AI.SOURCE_STALE'
          ? storedView(record, [row])
          : empty('PENDING'),
      );
    }
    if (records.length !== inputs.length) this.loop.wake();
    return views;
  }
}
