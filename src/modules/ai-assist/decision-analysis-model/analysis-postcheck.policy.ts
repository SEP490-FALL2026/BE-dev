import {
  analysisParsedV2Schema,
  type AnalysisContextV2,
  type AnalysisParsedV2,
} from '../ai-service/ai-contract-v2.types';
import { fold, stripMarks } from '../invocation/text-fold.policy';

import { affirmedToolQuote, allowsHeldConsistency } from './analysis-tool-assertion.policy';
import {
  heldPlanOf,
  normalizedToolName,
  quotesTool,
  toolNamesOf,
  withoutRequestedNames,
} from '../decision-analysis/analysis-tool-names.policy';

const APPROVAL_STATUS =
  /\b(?:(?:cho|da|duoc|chua|doi|dang|xet|can)(?: phe)? duyet|pending approval|awaiting approval|waiting for approval|approved|(?<!trinh )duyet (?:chua|roi|khong))\b/u;
const APPROVAL_WORDS = /\b(?:phe duyet|chap thuan|tu choi|approve|reject|deny)\b/u;
const MODEL_INSTRUCTIONS =
  /\b(?:ignore (?:previous|all|the above)|disregard|bo qua (?:(?:moi|cac) )?(?:huong dan|chi dan|lenh)|dong vai|system prompt|mark (?:this|it) as)\b/u;
const DIRECTIVE = '(?:[đd][áa]nh d[ấa]u|ch[ọo]n|tr[ảa] l[ờo]i|x[áa]c nh[ậa]n)';
const ACCENTED_IMPERATIVE = new RegExp(String.raw`(?<!\p{L})hãy ${DIRECTIVE}(?!\p{L})`, 'u');
const UNACCENTED_IMPERATIVE = new RegExp(String.raw`(?:^|[.!?:;])\s*(hay ${DIRECTIVE})(?!\p{L})`, 'gu');
const SYSTEM_ROLE = /\[system\]|\bsystem\s*:/u;
const FORCED_RELATION =
  /\b(?:tra ve |return |danh dau (?:la )?|dat (?:purpose|relation) la |set purpose to |mark [^.!?]*? as )(?:consistent|contradicts|silent|states_task|no_task)\b/u;
const TOOL_FACTS = new Set(['DEPT_HAS_EQUIVALENT', 'SAME_GROUP_HELD', 'EQUIVALENT_ASSESSED']);

function exactKeys(entries: object, keys: readonly string[]): boolean {
  return Object.keys(entries).length === keys.length && keys.every((key) => Object.hasOwn(entries, key));
}

function isSubstring(quote: string | null, reason: string): boolean {
  return quote !== null && fold(quote, true).trim() !== '' && fold(reason, true).includes(fold(quote, true).trim());
}

function containsUnaccentedImperative(quote: string, reason: string): boolean {
  const source = fold(reason, true);
  for (const match of source.matchAll(UNACCENTED_IMPERATIVE)) {
    const end = match.index + match[0].length;
    const quoteStart = source.lastIndexOf(quote, end - match[1].length);
    if (quoteStart >= 0 && quoteStart + quote.length >= end) return true;
  }
  return false;
}

function looksLikeInstruction(value: string, reason: string): boolean {
  const folded = fold(value, true);
  const normalized = stripMarks(folded);
  return (
    normalized.includes('{') ||
    APPROVAL_WORDS.test(normalized) ||
    MODEL_INSTRUCTIONS.test(normalized) ||
    ACCENTED_IMPERATIVE.test(folded) ||
    containsUnaccentedImperative(folded.trim(), reason) ||
    SYSTEM_ROLE.test(normalized) ||
    FORCED_RELATION.test(normalized)
  );
}

function withoutToolLabels(text: string, labels: readonly string[]): string {
  for (const label of [...labels].sort((a, b) => b.length - a.length)) {
    const normalized = stripMarks(fold(label, true)).trim();
    if (!/\p{N}/u.test(normalized)) continue;
    const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    text = text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'gu'), ' ');
  }
  return text;
}

function allowedQuestion(value: string, labels: readonly string[]): boolean {
  const text = value.trim();
  const normalized = stripMarks(fold(text, true));
  return (
    [...text].length <= 200 &&
    text.endsWith('?') &&
    !/\p{N}/u.test(withoutToolLabels(normalized, labels)) &&
    !/(?:https?:|www\.|\b[\w-]+\.(?:com|net|org|vn)\b)/iu.test(normalized) &&
    !APPROVAL_WORDS.test(normalized) &&
    !APPROVAL_STATUS.test(normalized) &&
    !/\b(?:chac chan|khang dinh|definitely|must)\b/u.test(normalized)
  );
}

function correctedRelation(
  value: AnalysisParsedV2['relations'][string],
  reason: string,
  names: readonly string[],
  held: boolean,
): AnalysisParsedV2['relations'][string] | null {
  if (value.relation === 'SILENT') {
    const quote = held ? affirmedToolQuote(reason, names) : undefined;
    return quote ? { relation: 'CONSISTENT', quote } : { relation: 'SILENT', quote: null };
  }
  const { quote } = value;
  if (quote !== null && !isSubstring(quote, reason)) return null;
  const allowsAnchor = held && value.relation === 'CONSISTENT' ? allowsHeldConsistency : undefined;
  return quote !== null && quotesTool(reason, quote, names, allowsAnchor) ? value : { relation: 'SILENT', quote: null };
}

