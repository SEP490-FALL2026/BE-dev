import { fold, isUnaccented, stripMarks } from '../invocation/text-fold.policy';
import type { AnalysisFact, AnalysisFacts } from './analysis-facts.types';
import { modelToolLabel, normalizedToolName, toolNamesOf } from './analysis-tool-names.policy';
import type { FactReading } from './decision-analysis.types';

export const EXCEPTION_WORDS =
  /(?<![\p{L}\p{N}])(?:ngoai tru|ngoai|tru|except|other than|besides|apart from)(?![\p{L}\p{N}])/u;
export const ACCENTED_EXCEPTION_WORD = /^(?:ngoại trừ|ngoài|trừ|except|other than|besides|apart from)(?![\p{L}\p{N}])/u;
const EXCEPTION_WORDS_GLOBAL = new RegExp(EXCEPTION_WORDS.source, 'gu');

const vietnameseTool = String.raw`(?:c[oô]ng\s+c[uụ]|ph[aầ]n\s+m[eề]m|[uứ]ng\s+d[uụ]ng)`;
const vietnamesePossession = new RegExp(
  String.raw`(?<!\p{L})kh[oô]ng\s+c[oó]\s+${vietnameseTool}(?<scope>(?:\s+(?!(?:[đd][eể]|n[eê]n|v[aà]|nh[uư]ng|c[uủ]a|tr[eê]n|nh[uư]|thu[oộ]c)(?!\p{L}))\p{L}+){0,8})(?!\p{L})`,
  'giu',
);
const englishDenial =
  /\b(?:do\s+not|don['’]t)\s+have\s+any\s+(?<scope>(?:[\p{L}-]+\s+){0,5}?)(?:tools?|software|apps?|applications?)\b/giu;

const ownerPhrase =
  /^(?:cua|of|from|tren|on|nhu|like|thuoc|by)\s+(?<owner>.+?)(?=[,.;!?]|\s+(?:nen|va|nhung|de|can|and|but|so|to)(?!\p{L})|$)/u;
const unfinishedScope = /^[\p{N}(/+&-]/u;
// A denial counts only when the clause ends or a conjunction follows; any other qualifier ("nào hỗ trợ 3D", "tools
// that support 3D") narrows the scope to something we cannot compare with the held tool.
const clauseEnd =
  /^(?:$|[,.;!:)]|(?:ca|het)(?=\s*(?:$|[,.;!:)])|\s+(?:nen|vi|va|nhung|and|but)(?!\p{L}))|(?:nen|vi vay|do do|va|nhung|bao gio|truoc day|and|but|so|yet|before)(?!\p{L}))/u;
const genericScopes = new Set(['', 'cung nhom', 'same group']);
const groupAliases: Readonly<Record<string, string>> = {
  design: 'thiet ke',
  creative: 'sang tao',
  office: 'van phong',
  collaboration: 'cong tac',
  communication: 'lien lac',
  development: 'lap trinh',
  engineering: 'ky thuat',
  'ai assistant': 'tro ly ai',
};

const normalized = (text: string) => stripMarks(fold(text, true)).trim();

function appliesToHolding(scope: string, held: AnalysisFact): boolean {
  const category = normalized(scope)
    .replace(/(?:^| )nao$/u, '')
    .trim();
  if (genericScopes.has(category)) return true;
  const group = normalized(held.groupName ?? '').replace(/[^\p{L}\p{N}]+/gu, ' ');
  const groupCategory = groupAliases[category] ?? category;
  return (
    ` ${group} `.includes(` ${groupCategory} `) ||
    [held.toolName, held.label].some((name) => name !== undefined && normalized(name) === category)
  );
}

const WORD_CHAR = /[\p{L}\p{N}]/u;

function containsWholeToken(outer: string, inner: string): boolean {
  if (inner === '' || inner.length > outer.length) return false;
  for (let at = outer.indexOf(inner); at >= 0; at = outer.indexOf(inner, at + 1)) {
    const leftOk = at === 0 || !WORD_CHAR.test(outer[at - 1]);
    const rightAt = at + inner.length;
    const rightOk = rightAt === outer.length || !WORD_CHAR.test(outer[rightAt]);
    if (leftOk && rightOk) return true;
  }
  return false;
}

function heldToolNames(held: AnalysisFact): readonly string[] {
  return toolNamesOf(modelToolLabel(held.label, held.toolName)).map(normalizedToolName).filter(Boolean);
}

function ownsTool(owner: string, held: AnalysisFact): boolean {
  const ownerName = normalizedToolName(owner);
  return heldToolNames(held).some((name) => containsWholeToken(ownerName, name) || containsWholeToken(name, ownerName));
}

interface Denial {
  readonly match: RegExpMatchArray;
  readonly owner: string | null;
}

function normalizeTail(rawTail: string): string {
  return rawTail.replace(/[\p{Pd}\s]+/gu, ' ').trim();
}

function isAccentedException(clean: string, norm: string, index: number, length: number, plain: boolean): boolean {
  if (plain) return true;
  return clean.length === norm.length && ACCENTED_EXCEPTION_WORD.test(clean.slice(index, index + length));
}

function ownerExcludesHeldTool(ownerMarked: string, held: AnalysisFact, plain: boolean): boolean {
  const clean = ownerMarked.normalize('NFKC').replace(/\p{Mn}/gu, '');
  const norm = stripMarks(clean);
  const firstWordAt = norm.search(WORD_CHAR);
  if (firstWordAt < 0) return false;
  const names = heldToolNames(held);
  const maxNameLen = names.reduce((max, name) => Math.max(max, name.length), 0);
  let checkedFirstSuffix = false;
  for (const match of norm.matchAll(EXCEPTION_WORDS_GLOBAL)) {
    if (match.index <= firstWordAt || !isAccentedException(clean, norm, match.index, match[0].length, plain)) continue;
    const end = match.index + match[0].length;
    if (!checkedFirstSuffix) {
      checkedFirstSuffix = true;
      const tail = normalizeTail(norm.slice(end));
      if (names.some((name) => containsWholeToken(tail, name) || containsWholeToken(name, tail))) return true;
    } else if (norm.length - end <= maxNameLen * 2 + 4) {
      const tail = normalizeTail(norm.slice(end));
      if (names.some((name) => containsWholeToken(name, tail))) return true;
    }
  }
  return false;
}

function ownerOf(followingMarked: string, following: string): string | null | undefined {
  const match = ownerPhrase.exec(following);
  const owner = match?.groups?.owner ?? null;
  if (!match || owner === null) return clauseEnd.test(following) ? null : undefined;
  if (followingMarked.length !== following.length) return owner;
  const ownerStart = match[0].length - owner.length;
  return followingMarked.slice(ownerStart, match[0].length);
}

function startsWithExceptionOrQualifier(followingMarked: string, following: string, plain: boolean): boolean {
  if (/^,?\s*(?:khac|except|other than|phu hop|dap ung|de|to)\b/u.test(following)) return true;
  const ngoaiMatch = /^,?\s*ngoai\b/u.exec(following);
  if (!ngoaiMatch) return false;
  if (plain) return true;
  const start = ngoaiMatch[0].length - 'ngoai'.length;
  return (
    followingMarked.length === following.length &&
    /^(?:ngoài|ngoại\s+trừ)(?![\p{L}\p{N}])/u.test(followingMarked.slice(start))
  );
}

function denialOf(clause: string, match: RegExpMatchArray, plain: boolean): Denial | null {
  const subject = normalized(clause.slice(0, match.index));
  if (subject !== '' && !/^(?:em|toi|minh|i(?: have)?)$/u.test(subject)) return null;
  const followingMarked = fold(clause.slice((match.index ?? 0) + match[0].length), true)
    .replace(/\p{Mn}/gu, '')
    .trim();
  const following = stripMarks(followingMarked);
  if (startsWithExceptionOrQualifier(followingMarked, following, plain)) return null;
  if (unfinishedScope.test(following)) return null;
  const owner = ownerOf(followingMarked, following);
  return owner === undefined ? null : { match, owner };
}

function applicantDenials(reason: string, plain: boolean): Denial[] {
  const denials: Denial[] = [];
  for (const [clause] of reason.matchAll(/[^.!?;\n]+[.!?;]?/gu)) {
    if (clause.endsWith('?')) continue;
    for (const pattern of [vietnamesePossession, englishDenial]) {
      for (const match of clause.matchAll(pattern)) {
        const denial = denialOf(clause, match, plain);
        if (denial) denials.push(denial);
      }
    }
  }
  return denials;
}

export function heldToolReadingOf(source: AnalysisFacts): (FactReading & { quote: string }) | null {
  const holdings = source.facts.filter((fact) => fact.code === 'SAME_GROUP_HELD');
  if (holdings.length === 0) return null;

  const reason = source.businessReason.normalize('NFC');
  const plain = isUnaccented(reason);
  for (const { match, owner } of applicantDenials(reason, plain)) {
    const fires = (held: AnalysisFact) =>
      appliesToHolding(match.groups?.scope ?? '', held) &&
      (owner === null || (ownsTool(owner, held) && !ownerExcludesHeldTool(owner, held, plain)));
    if (holdings.some(fires)) {
      return { factCode: 'SAME_GROUP_HELD', relation: 'CONTRADICTS', quote: match[0] };
    }
  }
  return null;
}
