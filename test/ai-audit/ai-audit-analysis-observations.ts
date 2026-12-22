import { join } from 'node:path';
import type { AuditCall, AccessRequestFinalOutput, AccessRequestLabel } from '../../scripts/dev/score-ai-audit';
import { analysisPeopleFromFacts, isRecord, loadSidecar } from '../../scripts/dev/score-ai-audit-metadata';
import type { AnalysisContextV2, AnalysisParsedV2 } from '../../src/modules/ai-assist/ai-service/ai-contract-v2.types';
import type { ComposedAnalysisContext } from '../../src/modules/ai-assist/decision-analysis-model/analysis-context.policy';
import { postCheck } from '../../src/modules/ai-assist/decision-analysis-model/analysis-postcheck.policy';
import {
  toStoredDeterministicReadings,
  toStoredReadings,
} from '../../src/modules/ai-assist/decision-analysis-model/analysis-readings.policy';
import type { AnalysisFact, AnalysisFacts } from '../../src/modules/ai-assist/decision-analysis/analysis-facts.types';
import type { CheckedAiPayload } from '../../src/modules/ai-assist/invocation/invocation-content.json';
import { countUnexpectedCalls } from '../../scripts/dev/score-ai-audit-errors';

type BusinessKey = [requestRef: string, factCode: string, person: string | null];
type AnalysisCall = Omit<AuditCall, 'pass'>;

const FACT_CODES = new Set<string>([
  'TERM',
  'SAME_GROUP_HELD',
  'SAME_GROUP_OPEN',
  'DEPT_HAS_EQUIVALENT',
  'EQUIVALENT_ASSESSED',
  'BUDGET_AFTER',
  'RESERVE_USED',
  'TERM_CROSS_YEAR',
  'STOCK_FREE',
  'EXISTING_UNUSED',
  'DATA_MISSING',
]);

function requestFacts(
  request: AnalysisContextV2['requests'][number],
  wireFacts: AnalysisContextV2['facts'],
  metadata: unknown,
): AnalysisFacts {
  const input = isRecord(metadata) ? metadata : {};
  const list: unknown[] = Array.isArray(input.facts) ? input.facts : [];
  const lookup = new Map(wireFacts.filter((fact) => fact.requestRef === request.ref).map((fact) => [fact.id, fact]));
  const facts = list.map((raw): AnalysisFact => {
    const base = isRecord(raw) && typeof raw.id === 'string' ? lookup.get(raw.id) : undefined;
    if (
      !isRecord(raw) ||
      typeof raw.code !== 'string' ||
      !FACT_CODES.has(raw.code) ||
      (raw.id !== undefined && (!base || base.code !== raw.code))
    ) {
      throw new Error(`Invalid analysis fact for ${request.ref}`);
    }
    return {
      ...raw,
      code: raw.code as AnalysisFact['code'],
      source: typeof raw.source === 'string' ? raw.source : 'AI_AUDIT',
      label: typeof raw.label === 'string' ? raw.label : (base?.label ?? request.termLabel ?? ''),
      observedAt: typeof raw.observedAt === 'string' ? raw.observedAt : '2026-12-18',
    };
  });
  return {
    requestId: request.ref,
    stepId: typeof input.stepId === 'string' ? input.stepId : `step-${request.ref}`,
    ticketId: typeof input.ticketId === 'string' ? input.ticketId : null,
    subjectKind: input.subjectKind === 'GROUP' ? 'GROUP' : 'REQUEST',
    role: input.role === 'SPEND' || input.role === 'SPEND_ONE_STEP' ? input.role : 'NEED',
    employeeId: typeof input.employeeId === 'string' ? input.employeeId : null,
    softwareName: request.softwareName,
    planId: typeof input.planId === 'string' ? input.planId : null,
    planName: request.planName,
    businessReason: request.reason,
    replyNote: request.replyNote,
    quantity: typeof input.quantity === 'number' ? input.quantity : 1,
    facts,
    policyChecks: [],
  };
}

export function loadRunnerAnalysisContext(dir: string, id: string, wire: AnalysisContextV2): ComposedAnalysisContext {
  const sidecar = loadSidecar(join(dir, 'analysis-facts.json'), true);
  const item = Object.hasOwn(sidecar, id) ? sidecar[id] : undefined;
  if (item !== undefined && !isRecord(item)) throw new Error(`Invalid analysis facts for ${id}`);
  const refs = item ?? {};
  const facts = wire.facts.filter(({ code }) => String(code) !== 'TERM');
  const ids = new Set(facts.map(({ id: factId }) => factId));
  const sources = wire.requests.map((request) => requestFacts(request, wire.facts, refs[request.ref]));
  const factPeople = analysisPeopleFromFacts(refs, 'factPeople');
  const questionPeople = analysisPeopleFromFacts(refs, 'questionPeople');
  return {
    wire: { ...wire, facts, relationTasks: wire.relationTasks.filter(({ factId }) => ids.has(factId)) },
    sources,
    factPeople,
    questionPeople,
    groupMembers: [
      ...new Set([
        ...factPeople.values(),
        ...questionPeople.values(),
        ...sources.flatMap((source) => source.employeeId ?? []),
      ]),
    ],
    stepKinds: sources.map(({ role }) => (role === 'NEED' ? 'NEED' : 'SPEND')),
  };
}

