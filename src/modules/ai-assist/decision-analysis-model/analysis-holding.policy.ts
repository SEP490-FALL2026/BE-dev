import { EXCEPTION_WORDS } from '../decision-analysis/analysis-held-tool.policy';
import { keepsPlanPrefix, namePattern, normalizedToolName } from '../decision-analysis/analysis-tool-names.policy';
import { fold, stripMarks } from '../invocation/text-fold.policy';
import { CO_DUNG_DAU, stripNegationExceptions } from './analysis-negation.policy';

export type HoldingClaim =
  | 'REVOKED'
  | 'REVOKED_NOT_YET'
  | 'REVOKED_OTHER'
  | 'DENIED'
  | 'NOT_USING'
  | 'AFFIRMED'
  | 'ASSESS_DENIED'
  | 'ASSESSED'
  | 'NONE';
export type DenialSubject = 'DEPARTMENT' | 'OTHERS' | 'APPLICANT';
export interface HoldingClaimInfo {
  claim: HoldingClaim;
  otherSubject: boolean;
}

const TOOL_TOKEN = '__tool__';
const WB_L = String.raw`(?<![\p{L}\p{N}_])`;
const WB_R = String.raw`(?![\p{L}\p{N}_])`;

const FILLER_ITEM = String.raw`(?:truy cap|su dung|tai khoan|giay phep|ban quyen|phan mem|cong cu|ung dung|mot|them|rieng|quyen|dung|goi|ban|a|an|any|the|active|licence|license|account|access|subscription|seat|to|for|of|cua)`;
const FILLER = String.raw`(?:\s+${FILLER_ITEM}){0,5}`;
const VI_MOD = String.raw`(?:\s+(?:he|tung|con|bao gio|hien|dang)){0,2}`;
const EN_MOD = String.raw`(?:\s+(?:currently|yet|ever|actually|even)){0,2}`;
const EN_NEG_AUX = String.raw`(?:(?:do|does|did|have|has|had)\s+not|don't|dont|doesn't|doesnt|didn't|didnt|haven't|havent|hasn't|hasnt|hadn't|hadnt|never)`;
const POSSESSION_DENIAL = String.raw`(?:khong\s+con\s+(?:duoc(?:\s+(?:dung|cap))?|co|giu|quyen|tai\s+khoan|giay\s+phep)|(?:chua|khong|chang)${VI_MOD}(?:\s+duoc)?\s+(?:co|giu|cap phat|cap|so huu|truy cap)|${EN_NEG_AUX}${EN_MOD}\s+(?:have|hold|own|had|held|owned|got|been\s+(?:given|granted|assigned))|(?:have|has|had)\s+no|no\s+longer\s+(?:have|has|hold|holds|own|owns)|without)`;
const CLAUSE_END = String.raw`(?=$|[\s,.;:!?)"']*$|\s*(?:[,.;:!?)]|${WB_L}(?:nen|de|va|cho|nhung|vi|do|to|for|so|and|but|yet)${WB_R}))`;