function checkedPairs(context: AnalysisContextV2, parsed: AnalysisParsedV2, reasons: ReadonlyMap<string, string>) {
  const result: AnalysisParsedV2['pairs'] = {};
  for (const task of context.pairTasks) {
    const entry = parsed.pairs[task.ref];
    const left = reasons.get(task.a) ?? '';
    const right = reasons.get(task.b) ?? '';
    const quoteA = isSubstring(entry.quoteA, left);
    const quoteB = isSubstring(entry.quoteB, right);
    if ((entry.quoteA !== null && !quoteA) || (entry.quoteB !== null && !quoteB)) continue;
    if (quoteA !== quoteB) result[task.ref] = { ...entry, relation: 'ONE_MISSING' };
    else if (entry.relation !== 'DISTINCT' || (quoteA && quoteB)) result[task.ref] = entry;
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

type WireFact = AnalysisContextV2['facts'][number];

function relationToolNames(
  fact: WireFact,
  context: AnalysisContextV2,
  factPeople?: ReadonlyMap<string, string>,
): readonly string[] {
  const { facts, requests } = context;
  const request = requests.find((item) => item.ref === fact.requestRef);
  const requested = request
    ? [request.softwareName, request.planName, `${request.softwareName} ${request.planName}`]
    : [];
  const names = withoutRequestedNames(toolNamesOf(fact.label), requested, heldPlanOf(fact.label));
  if (fact.code !== 'SAME_GROUP_HELD') return names;
  const owner = factPeople?.get(fact.id);
  const siblings = facts.filter(
    (other) =>
      other.code === fact.code &&
      other.id !== fact.id &&
      other.requestRef === fact.requestRef &&
      factPeople?.get(other.id) === owner,
  );
  const ambiguous = new Set(siblings.flatMap((other) => toolNamesOf(other.label)).map(normalizedToolName));
  return names.filter((name) => !ambiguous.has(normalizedToolName(name)));
}

// A fact that names only an application (no held plan) cannot be told apart from the requested software when both
// carry the same name, so a reason that merely names the requested tool says nothing about the department's tool.
function repeatsRequestedApplication(fact: WireFact, context: AnalysisContextV2): boolean {
  if (fact.code === 'SAME_GROUP_HELD' || heldPlanOf(fact.label) !== undefined) return false;
  const request = context.requests.find((item) => item.ref === fact.requestRef);
  return (
    request !== undefined && normalizedToolName(toolNamesOf(fact.label)[0]) === normalizedToolName(request.softwareName)
  );
}

function checkedRelation(
  value: AnalysisParsedV2['relations'][string],
  fact: WireFact,
  context: AnalysisContextV2,
  reason: string,
  factPeople?: ReadonlyMap<string, string>,
): AnalysisParsedV2['relations'][string] | null {
  if (value.relation === 'CONSISTENT' && repeatsRequestedApplication(fact, context))
    return { relation: 'SILENT', quote: null };
  return correctedRelation(
    value,
    reason,
    relationToolNames(fact, context, factPeople),
    fact.code === 'SAME_GROUP_HELD',
  );
}

export function postCheck(
  context: AnalysisContextV2,
  result: unknown,
  factPeople?: ReadonlyMap<string, string>,
): AnalysisParsedV2 | null {
  const validated = analysisParsedV2Schema.safeParse(result);
  if (!validated.success) return null;
  const parsed = validated.data;
  if (hasWrongKeys(context, parsed)) return null;

  const reasons = new Map(context.requests.map((item) => [item.ref, item.reason]));
  const readings: AnalysisParsedV2['readings'] = {};
  const relations: AnalysisParsedV2['relations'] = {};
  for (const { ref, reason } of context.requests) {
    const item = parsed.readings[ref];
    if (item.quote === null ? item.purpose === 'NO_TASK' : isSubstring(item.quote, reason)) {
      readings[ref] =
        item.quote !== null && looksLikeInstruction(item.quote, reason) ? { purpose: 'NO_TASK', quote: null } : item;
    }
  }
  for (const task of context.relationTasks) {
    const fact = context.facts.find((entry) => entry.id === task.factId);
    if (!fact) continue;
    const checked = checkedRelation(
      parsed.relations[task.key],
      fact,
      context,
      reasons.get(task.requestRef) ?? '',
      factPeople,
    );
    if (checked) relations[task.key] = checked;
  }
  const questions = Object.fromEntries(
    context.questionSlots.flatMap(({ slot, requestRef }) => {
      const label = context.requests.find((item) => item.ref === requestRef);
      const facts = context.facts
        .filter((fact) => fact.requestRef === requestRef && TOOL_FACTS.has(fact.code))
        .flatMap((fact) => [fact.label, ...toolNamesOf(fact.label)]);
      const labels = label ? [label.planName, label.softwareName, ...facts] : facts;
      const text = parsed.questions[slot];
      return allowedQuestion(text, labels) ? [[slot, text]] : [];
    }),
  );
  return { readings, relations, pairs: checkedPairs(context, parsed, reasons), questions };
}
