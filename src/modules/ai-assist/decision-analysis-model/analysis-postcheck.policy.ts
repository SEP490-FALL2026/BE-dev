import {
  analysisParsedV2Schema,
  type AnalysisContextV2,
  type AnalysisParsedV2,
} from '../ai-service/ai-contract-v2.types';
import { escapeRegExp, fold, stripMarks } from '../invocation/text-fold.policy';

import { CO_DUNG_DAU, negatesDesireOrUse, stripNegationExceptions } from './analysis-negation.policy';
import { denialSubjectOf, deniesEveryTool, holdingClaimInfoOf, holdingClaimOf } from './analysis-holding.policy';
import { allowsHeldConsistency, isQuestionOnlyQuote, splitSentenceSpans } from './analysis-tool-assertion.policy';
import {
  heldPlanOf,
  normalizedToolName,
  quotesTool,
  reversedToolNames,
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

const SILENT_RELATION: AnalysisParsedV2['relations'][string] = { relation: 'SILENT', quote: null };
const FACT_LABEL_PREFIX = /^(?:dang giu|currently holds|phong co|department has|da danh gia goi tuong duong)\s+/u;
const CLAUSE_BOUNDARY =
  /[;,\n]|(?<!(?<![\p{L}\p{M}\p{N}_])no)\.|(?<=(?<![\p{L}\p{M}\p{N}_])no)\.(?!\s*\d)|(?<![\p{L}\p{M}\p{N}_])(?:nhưng|nhung|but|tuy nhiên|tuy nhien|however)(?![\p{L}\p{M}\p{N}_])/giu;
const ACCENTED_NEGATION_MARKER =
  /(?<![\p{L}\p{M}\p{N}_])(?:chưa|không|chẳng|thiếu|not|no|don't|dont|do not|doesn't|doesnt|haven't|havent|never|without|lack|cannot|can't|didn't|isn't|won't)(?![\p{L}\p{M}\p{N}_])/u;
const UNACCENTED_NEGATION_MARKER = /(?<![\p{L}\p{M}\p{N}_])(?:chua|khong|chang|thieu)(?![\p{L}\p{M}\p{N}_])/u;
const MIXED_UNACCENTED_NEGATION =
  /(?<![\p{L}\p{M}\p{N}_])(?:khong\s+(?:dùng|dung|sử dụng|su dung)|chua\s+(?:được cấp|duoc cap))(?![\p{L}\p{M}\p{N}_])/u;
const AND_SEPARATOR = /(?<![\p{L}\p{M}\p{N}_])(?:và|va|and)(?![\p{L}\p{M}\p{N}_])/gu;
const LACK_MARKER = /(?<![\p{L}\p{M}\p{N}_])(?:thiếu|thieu|lack)(?![\p{L}\p{M}\p{N}_])/gu;

function exactKeys(entries: object, keys: readonly string[]): boolean {
  return Object.keys(entries).length === keys.length && keys.every((key) => Object.hasOwn(entries, key));
}

function isSubstring(quote: string | null, source: string): boolean {
  return quote !== null && quote.trim() !== '' && source.includes(quote);
}

function normalizeLabelCopy(text: string): string {
  return stripMarks(fold(text, true))
    .replace(/[.!?;,:]+$/u, '')
    .trim();
}

function isLabelCopy(quote: string, factLabel: string): boolean {
  const normalizedQuote = normalizeLabelCopy(quote);
  const normalizedLabel = normalizeLabelCopy(factLabel);
  if (normalizedQuote === normalizedLabel) return true;
  const stripped = normalizedLabel.replace(FACT_LABEL_PREFIX, '').trim();
  return stripped !== '' && normalizedQuote === stripped;
}

function splitClauseSpans(text: string): Array<{ text: string; start: number; end: number }> {
  const spans: Array<{ text: string; start: number; end: number }> = [];
  let left = 0;
  for (const match of text.matchAll(CLAUSE_BOUNDARY)) {
    spans.push({ text: text.slice(left, match.index), start: left, end: match.index });
    left = match.index + match[0].length;
  }
  spans.push({ text: text.slice(left), start: left, end: text.length });
  return spans;
}

function clauseForOccurrence(
  source: string,
  quoteStart: number,
  quoteEnd: number,
  names: readonly string[],
): string | null {
  const lineStart = source.lastIndexOf('\n', quoteStart - 1) + 1;
  const rawLineEnd = source.indexOf('\n', quoteEnd);
  const lineEnd = rawLineEnd < 0 ? source.length : rawLineEnd;
  const spans = splitClauseSpans(source.slice(lineStart, lineEnd));
  const relStart = quoteStart - lineStart;
  const relEnd = quoteEnd - lineStart;
  const overlapping = spans.filter((span) => span.start < relEnd && span.end > relStart);
  if (overlapping.length === 1) return overlapping[0].text;
  const anchored = overlapping.filter((span) => {
    const part = span.text.slice(Math.max(0, relStart - span.start), Math.min(span.text.length, relEnd - span.start));
    return part.trim() !== '' && quotesTool(part, part, names);
  });
  return anchored.length === 1 ? anchored[0].text : null;
}

function stripTrailingLackAfterAnd(clause: string, names: readonly string[]): string {
  for (const match of clause.matchAll(AND_SEPARATOR)) {
    const before = clause.slice(0, match.index);
    const after = clause.slice(match.index + match[0].length);
    if (quotesTool(before, before, names) && !quotesTool(after, after, names)) {
      return `${before}${match[0]}${after.replace(LACK_MARKER, ' ')}`;
    }
  }
  return clause;
}

const normalizeApostrophes = (text: string): string => text.replace(/[‘’]/gu, "'");

function clauseHasNegation(rawClause: string, unaccentedSource: boolean, names: readonly string[]): boolean {
  const folded = normalizeApostrophes(fold(rawClause, true));
  const cleaned = stripTrailingLackAfterAnd(stripNegationExceptions(folded), names);
  if (ACCENTED_NEGATION_MARKER.test(cleaned) || CO_DUNG_DAU.test(cleaned)) return true;
  if (unaccentedSource) return UNACCENTED_NEGATION_MARKER.test(cleaned);
  return MIXED_UNACCENTED_NEGATION.test(cleaned);
}

type RelationOutcome = 'CONSISTENT' | 'CONTRADICTS' | 'SILENT';

function fallbackRelationForClause(
  clause: string,
  factCode: string,
  modelRelation: 'CONSISTENT' | 'CONTRADICTS',
  unaccentedSource: boolean,
  names: readonly string[],
): RelationOutcome {
  const hasNeg = clauseHasNegation(clause, unaccentedSource, names);
  if (modelRelation === 'CONSISTENT') return hasNeg ? 'SILENT' : 'CONSISTENT';
  if (!hasNeg || negatesDesireOrUse(clause, unaccentedSource)) return 'SILENT';
  if (factCode === 'EQUIVALENT_ASSESSED') {
    return denialSubjectOf(clause, names) === 'OTHERS' ? 'SILENT' : 'CONTRADICTS';
  }
  return deniedOutcomeFor(clause, factCode, names);
}

function deniedOutcomeFor(clause: string, factCode: string, names: readonly string[]): RelationOutcome {
  if (factCode === 'EQUIVALENT_ASSESSED') return 'SILENT';
  const subject = denialSubjectOf(clause, names);
  if (factCode === 'DEPT_HAS_EQUIVALENT') return subject === 'DEPARTMENT' ? 'CONTRADICTS' : 'SILENT';
  return subject === 'OTHERS' ? 'SILENT' : 'CONTRADICTS';
}

function rawClaimOutcome(
  claim: ReturnType<typeof holdingClaimInfoOf>['claim'],
  clause: string,
  factCode: string,
  names: readonly string[],
): RelationOutcome | null {
  if (claim === 'NOT_USING') return 'SILENT';
  if (claim === 'DENIED') return deniedOutcomeFor(clause, factCode, names);
  if (claim === 'AFFIRMED') return factCode === 'EQUIVALENT_ASSESSED' ? 'SILENT' : 'CONSISTENT';
  if (claim === 'ASSESS_DENIED' && factCode === 'EQUIVALENT_ASSESSED') return 'CONTRADICTS';
  if (claim === 'ASSESSED' && factCode === 'EQUIVALENT_ASSESSED') return 'CONSISTENT';
  return null;
}

function relationForClaim(
  clause: string,
  factCode: string,
  modelRelation: 'CONSISTENT' | 'CONTRADICTS',
  unaccentedSource: boolean,
  names: readonly string[],
): RelationOutcome {
  const info = holdingClaimInfoOf(clause, names);
  if (info.otherSubject) return 'SILENT';
  const outcome = rawClaimOutcome(info.claim, clause, factCode, names);
  if (outcome === null) return fallbackRelationForClause(clause, factCode, modelRelation, unaccentedSource, names);
  return outcome === modelRelation ? outcome : 'SILENT';
}

function quoteOccurrences(source: string, quote: string): number[] {
  const indexes: number[] = [];
  for (let from = 0; from <= source.length;) {
    const at = source.indexOf(quote, from);
    if (at < 0) break;
    indexes.push(at);
    from = at + 1;
  }
  return indexes;
}

function resolveNamedRelation(
  source: string,
  quote: string,
  factCode: string,
  modelRelation: 'CONSISTENT' | 'CONTRADICTS',
  names: readonly string[],
): RelationOutcome {
  const normSource = normalizeApostrophes(source);
  const normQuote = normalizeApostrophes(quote);
  const foldedSource = fold(normSource, true);
  const unaccentedSource = stripMarks(foldedSource) === foldedSource;
  let result: RelationOutcome | null = null;
  for (const at of quoteOccurrences(normSource, normQuote)) {
    const clause = clauseForOccurrence(normSource, at, at + normQuote.length, names);
    if (clause === null) return 'SILENT';
    const next = relationForClaim(clause, factCode, modelRelation, unaccentedSource, names);
    if (result !== null && result !== next) return 'SILENT';
    result = next;
  }
  return result ?? 'SILENT';
}

function isWholeAffirmedSentence(source: string, quote: string, names: readonly string[]): boolean {
  const trimmed = quote.trim();
  const sentences = splitSentenceSpans(source);
  if (!sentences.some((s) => s.text.trim() === trimmed)) return false;
  const occurrences = quoteOccurrences(normalizeApostrophes(source), normalizeApostrophes(quote));
  return (
    occurrences.length > 0 &&
    occurrences.every((at) => {
      const clause = clauseForOccurrence(normalizeApostrophes(source), at, at + quote.length, names);
      return clause !== null && holdingClaimOf(clause, names) === 'AFFIRMED';
    })
  );
}

function fullSentenceAround(source: string, at: number, end: number): string {
  let start = at;
  while (start > 0 && !/[.!?\n]/u.test(source[start - 1])) start -= 1;
  let stop = end;
  while (stop < source.length && !/[.!?\n]/u.test(source[stop])) stop += 1;
  return source.slice(start, stop);
}

function generalDenialForOccurrence(source: string, at: number, end: number, factCode: string): RelationOutcome {
  const sentence = fullSentenceAround(source, at, end).trim();
  if (!sentence) return 'SILENT';
  const lineStart = source.lastIndexOf('\n', at - 1) + 1;
  const rawLineEnd = source.indexOf('\n', end);
  const lineEnd = rawLineEnd < 0 ? source.length : rawLineEnd;
  const spans = splitClauseSpans(source.slice(lineStart, lineEnd));
  const overlapping = spans.filter((s) => s.start < end - lineStart && s.end > at - lineStart);
  const matching = overlapping.filter((s) => deniesEveryTool(s.text, sentence));
  if (matching.length === 0) return 'SILENT';
  const allowed = matching.some((s) => {
    const subject = denialSubjectOf(s.text, []);
    return factCode === 'DEPT_HAS_EQUIVALENT' ? subject === 'DEPARTMENT' : subject !== 'OTHERS';
  });
  return allowed ? 'CONTRADICTS' : 'SILENT';
}

function resolveGeneralRelation(source: string, quote: string, factCode: string): RelationOutcome {
  if (factCode !== 'SAME_GROUP_HELD' && factCode !== 'DEPT_HAS_EQUIVALENT') return 'SILENT';
  const occurrences = quoteOccurrences(source, quote);
  if (occurrences.length === 0) return 'SILENT';
  return occurrences.every(
    (at) => generalDenialForOccurrence(source, at, at + quote.length, factCode) === 'CONTRADICTS',
  )
    ? 'CONTRADICTS'
    : 'SILENT';
}

function resolveCandidateOutcome(
  match: QuoteMatch,
  relation: 'CONSISTENT' | 'CONTRADICTS',
  factCode: string,
  names: readonly string[],
): RelationOutcome {
  if (quotesTool(match.source, match.quote, names)) {
    return resolveNamedRelation(match.source, match.quote, factCode, relation, names);
  }
  return relation === 'CONTRADICTS' ? resolveGeneralRelation(match.source, match.quote, factCode) : 'SILENT';
}

function verifyRelationCandidate(
  relation: 'CONSISTENT' | 'CONTRADICTS',
  quote: string | null,
  reason: string,
  replyNote: string | null,
  factLabel: string,
  names: readonly string[],
  factCode: string,
): AnalysisParsedV2['relations'][string] {
  if (quote === null || quote.trim() === '') return SILENT_RELATION;
  const match = matchQuoteSource(quote, reason, replyNote);
  if (match === null || isQuestionOnlyQuote(match.source, match.quote)) return SILENT_RELATION;
  if (isLabelCopy(match.quote, factLabel) && !isWholeAffirmedSentence(match.source, match.quote, names)) {
    return SILENT_RELATION;
  }
  const resolved = resolveCandidateOutcome(match, relation, factCode, names);
  if (resolved === 'SILENT') return SILENT_RELATION;
  if (resolved === 'CONSISTENT' && factCode === 'SAME_GROUP_HELD') {
    if (!quotesTool(match.source, match.quote, names, allowsHeldConsistency)) return SILENT_RELATION;
  }
  const at = match.source.indexOf(match.quote);
  const storedQuote = match.normalized ? match.rawSource.slice(at, at + match.quote.length) : match.quote;
  return { relation: resolved, quote: storedQuote };
}

function correctedRelation(
  value: AnalysisParsedV2['relations'][string],
  reason: string,
  replyNote: string | null,
  factLabel: string,
  names: readonly string[],
  factCode: string,
): AnalysisParsedV2['relations'][string] {
  if (value.relation === 'SILENT') return SILENT_RELATION;
  return verifyRelationCandidate(value.relation, value.quote, reason, replyNote, factLabel, names, factCode);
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
    const escaped = escapeRegExp(normalized);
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

type QuoteMatch = { rawSource: string; source: string; quote: string; normalized: boolean };

function matchQuoteSource(quote: string, reason: string, replyNote: string | null): QuoteMatch | null {
  if (reason.includes(quote)) return { rawSource: reason, source: reason, quote, normalized: false };
  if (replyNote !== null && replyNote !== '' && replyNote.includes(quote)) {
    return { rawSource: replyNote, source: replyNote, quote, normalized: false };
  }
  const normQuote = normalizeApostrophes(quote);
  const normReason = normalizeApostrophes(reason);
  if (normReason.includes(normQuote)) {
    return { rawSource: reason, source: normReason, quote: normQuote, normalized: true };
  }
  if (replyNote !== null && replyNote !== '') {
    const normReply = normalizeApostrophes(replyNote);
    if (normReply.includes(normQuote)) {
      return { rawSource: replyNote, source: normReply, quote: normQuote, normalized: true };
    }
  }
  return null;
}

function hasInstructionPairQuote(entry: AnalysisParsedV2['pairs'][string], left: string, right: string): boolean {
  return (
    (entry.quoteA !== null && looksLikeInstruction(entry.quoteA, left)) ||
    (entry.quoteB !== null && looksLikeInstruction(entry.quoteB, right))
  );
}

function checkPairEntry(
  entry: AnalysisParsedV2['pairs'][string],
  left: string,
  right: string,
): AnalysisParsedV2['pairs'][string] | null {
  const quoteA = isSubstring(entry.quoteA, left);
  const quoteB = isSubstring(entry.quoteB, right);
  if ((entry.quoteA !== null && !quoteA) || (entry.quoteB !== null && !quoteB)) return null;
  if (hasInstructionPairQuote(entry, left, right)) return null;
  if (quoteA !== quoteB) return { ...entry, relation: 'ONE_MISSING' };
  return entry.relation !== 'DISTINCT' || (quoteA && quoteB) ? entry : null;
}

function checkedPairs(context: AnalysisContextV2, parsed: AnalysisParsedV2, reasons: ReadonlyMap<string, string>) {
  const result: AnalysisParsedV2['pairs'] = {};
  for (const task of context.pairTasks) {
    const checked = checkPairEntry(parsed.pairs[task.ref], reasons.get(task.a) ?? '', reasons.get(task.b) ?? '');
    if (checked !== null) result[task.ref] = checked;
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
  const rawNames = [...toolNamesOf(fact.label), ...reversedToolNames(fact.label)];
  const names = withoutRequestedNames(rawNames, requested, heldPlanOf(fact.label));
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
  replyNote: string | null,
  factPeople?: ReadonlyMap<string, string>,
): AnalysisParsedV2['relations'][string] {
  const result = correctedRelation(
    value,
    reason,
    replyNote,
    fact.label,
    relationToolNames(fact, context, factPeople),
    fact.code,
  );
  return result.relation === 'CONSISTENT' && repeatsRequestedApplication(fact, context) ? SILENT_RELATION : result;
}

function checkedReading(
  item: AnalysisParsedV2['readings'][string],
  reason: string,
): AnalysisParsedV2['readings'][string] | null {
  const valid = item.quote === null ? item.purpose === 'NO_TASK' : isSubstring(item.quote, reason);
  if (!valid) return null;
  if (item.purpose === 'NO_TASK') return item;
  return item.quote !== null && looksLikeInstruction(item.quote, reason) ? { purpose: 'NO_TASK', quote: null } : item;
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
  const replyNotes = new Map(context.requests.map((item) => [item.ref, item.replyNote]));
  const readings: AnalysisParsedV2['readings'] = {};
  const relations: AnalysisParsedV2['relations'] = {};
  for (const { ref, reason } of context.requests) {
    const checked = checkedReading(parsed.readings[ref], reason);
    if (checked !== null) readings[ref] = checked;
  }
  for (const task of context.relationTasks) {
    const fact = context.facts.find((entry) => entry.id === task.factId);
    if (!fact) continue;
    relations[task.key] = checkedRelation(
      parsed.relations[task.key],
      fact,
      context,
      reasons.get(task.requestRef) ?? '',
      replyNotes.get(task.requestRef) ?? null,
      factPeople,
    );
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