const ASSESS_DENIED_RE = new RegExp(
  `${WB_L}(?:(?:chua|khong|chang)${VI_MOD}(?:\\s+duoc)?\\s+(?:danh gia|dung thu|thu nghiem)|(?:(?:(?:do|does|did|have|has|had)\\s+)?not|don't|dont|doesn't|doesnt|didn't|didnt|haven't|havent|hasn't|hasnt|hadn't|hadnt|never)${EN_MOD}\\s+(?:assessed?|evaluated?|tried|been\\s+(?:assessed|evaluated)))${FILLER}\\s+${TOOL_TOKEN}${WB_R}`,
  'u',
);
const ASSESSED_RE = new RegExp(
  `${WB_L}(?:da(?:\\s+duoc)?\\s+(?:danh gia|dung thu|thu nghiem)|(?:(?:have|has|already)\\s+){0,2}(?:assessed|evaluated|tried))${FILLER}\\s+${TOOL_TOKEN}${WB_R}`,
  'u',
);
const DENIED_FWD_RE = new RegExp(`${WB_L}${POSSESSION_DENIAL}${FILLER}\\s+${TOOL_TOKEN}${WB_R}`, 'u');
const DENIED_INV_RE = new RegExp(
  `${WB_L}${TOOL_TOKEN}(?:\\s+(?:thi|la|em|toi|minh|nhom|phong|chung toi|chung em)){0,3}\\s+(?:chua|khong)\\s+(?:duoc cap|co)${CLAUSE_END}`,
  'u',
);
const NOT_USING_RE = new RegExp(
  `${WB_L}(?:(?:chua|khong|chang)${VI_MOD}\\s+(?:su dung|dung)|(?:(?:(?:do|does|did|have|has|had)\\s+)?not|don't|dont|doesn't|doesnt|didn't|didnt|haven't|havent|hasn't|hasnt|hadn't|hadnt|never|cannot|can't|cant)${EN_MOD}\\s+(?:use|used|using))${FILLER}\\s+${TOOL_TOKEN}${WB_R}`,
  'u',
);
const OBJECT_WORD = String.raw`(?:quyen truy cap|quyen su dung|cong cu do|phan mem do|tai khoan|giay phep|ban quyen|mot|quyen|a|an|any|the|active|licence|license|account|access|no|it|one)`;
const DANGLING_DENIAL_RE = new RegExp(`${WB_L}${POSSESSION_DENIAL}(?:\\s+${OBJECT_WORD}){1,4}${CLAUSE_END}`, 'u');

const AFFIRMED_RE = new RegExp(
  `${WB_L}(?:(?:(?:hien|van|da|dang)\\s+)?(?:co|giu|dung|su dung|duoc cap)|(?:(?:currently|already|still)\\s+)?(?:have|has|hold|holds|use|uses|using|own|owns|holding))${FILLER}\\s+${TOOL_TOKEN}${WB_R}`,
  'gu',
);
const NEG_BEFORE_TOOL = new Set([
  'chua',
  'khong',
  'chang',
  'thieu',
  'not',
  'never',
  'no',
  "n't",
  'cannot',
  "can't",
  "don't",
  "doesn't",
  "didn't",
  "haven't",
  "hasn't",
  "hadn't",
  "won't",
  "isn't",
]);
const DESIRE_BEFORE_VERB = new RegExp(
  `${WB_L}(?:can|muon|xin|de nghi|de|nen|se|needs?|wants?|would\\s+like|will|request)(?:\\s+(?:to|duoc|cap|them|phai)){0,3}\\s*$`,
  'u',
);

const SUBJECT_OTHERS =
  /(?<![\p{L}\p{N}])(?:khach hang|doi tac|nha cung cap|customers?|clients?|partners?|vendors?|they)(?![\p{L}\p{N}])/u;
const SUBJECT_COLLECTIVE =
  /(?<![\p{L}\p{N}])(?:(?:phong|nhom|to|ben|bo phan|team)\s+(?:em|toi|minh)|chung\s+(?:em|toi|minh)|we|our\s+(?:team|department|group))(?![\p{L}\p{N}])/gu;
const SUBJECT_SELF = /(?<![\p{L}\p{N}])(?:em|toi|minh|i|my)(?![\p{L}\p{N}])/u;
const SUBJECT_DEPT = /(?<![\p{L}\p{N}])(?:phong|nhom|bo phan|team|department)(?![\p{L}\p{N}])/u;
const POSSESSION_POS_RE = new RegExp(`${WB_L}${POSSESSION_DENIAL}${WB_R}`, 'u');

const EXC_FILLER_ITEM = String.raw`(?:tai khoan|giay phep|ban quyen|phan mem|cong cu|ung dung|moi|cai|rieng|quyen|goi|ban|ghe|for|my|our|the|a|an|license|account|access|subscription|seat)`;
const EXCLUDES_TOOL_RE = new RegExp(
  `${EXCEPTION_WORDS.source}(?:\\s+${EXC_FILLER_ITEM}){0,4}\\s+${TOOL_TOKEN}${WB_R}`,
  'u',
);

