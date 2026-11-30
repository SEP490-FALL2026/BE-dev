import {
  analysisParsedV2Schema,
  type AnalysisContextV2,
  type AnalysisParsedV2,
} from '../ai-service/ai-contract-v2.types';
import { fold, stripMarks } from '../invocation/text-fold.policy';

function exactKeys(entries: object, keys: readonly string[]): boolean {
  return Object.keys(entries).length === keys.length && keys.every((key) => Object.hasOwn(entries, key));
}

function isSubstring(quote: string | null, reason: string): boolean {
  return quote !== null && fold(quote, true).trim() !== '' && fold(reason, true).includes(fold(quote, true).trim());
}

function allowedQuestion(value: string): boolean {
  const text = value.trim();
  const normalized = stripMarks(fold(text, true));
  return (
    [...text].length <= 200 &&
    text.endsWith('?') &&
    !/\p{N}/u.test(text) &&
    !/(?:https?:|www\.|\b[\w-]+\.(?:com|net|org|vn)\b)/iu.test(normalized) &&
    !/\b(?:phe duyet|chap thuan|tu choi|chac chan|khang dinh|approve|reject|deny|definitely|must)\b/u.test(normalized)
  );
}

function correctedRelation(
  value: AnalysisParsedV2['relations'][string],
  reason: string,
  label: string,
  held: boolean,
): AnalysisParsedV2['relations'][string] | null {
  if (value.relation === 'SILENT' && held && isSubstring(label, reason)) {
    return { relation: 'CONSISTENT', quote: label };
  }
  if (value.quote === null) return value.relation === 'SILENT' ? value : null;
  return isSubstring(value.quote, reason) ? value : null;
}

function checkedPairs(context: AnalysisContextV2, parsed: AnalysisParsedV2, reasons: ReadonlyMap<string, string>) {
  const result: AnalysisParsedV2['pairs'] = {};
  for (const task of context.pairTasks) {
    const entry = parsed.pairs[task.ref];
    const left = reasons.get(task.a) ?? '';
    const right = reasons.get(task.b) ?? '';
    const quoteA = isSubstring(entry.quoteA, left);
    const quoteB = isSubstring(entry.quoteB, right);
    if (entry.relation === 'DISTINCT' && (!quoteA || !quoteB)) continue;
    if ((entry.quoteA !== null && !quoteA) || (entry.quoteB !== null && !quoteB)) continue;
    result[task.ref] = entry;
  }
  return result;
}

function hasWrongKeys(context: AnalysisContextV2, parsed: AnalysisParsedV2): boolean {
  return (
    !exactKeys(
      parsed.readings,
      context.requests.map((item) => item.ref),
    ) ||
    !exactKeys(
      parsed.relations,
      context.relationTasks.map((item) => item.key),
    ) ||
    !exactKeys(
      parsed.pairs,
      context.pairTasks.map((item) => item.ref),
    ) ||
    !exactKeys(
      parsed.questions,
      context.questionSlots.map((item) => item.slot),
    )
  );
}

export function postCheck(context: AnalysisContextV2, result: unknown): AnalysisParsedV2 | null {
  const validated = analysisParsedV2Schema.safeParse(result);
  if (!validated.success) return null;
  const parsed = validated.data;
  if (hasWrongKeys(context, parsed)) return null;

  const reasons = new Map(context.requests.map((item) => [item.ref, item.reason]));
  const readings: AnalysisParsedV2['readings'] = {};
  const relations: AnalysisParsedV2['relations'] = {};
  for (const { ref, reason } of context.requests) {
    const item = parsed.readings[ref];
    if (item.quote === null ? item.purpose === 'NO_TASK' : isSubstring(item.quote, reason)) readings[ref] = item;
  }
  for (const task of context.relationTasks) {
    const fact = context.facts.find((entry) => entry.id === task.factId);
    if (!fact) continue;
    const checked = correctedRelation(
      parsed.relations[task.key],
      reasons.get(task.requestRef) ?? '',
      fact.label,
      fact.code === 'SAME_GROUP_HELD',
    );
    if (checked) relations[task.key] = checked;
  }
  const questions = Object.fromEntries(Object.entries(parsed.questions).filter(([, value]) => allowedQuestion(value)));
  return { readings, relations, pairs: checkedPairs(context, parsed, reasons), questions };
}
