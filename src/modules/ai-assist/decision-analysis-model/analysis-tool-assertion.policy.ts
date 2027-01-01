import { stripNegationExceptions } from './analysis-negation.policy';

const NEGATION_WORDS = new Set(['chua', 'khong', 'chang', 'dau', 'not', 'no', 'never']);
const TRUE_MARKED_NEGATIONS = new Set(['chưa', 'không', 'chẳng', 'đâu']);

function maskFalseNegations(source: string, accented: string | null): string {
  if (!accented || accented.length !== source.length) return source;
  return source.replace(/[\p{L}\p{N}]+/gu, (word, index: number) => {
    if (!NEGATION_WORDS.has(word)) return word;
    const marked = accented.slice(index, index + word.length);
    return marked === word || TRUE_MARKED_NEGATIONS.has(marked) ? word : 'x'.repeat(word.length);
  });
}

export function allowsHeldConsistency(
  source: string,
  start: number,
  end: number,
  accented: string | null = null,
): boolean {
  const masked = maskFalseNegations(source, accented);
  const before =
    masked
      .slice(0, start)
      .split(/[.!?;,]/u)
      .at(-1)
      ?.trim() ?? '';
  const after = masked.slice(end);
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