const REVOKED_VERB = String.raw`(?:bi\s+thu\s+hoi|revoked)`;
const REVOKED_VERB_RE = new RegExp(`${WB_L}${REVOKED_VERB}${WB_R}`, 'u');
const REVOKED_VERB_GLOBAL = new RegExp(REVOKED_VERB_RE.source, 'gu');
const REVOKED_MOD = String.raw`(?:da|vua|moi|he|phai)`;
const REVOKED_UNREAL_RE = new RegExp(
  `${WB_L}(?:sap|se|chua|khong|co\\s+the|chuan\\s+bi|dang|not|being|will\\s+be)(?:\\s+${REVOKED_MOD}){0,3}\\s+${REVOKED_VERB}${WB_R}`,
  'u',
);
const REVOKED_CONDITIONAL_RE = new RegExp(`${WB_L}(?:neu|if)${WB_R}`, 'u');
const REVOKED_FEAR_RE = new RegExp(`${WB_L}(?:khong\\s+muon|so|lo)${WB_R}[\\s\\S]*?${WB_L}${TOOL_TOKEN}${WB_R}`, 'u');
const RESTORED_RE = new RegExp(
  `${WB_L}(?:(?:(?:da|duoc|vua|moi)\\s+){1,3}(?:cap\\s+lai|tra\\s+lai|mo\\s+lai)|restored)${WB_R}`,
  'gu',
);
const RESTORED_BLOCKER_RE = new RegExp(`${WB_L}(?:xin|de\\s+nghi|can|muon|mong|chua|khong)${WB_R}`, 'u');
const SELF_2_LEAD = String.raw`(?:^\s*|(?:^|${WB_L})(?:vi|do|nen|va|roi|hom\s+qua|tuan\s+truoc|thang\s+truoc)\s+)`;
const REVOKED_SELF_1 = new RegExp(
  `${WB_L}${TOOL_TOKEN}(?:\\s+cua\\s+(?:em|toi|minh))?(?:\\s+(?:da|vua|moi))?\\s+bi\\s+thu\\s+hoi${WB_R}`,
  'u',
);
const REVOKED_SELF_2 = new RegExp(
  `${SELF_2_LEAD}(?:em|toi|minh)(?:\\s+(?:da|vua|moi))?\\s+bi\\s+thu\\s+hoi(?:\\s+(?:ghe|quyen|tai\\s+khoan|goi))?\\s+${TOOL_TOKEN}${WB_R}`,
  'u',
);
const REVOKED_SELF_3 = new RegExp(
  `${WB_L}my\\s+${TOOL_TOKEN}(?:\\s+(?:seat|license|access|account))?\\s+(?:was|were|has\\s+been|have\\s+been)\\s+revoked${WB_R}`,
  'u',
);
const DEPT_OWNER = String.raw`(?:phong|nhom|bo\s+phan|team)\s+(?:em|toi|minh)`;
const REVOKED_DEPT_1 = new RegExp(
  `${WB_L}${TOOL_TOKEN}\\s+cua\\s+${DEPT_OWNER}(?:\\s+(?:da|vua|moi))?\\s+bi\\s+thu\\s+hoi${WB_R}`,
  'u',
);
const REVOKED_DEPT_2 = new RegExp(
  `${SELF_2_LEAD}${DEPT_OWNER}(?:\\s+(?:da|vua|moi))?\\s+bi\\s+thu\\s+hoi(?:\\s+(?:ghe|quyen|tai\\s+khoan|goi))?\\s+${TOOL_TOKEN}${WB_R}`,
  'u',
);
const REVOKED_CLAUSE_SPLIT = new RegExp(`${WB_L}(?:nen|vi\\s+vay|do\\s+do|roi|con|so|then|va|and)${WB_R}`, 'u');
const ONLY_TOOL_NOUN = /^(?:ghe|quyen|tai\s+khoan|goi|seat|license|access|account)?$/u;
const GENERAL_VI_DENIAL_RE = new RegExp(
  `${WB_L}${POSSESSION_DENIAL}\\s+(?:(?:mot|bat ky|quyen su dung|quyen dung)\\s+){0,2}(?:cong cu|phan mem|ung dung)(?:\\s+(?!(?:de|cho|va|ma|cua|trong|voi)${WB_R})[\\p{L}\\p{N}-]+){0,5}\\s+nao(?:\\s+(?:ca|het|khac))?${CLAUSE_END}`,
  'u',
);
const EN_MID = String.raw`(?:\s+(?!(?:to|for|of|with|in|on|about|and|or)${WB_R})[\p{L}\p{N}-]+){0,4}`;
const GENERAL_EN_ANY_RE = new RegExp(
  `${WB_L}${POSSESSION_DENIAL}\\s+any${EN_MID}\\s+(?:tools?|software|apps?|applications?)${CLAUSE_END}`,
  'u',
);
const GENERAL_EN_NO_RE = new RegExp(
  `${WB_L}(?:(?:have|has|had)\\s+no|without)${EN_MID}\\s+(?:tools?|software|apps?|applications?)${CLAUSE_END}`,
  'u',
);