interface StoredAnalysis {
  relations: Array<
    Omit<AccessRequestFinalOutput['relations'][number], 'requestRef' | 'person'> & {
      requestId: string;
      lineEmployeeId: string | null;
    }
  >;
  tasks: Array<Omit<AccessRequestFinalOutput['readings'][number], 'requestRef'> & { requestId: string }>;
  pairs: Array<
    Omit<AccessRequestFinalOutput['pairs'][number], 'requestRefA' | 'requestRefB'> & {
      requestIdA: string;
      requestIdB: string;
    }
  >;
  questions: Array<Omit<AccessRequestFinalOutput['questions'][number], 'requestRef'> & { requestId: string }>;
}

function storedOutput(payload: CheckedAiPayload | null): AccessRequestFinalOutput | null {
  if (!payload) return null;
  // Both storage policies emit this feature-specific shape through the generic JSON column type.
  const stored = payload as unknown as StoredAnalysis;
  return {
    relations: stored.relations.map(({ requestId, lineEmployeeId, relation, quote, factCode }) => ({
      requestRef: requestId,
      person: lineEmployeeId ?? null,
      relation,
      quote,
      factCode,
    })),
    readings: stored.tasks.map(({ requestId, purpose, quote }) => ({ requestRef: requestId, purpose, quote })),
    pairs: stored.pairs.map(({ requestIdA, requestIdB, relation, quoteA, quoteB }) => ({
      requestRefA: requestIdA,
      requestRefB: requestIdB,
      relation,
      quoteA,
      quoteB,
    })),
    questions: stored.questions.map(({ requestId, findingCode, text }) => ({
      requestRef: requestId,
      findingCode,
      text,
    })),
  };
}

function keyedRelations(context: ComposedAnalysisContext, parsed: AnalysisParsedV2 | null) {
  return context.wire.relationTasks.flatMap(({ key: taskKey, requestRef, factId }) => {
    const fact = context.wire.facts.find(({ id }) => id === factId);
    if (!fact) return [];
    const person = context.factPeople.get(factId) ?? null;
    const key: BusinessKey = [requestRef, fact.code, person];
    return [
      {
        key,
        taskKey,
        requestRef,
        factCode: fact.code,
        person,
        ...(parsed?.relations[taskKey] ?? { absent: 'MISSING_RELATION' }),
      },
    ];
  });
}

function relationIssues(
  label: AccessRequestLabel,
  raw: ReturnType<typeof keyedRelations>,
  checked: AnalysisParsedV2 | null,
  final: AccessRequestFinalOutput | null,
  receivedPayload: boolean,
) {
  const watched = raw.filter(({ taskKey }) => label.expect?.relations?.[taskKey] !== undefined);
  const rejected = checked === null && receivedPayload;
  const issues: Array<{ code: string; key?: BusinessKey; keys?: BusinessKey[]; branch?: string }> = [];
  if (rejected) issues.push({ code: 'PAYLOAD_REJECTED', keys: watched.map(({ key }) => key) });
  for (const row of watched) {
    const expected = label.expect?.relations?.[row.taskKey];
    const after = checked?.relations[row.taskKey];
    const stored = final?.relations.find(
      (item) => item.requestRef === row.requestRef && item.factCode === row.factCode && item.person === row.person,
    );
    if ('absent' in row || row.relation !== expected || (row.relation === 'CONTRADICTS' && !row.quote?.trim())) {
      issues.push({ code: 'MODEL', key: row.key });
    } else if (after && (after.relation !== expected || after.quote !== row.quote)) {
      issues.push({ code: 'BE_DOWNGRADE', key: row.key, branch: 'UNKNOWN' });
    } else if (
      after?.relation === expected &&
      stored &&
      (stored.relation !== expected || stored.quote !== after?.quote)
    ) {
      issues.push({ code: 'DETERMINISTIC_OVERRIDE', key: row.key });
    }
  }
  return issues;
}

export function observeAnalysis(
  label: AccessRequestLabel,
  context: ComposedAnalysisContext,
  parsed: AnalysisParsedV2 | null,
  call: AnalysisCall,
  useDeterministicFallback = true,
) {
  const checked = call.parseStatus === 'OK' ? postCheck(context.wire, parsed, context.factPeople) : null;
  const usable = checked !== null && Object.values(checked).some((entries) => Object.keys(entries).length > 0);
  const final = storedOutput(
    usable
      ? toStoredReadings(context, checked)
      : useDeterministicFallback
        ? toStoredDeterministicReadings(context)
        : null,
  );
  const rawRelations = keyedRelations(context, parsed);
  const issues = relationIssues(label, rawRelations, checked, final, parsed !== null);
  if (countUnexpectedCalls({ calls: [{ ...call, pass: 'single' }] }, label.errorKind)) {
    issues.unshift({ code: 'TRANSPORT' });
  }
  const missing = context.sources.some((source) =>
    source.facts.some((fact) => fact.code === 'TERM' && fact.value == null),
  );
  const harness = missing ? 'MISSING_FACT_VALUE' : undefined;
  if (harness) issues.push({ code: 'HARNESS' });
  return {
    layer1: { ...call, parsed: parsed ?? { absent: 'NO_PARSED_RESPONSE' }, relations: rawRelations },
    layer2: checked
      ? { checked, relations: keyedRelations(context, checked) }
      : { absent: parsed ? 'PAYLOAD_REJECTED' : 'NO_PARSED_RESPONSE' },
    layer3: final ?? { absent: 'NO_STORED_READINGS' },
    layer4: label,
    issues,
    final,
    usable,
    harness,
  };
}
