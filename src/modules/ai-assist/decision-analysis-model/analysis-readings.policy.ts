import type { AnalysisParsedV2 } from '../ai-service/ai-contract-v2.types';
import type { CheckedAiPayload } from '../invocation/invocation-content.json';
import type { ComposedAnalysisContext } from './analysis-context.policy';

export function toStoredReadings(context: ComposedAnalysisContext, parsed: AnalysisParsedV2): CheckedAiPayload {
  const requests = new Map(context.wire.requests.map((row, at) => [row.ref, context.sources[at]]));
  const facts = new Map(context.wire.facts.map((row) => [row.id, row.code]));
  return {
    tasks: Object.entries(parsed.readings).flatMap(([ref, entry]) => {
      const source = requests.get(ref);
      return source
        ? [
            {
              ...entry,
              requestId: source.requestId,
              lineEmployeeId: source.subjectKind === 'GROUP' ? source.employeeId : null,
            },
          ]
        : [];
    }),
    relations: context.wire.relationTasks.flatMap((task) => {
      const source = requests.get(task.requestRef);
      const code = facts.get(task.factId);
      const reading = parsed.relations[task.key];
      return source && code && reading
        ? [
            {
              ...reading,
              requestId: source.requestId,
              factCode: code,
              lineEmployeeId: source.subjectKind === 'GROUP' ? source.employeeId : null,
            },
          ]
        : [];
    }),
    pairs: context.wire.pairTasks.flatMap((task) => {
      const a = requests.get(task.a);
      const b = requests.get(task.b);
      const reading = parsed.pairs[task.ref];
      return a && b && reading ? [{ ...reading, requestIdA: a.requestId, requestIdB: b.requestId }] : [];
    }),
    questions: context.wire.questionSlots.flatMap((slot) => {
      const source = requests.get(slot.requestRef);
      const text = parsed.questions[slot.slot];
      return source && text ? [{ requestId: source.requestId, findingCode: slot.findingCode, text }] : [];
    }),
  };
}