const ACCENT_KEYWORDS: Readonly<Record<string, string>> = {
  co: 'có',
  giu: 'giữ',
  cap: 'cấp',
  chua: 'chưa',
  khong: 'không',
  chang: 'chẳng',
  dang: 'đang',
  da: 'đã',
};
const ACCENTED_ONLY_UNMARKED_BLOCK = new Set(['dung', 'co', 'giu', 'cap', 'dang', 'da']);

const normalizeApostrophes = (text: string): string => text.replace(/[‘’]/gu, "'");

interface WordSpan {
  start: number;
  end: number;
  raw: string;
  norm: string;
}

function wordSpansOf(folded: string): WordSpan[] {
  return [...folded.matchAll(/[\p{L}\p{N}_]+(?:'[\p{L}]+)?/gu)].map((m) => ({
    start: m.index,
    end: m.index + m[0].length,
    raw: m[0],
    norm: stripMarks(m[0]),
  }));
}

const DIRECT_LABEL_PREFIX = /^\s*(?:ghi chu|bo sung|luu y|note|ps)\s*:\s*/u;
const DIRECT_OPENERS = new Set([
  'hien',
  'tai',
  'nay',
  'gio',
  'thuc',
  'that',
  'ra',
  'va',
  'nhung',
  'vi',
  'do',
  'currently',
  'and',
  'but',
  'because',
  'so',
]);
const DIRECT_ADVERBS = new Set([
  'cung',
  'van',
  'con',
  'da',
  'dang',
  'hien',
  'currently',
  'still',
  'also',
  'already',
  'have',
  'has',
  'had',
]);
const DIRECT_FORBIDDEN_WORDS = new Set([
  'khong',
  'chua',
  'chang',
  'ko',
  'k',
  'hong',
  'tung',
  'cho',
  'xin',
  'can',
  'muon',
  'dinh',
  'du',
  'neu',
  'not',
  'never',
  'if',
]);
const SELF_VI_SUBJECT = new Set(['em', 'toi', 'minh']);
const OUR_GROUP_NOUN = new Set(['team', 'department', 'group']);
const DEPT_SINGLE_HEAD = new Set(['phong', 'nhom', 'to', 'ben', 'team']);
const BLOCKED_DEPT_NEXT = new Set(['ban', 'khac', 'nay', 'kia', 'do']);

function hasForbiddenPrefixToken(words: readonly string[]): boolean {
  for (let i = 0; i < words.length; i += 1) {
    if (DIRECT_FORBIDDEN_WORDS.has(words[i])) return true;
    if (words[i] === 'yeu' && words[i + 1] === 'cau') return true;
  }
  return false;
}

function allAdverbs(words: readonly string[], from: number): boolean {
  for (let i = from; i < words.length; i += 1) {
    if (!DIRECT_ADVERBS.has(words[i])) return false;
  }
  return true;
}

