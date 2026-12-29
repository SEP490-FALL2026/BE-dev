import type { AnalysisParsedV2 } from '../ai-service/ai-contract-v2.types';
import type { CheckedAiPayload } from '../invocation/invocation-content.json';
import type { ComposedAnalysisContext } from './analysis-context.policy';
import { heldToolReadingOf } from '../decision-analysis/analysis-held-tool.policy';
import { withoutInstructions } from '../decision-analysis/analysis-instruction.policy';
import { termReadingOf } from '../decision-analysis/analysis-term.policy';

function inOriginalText(quote: string | null, reason: string, replyNote: string | null = null): boolean {
  if (quote === null) return true;
  if (quote.trim() === '') return false;
  return reason.includes(quote) || (replyNote !== null && replyNote.includes(quote));
}

function deterministicRelations(context: ComposedAnalysisContext) {
  return context.sources.flatMap((source) => {
    const cleaned = { ...source, businessReason: withoutInstructions(source.businessReason) };
    const rawTerm = termReadingOf(cleaned);
    const term =
      rawTerm && !inOriginalText(rawTerm.quote, source.businessReason)
        ? { relation: 'SILENT' as const, quote: null }
        : rawTerm;
    const rawHeld = heldToolReadingOf(cleaned);
    const held = rawHeld && inOriginalText(rawHeld.quote, source.businessReason) ? rawHeld : null;
    const owner = {
      requestId: source.requestId,
      lineEmployeeId: source.subjectKind === 'GROUP' ? source.employeeId : null,
    };
    return [
      ...(term ? [{ ...term, ...owner, factCode: 'TERM' }] : []),
      ...(held ? [{ ...held, ...owner, deterministic: true }] : []),
    ];
  });
}

export function toStoredDeterministicReadings(context: ComposedAnalysisContext): CheckedAiPayload | null {
  const relations = deterministicRelations(context);
  return relations.length > 0 ? { tasks: [], relations, pairs: [], questions: [] } : null;
}

const relationKey = (requestId: string, lineEmployeeId: string | null, factCode: string): string =>
  `${requestId}\0${lineEmployeeId ?? ''}\0${factCode}`;

function storedRelationsOf(
  context: ComposedAnalysisContext,
  parsed: AnalysisParsedV2,
  requests: ReadonlyMap<string, ComposedAnalysisContext['sources'][number]>,
  facts: ReadonlyMap<string, string>,
  deterministic: ReturnType<typeof deterministicRelations>,
): CheckedAiPayload['relations'] {
  const candidates = context.wire.relationTasks.flatMap((task) => {
    const source = requests.get(task.requestRef);
    const code = facts.get(task.factId);
    const reading = parsed.relations[task.key];
    if (!source || !code || !reading) return [];
    const owner = context.factPeople.get(task.factId) ?? null;
    const valid =
      reading.relation === 'SILENT' ||
      (reading.quote !== null && inOriginalText(reading.quote, source.businessReason, source.replyNote));
    const stored = valid ? reading : { relation: 'SILENT' as const, quote: null };
    return [
      {
        key: relationKey(source.requestId, owner, code),
        requestId: source.requestId,
        factCode: code,
        lineEmployeeId: owner,
        validConsistent: reading.relation === 'CONSISTENT' && valid,
        stored,
      },
    ];
  });
  const suppressedDetKeys = new Set(
    deterministic
      .filter((entry) => entry.factCode === 'SAME_GROUP_HELD' && entry.relation === 'CONTRADICTS')
      .map((entry) => relationKey(entry.requestId, entry.lineEmployeeId, entry.factCode))
      .filter((key) => candidates.some((c) => c.key === key && c.validConsistent)),
  );
  const activeDet = deterministic.filter(
    (entry) => !suppressedDetKeys.has(relationKey(entry.requestId, entry.lineEmployeeId, entry.factCode)),
  );
  const activeDetKeys = new Set(
    activeDet.map((entry) => relationKey(entry.requestId, entry.lineEmployeeId, entry.factCode)),
  );
  return [
    ...candidates.flatMap((c) => {
      if (activeDetKeys.has(c.key)) return [];
      const finalReading =
        suppressedDetKeys.has(c.key) && c.validConsistent ? { relation: 'SILENT' as const, quote: null } : c.stored;
      return [{ ...finalReading, requestId: c.requestId, factCode: c.factCode, lineEmployeeId: c.lineEmployeeId }];
    }),
    ...activeDet,
  ];
}

export function toStoredReadings(context: ComposedAnalysisContext, parsed: AnalysisParsedV2): CheckedAiPayload {
  const requests = new Map(context.wire.requests.map((row, at) => [row.ref, context.sources[at]]));
  const facts = new Map(context.wire.facts.map((row) => [row.id, row.code]));
  const deterministic = deterministicRelations(context);
  return {
    tasks: Object.entries(parsed.readings).flatMap(([ref, entry]) => {
      const source = requests.get(ref);
      if (!source || !inOriginalText(entry.quote, source.businessReason)) return [];
      const people = source.subjectKind === 'GROUP' ? context.groupMembers : [null];
      return people.map((lineEmployeeId) => ({ ...entry, requestId: source.requestId, lineEmployeeId }));
    }),
    relations: storedRelationsOf(context, parsed, requests, facts, deterministic),
    pairs: context.wire.pairTasks.flatMap((task) => {
      const a = requests.get(task.a);
      const b = requests.get(task.b);
      const reading = parsed.pairs[task.ref];
      if (!a || !b || !reading) return [];
      if (!inOriginalText(reading.quoteA, a.businessReason) || !inOriginalText(reading.quoteB, b.businessReason)) {
        return [];
      }
      return [{ ...reading, requestIdA: a.requestId, requestIdB: b.requestId }];
    }),
    questions: context.wire.questionSlots.flatMap((slot) => {
      const source = requests.get(slot.requestRef);
      const text = parsed.questions[slot.slot];
      return source && text
        ? [
            {
              requestId: source.requestId,
              findingCode: slot.findingCode,
              text,
              lineEmployeeId: context.questionPeople.get(slot.slot) ?? null,
            },
          ]
        : [];
    }),
  };
}
