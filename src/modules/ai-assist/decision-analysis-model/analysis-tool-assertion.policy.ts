import { keepsPlanPrefix, normalizedToolName } from '../decision-analysis/analysis-tool-names.policy';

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
  return !otherSpeaker.test(before) && !denialBefore.test(before) && !denialAfter.test(after);
}

const CLAUSE_SPLIT = /[.!?;,\n]+|(?<![\p{L}\p{N}])(?:nhưng|nhung|but|tuy nhiên|tuy nhien|however)(?![\p{L}\p{N}])/giu;

export function affirmedToolQuote(reason: string, names: readonly string[]): string | undefined {
  const targets = new Set(names.map(normalizedToolName).filter(Boolean));
  for (const rawClause of reason.split(CLAUSE_SPLIT)) {
    const clause = rawClause.trim();
    if (!clause || clause.endsWith('?') || [...clause].length > 200) continue;
    const words = [...clause.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
    const start = words.findIndex((word) => applicantUse.test(normalizedToolName(clause.slice(0, word.index))));
    if (start < 0) continue;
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
  }
  return undefined;
}