function deptHeadEnd(words: readonly string[], start: number): number {
  if (DEPT_SINGLE_HEAD.has(words[start] ?? '')) return start + 1;
  return words[start] === 'bo' && words[start + 1] === 'phan' ? start + 2 : -1;
}

function deptSubjectEnds(words: readonly string[], start: number): number[] {
  const headEnd = deptHeadEnd(words, start);
  if (headEnd < 0) return [];
  const ends = [headEnd];
  if (headEnd < words.length && !BLOCKED_DEPT_NEXT.has(words[headEnd])) {
    const maxExtra = Math.min(3, words.length - headEnd);
    for (let k = 1; k <= maxExtra; k += 1) ends.push(headEnd + k);
  }
  return ends;
}

function directSubjectEnds(words: readonly string[], start: number): number[] {
  const first = words[start];
  if (!first) return [];
  const next = words[start + 1] ?? '';
  if (first === 'chung' && SELF_VI_SUBJECT.has(next)) return [start + 2];
  if (SELF_VI_SUBJECT.has(first) || first === 'i' || first === 'we') return [start + 1];
  if (first === 'our' && OUR_GROUP_NOUN.has(next)) return [start + 2];
  return deptSubjectEnds(words, start);
}

export function isDirectPrefix(rawPrefix: string): boolean {
  const norm = stripMarks(fold(rawPrefix, true));
  const afterLabel = norm.replace(DIRECT_LABEL_PREFIX, '').trim();
  if (!afterLabel || /[:?()]/u.test(afterLabel)) return false;
  if (SUBJECT_OTHERS.test(afterLabel)) return false;
  const words = afterLabel.split(/\s+/u);
  if (words.length > 14 || hasForbiddenPrefixToken(words)) return false;
  let idx = 0;
  while (idx < words.length && DIRECT_OPENERS.has(words[idx])) idx += 1;
  return directSubjectEnds(words, idx).some((end) => allAdverbs(words, end));
}

