import { keepsPlanPrefix, normalizedToolName } from '../decision-analysis/analysis-tool-names.policy';
import { stripNegationExceptions } from './analysis-negation.policy';

const applicantUse =
  /^(?:(?:em|toi|minh) (?:(?:da|dang) )?(?:co|dung|su dung|giu)|i (?:have|use|hold|already (?:have|use|hold)))$/u;

export function allowsHeldConsistency(source: string, start: number, end: number): boolean {
  const before =
    source
      .slice(0, start)
      .split(/[.!?;,]/u)
      .at(-1)
      ?.trim() ?? '';
  const after = source.slice(end);
  const otherSpeaker =
    /^(?:(?:khach hang|doi tac|ho) (?:(?:da|dang) )?(?:co|dung|su dung|giu)|(?:the )?(?:customer|partner|they) (?:has|have|uses?|holds?))\b/u;
  const denialBefore = /\b(?:chua|khong|chang|never|not|no)(?: [\p{L}\p{N}]+){0,2}$/u;
  const denialAfter = /^\s+(?:dau|chua|khong|not|never)\b/u;
  const beforeClean = stripNegationExceptions(before).replace(/\s+/gu, ' ').trim();
  const afterClean = stripNegationExceptions(after);
  return !otherSpeaker.test(before) && !denialBefore.test(beforeClean) && !denialAfter.test(afterClean);
}

const SENTENCE_SPAN = /[^.!?\n;]+(?:[.!?]+[)\]"'”’]*|;)?/gu;
const QUESTION_ENDING = /[.!?]*\?[.!?]*[)\]"'”’]*$/u;
const CLAUSE_SPLIT = /[.!?;,\n]+|(?<![\p{L}\p{N}])(?:nhưng|nhung|but|tuy nhiên|tuy nhien|however)(?![\p{L}\p{N}])/giu;

export function splitSentenceSpans(
  text: string,
): Array<{ text: string; start: number; end: number; question: boolean }> {
  const spans: Array<{ text: string; start: number; end: number; question: boolean }> = [];
  for (const match of text.matchAll(SENTENCE_SPAN)) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    spans.push({
      text: trimmed,
      start: match.index,
      end: match.index + raw.length,
      question: QUESTION_ENDING.test(trimmed),
    });
  }
  return spans;
}

export function isQuestionOnlyQuote(source: string, quote: string): boolean {
  const sentences = splitSentenceSpans(source);
  let found = 0;
  let from = 0;
  while (from <= source.length) {
    const at = source.indexOf(quote, from);
    if (at < 0) break;
    found += 1;
    const end = at + quote.length;
    const overlapping = sentences.filter((s) => s.start < end && s.end > at);
    if (overlapping.length === 0 || overlapping.some((s) => !s.question)) return false;
    from = at + 1;
  }
  return found > 0;
}

function affirmedClauseQuote(clause: string, targets: ReadonlySet<string>): string | undefined {
  if (!clause || [...clause].length > 200) return undefined;
  const words = [...clause.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  const start = words.findIndex((word) => applicantUse.test(normalizedToolName(clause.slice(0, word.index))));
  if (start < 0) return undefined;
  for (const word of words.slice(start)) {
    const candidate = clause.slice(words[start].index, word.index + word[0].length);
    if (candidate.length > 200) break;
    const following = normalizedToolName(clause.slice(words[start].index + candidate.length));
    if (
      targets.has(normalizedToolName(candidate)) &&
      keepsPlanPrefix(candidate) &&
      !/^(?:dau|chua|khong|not|never)(?!\p{L})/u.test(following)
    ) {
      return clause;
    }
  }
  return undefined;
}

export function affirmedToolQuote(reason: string, names: readonly string[]): string | undefined {
  const targets = new Set(names.map(normalizedToolName).filter(Boolean));
  for (const sentence of splitSentenceSpans(reason)) {
    if (sentence.question) continue;
    for (const rawClause of sentence.text.split(CLAUSE_SPLIT)) {
      const matched = affirmedClauseQuote(rawClause.trim(), targets);
      if (matched) return matched;
    }
  }
  return undefined;
}