function replaceToolNames(folded: string, names: readonly string[]): string {
  const targets = [...new Set(names.map(normalizedToolName).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (targets.length === 0) return folded;
  const spaced = folded.replace(/[\p{Pd}\s]+/gu, ' ');
  const stripped = stripMarks(spaced);
  const aligned = stripped.length === spaced.length;
  const spans: Array<{ start: number; end: number }> = [];
  for (const target of targets) {
    const hasPrefix = /^(?:goi|ban) /u.test(target);
    for (const match of stripped.matchAll(namePattern(target))) {
      const start = match.index;
      const end = start + match[0].length;
      if (spans.some((s) => start < s.end && end > s.start)) continue;
      if (hasPrefix && aligned && !keepsPlanPrefix(spaced.slice(start, end))) continue;
      spans.push({ start, end });
    }
  }
  if (spans.length === 0) return folded;
  spans.sort((a, b) => a.start - b.start);
  const base = aligned ? spaced : stripped;
  let out = '';
  let pos = 0;
  for (const span of spans) {
    out += base.slice(pos, span.start) + TOOL_TOKEN;
    pos = span.end;
  }
  return (out + base.slice(pos))
    .replace(/(__tool__)'s(?![\p{L}\p{N}_])/gu, '$1')
    .replace(/['"“”«»]\s*(__tool__)\s*['"“”«»]/gu, '$1');
}

function normalizeDungWord(raw: string, prevRaw: string): string {
  if (raw === 'dùng') return 'dung';
  return raw === 'dụng' && (prevRaw === 'sử' || prevRaw === 'ứng') ? 'dung' : '_x_';
}

function normalizeDeWord(raw: string, nextRaw: string): string {
  return raw === 'để' || (raw === 'đề' && stripMarks(nextRaw) === 'nghi') ? 'de' : '_x_';
}

function normalizeKeywordWord(raw: string, prevRaw: string, nextRaw: string, hasMarks: boolean): string {
  if (raw === TOOL_TOKEN) return raw;
  const ascii = stripMarks(raw);
  if (ascii === 'not') return raw === 'not' ? 'not' : '_x_';
  if (!hasMarks) return ascii;
  if (ascii === 'dung') return normalizeDungWord(raw, prevRaw);
  if (ascii === 'de') return normalizeDeWord(raw, nextRaw);
  const exact = ACCENT_KEYWORDS[ascii];
  if (!exact) return ascii;
  if (ascii !== raw) return raw === exact ? ascii : '_x_';
  return ACCENTED_ONLY_UNMARKED_BLOCK.has(ascii) ? '_x_' : ascii;
}

function prepareClause(clause: string, names: readonly string[]): string {
  const folded = stripNegationExceptions(normalizeApostrophes(fold(clause, true)));
  const withTool = replaceToolNames(folded, names);
  const hasMarks = stripMarks(folded) !== folded;
  const spans = wordSpansOf(withTool);
  if (spans.length === 0) return stripMarks(withTool);
  let out = '';
  let pos = 0;
  for (let i = 0; i < spans.length; i += 1) {
    const cur = spans[i];
    const prevRaw = i > 0 ? spans[i - 1].raw : '';
    const nextRaw = i + 1 < spans.length ? spans[i + 1].raw : '';
    out += withTool.slice(pos, cur.start) + normalizeKeywordWord(cur.raw, prevRaw, nextRaw, hasMarks);
    pos = cur.end;
  }
  return out + withTool.slice(pos);
}

function isAffirmedMatchValid(prepared: string, matchIndex: number, matchText: string): boolean {
  const beforeVerb = prepared.slice(0, matchIndex);
  if (DESIRE_BEFORE_VERB.test(beforeVerb)) return false;
  const toolOffset = matchIndex + matchText.lastIndexOf(TOOL_TOKEN);
  const wordsBeforeTool = (prepared.slice(0, toolOffset).match(/[\p{L}\p{N}_]+(?:'[\p{L}]+)?/gu) ?? []).slice(-4);
  return !wordsBeforeTool.some((w) => NEG_BEFORE_TOOL.has(w) || w.endsWith("n't"));
}

function claimInfoFor(claim: HoldingClaim, prepared: string, matchStart: number): HoldingClaimInfo {
  const before = prepared.slice(0, matchStart);
  return { claim, otherSubject: SUBJECT_OTHERS.test(stripMarks(before)) };
}

function invertedDenialInfo(prepared: string, match: RegExpExecArray): HoldingClaimInfo {
  const beforeTool = prepared.slice(0, match.index).trim();
  const negAt = match[0].search(/(?<![\p{L}\p{N}_])(?:chua|khong)(?![\p{L}\p{N}_])/u);
  const middle = negAt >= 0 ? match[0].slice(TOOL_TOKEN.length, negAt).trim() : '';
  const subjectText = `${beforeTool} ${middle}`.trim();
  return { claim: 'DENIED', otherSubject: SUBJECT_OTHERS.test(stripMarks(subjectText)) };
}

export function excludesHeldTool(clause: string, names: readonly string[]): boolean {
  const withTool = replaceToolNames(normalizeApostrophes(fold(clause, true)), names);
  return withTool.includes(TOOL_TOKEN) && EXCLUDES_TOOL_RE.test(stripMarks(withTool));
}

function isRestoredInSentence(sentence: string): boolean {
  const norm = stripMarks(normalizeApostrophes(fold(sentence, true)));
  for (const match of norm.matchAll(RESTORED_RE)) {
    const before = norm.slice(0, match.index);
    const revEnd = [...before.matchAll(REVOKED_VERB_GLOBAL)].map((m) => m.index + m[0].length).at(-1) ?? 0;
    const commaEnd = Math.max(before.lastIndexOf(','), before.lastIndexOf(';')) + 1;
    if (!RESTORED_BLOCKER_RE.test(before.slice(Math.max(revEnd, commaEnd)))) return true;
  }
  return false;
}

function isRevokedNotYet(norm: string, sentence: string): boolean {
  return (
    REVOKED_UNREAL_RE.test(norm) ||
    REVOKED_CONDITIONAL_RE.test(norm) ||
    REVOKED_FEAR_RE.test(norm) ||
    isRestoredInSentence(sentence)
  );
}

function isOwnOrDeptRevoked(norm: string): boolean {
  return (
    REVOKED_SELF_1.test(norm) ||
    REVOKED_SELF_2.test(norm) ||
    REVOKED_SELF_3.test(norm) ||
    REVOKED_DEPT_1.test(norm) ||
    REVOKED_DEPT_2.test(norm)
  );
}

function isOtherToolRevoked(norm: string): boolean {
  const revMatch = REVOKED_VERB_RE.exec(norm);
  if (!revMatch || norm.slice(0, revMatch.index).includes(TOOL_TOKEN)) return false;
  const afterRev = norm.slice(revMatch.index + revMatch[0].length);
  const toolIdx = afterRev.indexOf(TOOL_TOKEN);
  if (toolIdx < 0) return false;
  const between = afterRev.slice(0, toolIdx);
  const split = REVOKED_CLAUSE_SPLIT.exec(between);
  if (!split) return false;
  if (split[0] !== 'va' && split[0] !== 'and') return true;
  const afterSplit = between.slice(split.index + split[0].length).trim();
  return afterSplit !== '' && !ONLY_TOOL_NOUN.test(afterSplit);
}

function revokedClaimOf(clause: string, names: readonly string[], sentence: string): HoldingClaimInfo | null {
  const withTool = replaceToolNames(normalizeApostrophes(fold(clause, true)), names);
  if (!withTool.includes(TOOL_TOKEN)) return null;
  const norm = stripMarks(withTool);
  if (!REVOKED_VERB_RE.test(norm)) return null;
  if (isRevokedNotYet(norm, sentence)) return { claim: 'REVOKED_NOT_YET', otherSubject: false };
  if (isOwnOrDeptRevoked(norm)) return { claim: 'REVOKED', otherSubject: false };
  if (isOtherToolRevoked(norm)) return { claim: 'REVOKED_NOT_YET', otherSubject: false };
  return { claim: 'REVOKED_OTHER', otherSubject: false };
}

function nonRevokedClaimInfoOf(clause: string, names: readonly string[]): HoldingClaimInfo {
  const prepared = prepareClause(clause, names);
  if (!prepared.includes(TOOL_TOKEN)) return { claim: 'NONE', otherSubject: false };
  const assessDenied = ASSESS_DENIED_RE.exec(prepared);
  if (assessDenied) return claimInfoFor('ASSESS_DENIED', prepared, assessDenied.index);
  const assessed = ASSESSED_RE.exec(prepared);
  if (assessed) return claimInfoFor('ASSESSED', prepared, assessed.index);
  const deniedFwd = DENIED_FWD_RE.exec(prepared);
  if (deniedFwd) return claimInfoFor('DENIED', prepared, deniedFwd.index);
  const deniedInv = DENIED_INV_RE.exec(prepared);
  if (deniedInv) return invertedDenialInfo(prepared, deniedInv);
  const notUsing = NOT_USING_RE.exec(prepared);
  if (notUsing || CO_DUNG_DAU.test(normalizeApostrophes(fold(clause, true)))) {
    if (DANGLING_DENIAL_RE.test(prepared)) {
      return notUsing ? claimInfoFor('DENIED', prepared, notUsing.index) : { claim: 'DENIED', otherSubject: false };
    }
    return { claim: 'NOT_USING', otherSubject: false };
  }
  for (const match of prepared.matchAll(AFFIRMED_RE)) {
    if (isAffirmedMatchValid(prepared, match.index, match[0])) {
      return claimInfoFor('AFFIRMED', prepared, match.index);
    }
  }
  return { claim: 'NONE', otherSubject: false };
}

export function holdingClaimInfoOf(clause: string, names: readonly string[], sentence = clause): HoldingClaimInfo {
  return revokedClaimOf(clause, names, sentence) ?? nonRevokedClaimInfoOf(clause, names);
}

export function holdingClaimOf(clause: string, names: readonly string[], sentence = clause): HoldingClaim {
  return holdingClaimInfoOf(clause, names, sentence).claim;
}

function prefixBeforeDenial(prepared: string): string {
  const fwd = POSSESSION_POS_RE.exec(prepared);
  if (fwd) return prepared.slice(0, fwd.index);
  const inv = DENIED_INV_RE.exec(prepared);
  if (inv) {
    const negAt = inv[0].search(/(?<![\p{L}\p{N}_])(?:chua|khong)(?![\p{L}\p{N}_])/u);
    if (negAt >= 0) return prepared.slice(0, inv.index + negAt);
  }
  return prepared;
}

export function denialSubjectOf(clause: string, names: readonly string[]): DenialSubject {
  const prepared = prepareClause(clause, names);
  const before = stripMarks(prefixBeforeDenial(prepared).replaceAll(TOOL_TOKEN, ' '));
  if (SUBJECT_OTHERS.test(before)) return 'OTHERS';
  const withoutCollective = before.replace(SUBJECT_COLLECTIVE, ' ');
  const removedCollective = withoutCollective !== before;
  if (SUBJECT_SELF.test(withoutCollective)) return 'APPLICANT';
  if (removedCollective || SUBJECT_DEPT.test(withoutCollective)) return 'DEPARTMENT';
  return 'APPLICANT';
}

export function deniesEveryTool(clause: string, sentence: string): boolean {
  if (EXCEPTION_WORDS.test(stripMarks(fold(sentence, true)))) return false;
  const prepared = prepareClause(clause, []);
  const match =
    GENERAL_VI_DENIAL_RE.exec(prepared) ?? GENERAL_EN_ANY_RE.exec(prepared) ?? GENERAL_EN_NO_RE.exec(prepared);
  return match !== null && isDirectPrefix(prepared.slice(0, match.index));
}

export type ClaimOutcome = 'CONSISTENT' | 'CONTRADICTS' | 'SILENT';

export function deniedOutcomeFor(clause: string, factCode: string, names: readonly string[]): ClaimOutcome {
  if (factCode === 'EQUIVALENT_ASSESSED') return 'SILENT';
  const subject = denialSubjectOf(clause, names);
  if (factCode === 'DEPT_HAS_EQUIVALENT') return subject === 'DEPARTMENT' ? 'CONTRADICTS' : 'SILENT';
  return subject === 'OTHERS' ? 'SILENT' : 'CONTRADICTS';
}

function revokedOutcomeFor(clause: string, factCode: string, names: readonly string[]): ClaimOutcome {
  if (factCode === 'EQUIVALENT_ASSESSED') return 'SILENT';
  const expected = factCode === 'DEPT_HAS_EQUIVALENT' ? 'DEPARTMENT' : 'APPLICANT';
  return denialSubjectOf(clause, names) === expected ? 'CONTRADICTS' : 'SILENT';
}

export function claimOutcomeFor(
  claim: HoldingClaim,
  clause: string,
  factCode: string,
  names: readonly string[],
): ClaimOutcome | null {
  if (claim === 'NOT_USING' || claim === 'REVOKED_OTHER') return 'SILENT';
  if (claim === 'REVOKED') return revokedOutcomeFor(clause, factCode, names);
  if (claim === 'DENIED') return deniedOutcomeFor(clause, factCode, names);
  if (claim === 'AFFIRMED') return factCode === 'EQUIVALENT_ASSESSED' ? 'SILENT' : 'CONSISTENT';
  if (claim === 'ASSESS_DENIED' && factCode === 'EQUIVALENT_ASSESSED') return 'CONTRADICTS';
  if (claim === 'ASSESSED' && factCode === 'EQUIVALENT_ASSESSED') return 'CONSISTENT';
  return null;
}
