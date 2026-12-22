import { keepsPlanPrefix, normalizedToolName } from '../decision-analysis/analysis-tool-names.policy';
import { fold, stripMarks } from '../invocation/text-fold.policy';
import { CO_DUNG_DAU, stripNegationExceptions } from './analysis-negation.policy';
import { splitSentenceSpans } from './analysis-tool-assertion.policy';

export type HoldingClaim = 'DENIED' | 'NOT_USING' | 'AFFIRMED' | 'ASSESS_DENIED' | 'ASSESSED' | 'NONE';
export type DenialSubject = 'DEPARTMENT' | 'OTHERS' | 'APPLICANT';

const TOOL_TOKEN = '__tool__';
const WB_L = String.raw`(?<![\p{L}\p{N}_])`;
const WB_R = String.raw`(?![\p{L}\p{N}_])`;

const FILLER_ITEM = String.raw`(?:truy cap|su dung|tai khoan|giay phep|ban quyen|phan mem|cong cu|ung dung|mot|them|rieng|quyen|dung|goi|ban|a|an|any|the|active|licence|license|account|access|subscription|seat|to|for|of|cua)`;
const FILLER = String.raw`(?:\s+${FILLER_ITEM}){0,5}`;
const VI_MOD = String.raw`(?:\s+(?:he|tung|con|bao gio|hien|dang)){0,2}`;
const EN_MOD = String.raw`(?:\s+(?:currently|yet|ever|actually|even)){0,2}`;
const EN_NEG_AUX = String.raw`(?:(?:do|does|did|have|has|had)\s+not|don't|dont|doesn't|doesnt|didn't|didnt|haven't|havent|hasn't|hasnt|hadn't|hadnt|never)`;
const POSSESSION_DENIAL = String.raw`(?:(?:chua|khong|chang)${VI_MOD}(?:\s+duoc)?\s+(?:co|giu|cap phat|cap|so huu|truy cap)|${EN_NEG_AUX}${EN_MOD}\s+(?:have|hold|own|had|held|owned|got|been\s+(?:given|granted|assigned))|(?:have|has|had)\s+no|no\s+longer\s+(?:have|has|hold|holds|own|owns)|without)`;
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

const EXCEPTION_WORDS =
  /(?<![\p{L}\p{N}])(?:ngoai tru|ngoai|tru|except|other than|besides|apart from)(?![\p{L}\p{N}])/u;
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

function matchesTargetWords(slice: readonly WordSpan[], targetWords: readonly string[]): boolean {
  return slice.every(
    (w, k) => w.norm === targetWords[k] || (k === targetWords.length - 1 && w.norm === `${targetWords[k]}'s`),
  );
}

function replaceToolNames(folded: string, names: readonly string[]): string {
  const targets = [...new Set(names.map(normalizedToolName).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (targets.length === 0) return folded;
  const spans = wordSpansOf(folded);
  const replacements: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < spans.length;) {
    let matchedEnd = -1;
    for (const target of targets) {
      const targetWords = target.split(' ');
      if (i + targetWords.length > spans.length) continue;
      const slice = spans.slice(i, i + targetWords.length);
      if (!matchesTargetWords(slice, targetWords)) continue;
      const candidate = folded.slice(slice[0].start, slice.at(-1)!.end);
      if (!keepsPlanPrefix(candidate)) continue;
      matchedEnd = i + targetWords.length;
      replacements.push({ start: slice[0].start, end: slice.at(-1)!.end });
      break;
    }
    i = matchedEnd > i ? matchedEnd : i + 1;
  }
  if (replacements.length === 0) return folded;
  let out = '';
  let pos = 0;
  for (const r of replacements) {
    out += folded.slice(pos, r.start) + TOOL_TOKEN;
    pos = r.end;
  }
  return (out + folded.slice(pos)).replace(/['"“”«»]\s*(__tool__)\s*['"“”«»]/gu, '$1');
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

export function holdingClaimOf(clause: string, names: readonly string[]): HoldingClaim {
  const prepared = prepareClause(clause, names);
  if (!prepared.includes(TOOL_TOKEN)) return 'NONE';
  if (ASSESS_DENIED_RE.test(prepared)) return 'ASSESS_DENIED';
  if (ASSESSED_RE.test(prepared)) return 'ASSESSED';
  if (DENIED_FWD_RE.test(prepared) || DENIED_INV_RE.test(prepared)) return 'DENIED';
  const foldedRaw = normalizeApostrophes(fold(clause, true));
  if (NOT_USING_RE.test(prepared) || CO_DUNG_DAU.test(foldedRaw)) {
    return DANGLING_DENIAL_RE.test(prepared) ? 'DENIED' : 'NOT_USING';
  }
  for (const match of prepared.matchAll(AFFIRMED_RE)) {
    if (isAffirmedMatchValid(prepared, match.index, match[0])) return 'AFFIRMED';
  }
  return 'NONE';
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
  return GENERAL_VI_DENIAL_RE.test(prepared) || GENERAL_EN_ANY_RE.test(prepared) || GENERAL_EN_NO_RE.test(prepared);
}

const VI_PURPOSE_ACCENTED = /(?<![\p{L}\p{N}])(?:để|nhằm)(?![\p{L}\p{N}])/gu;
const VI_PURPOSE_PLAIN = /(?<![\p{L}\p{N}])(?:de|nham)(?![\p{L}\p{N}])/gu;
const EN_TO_MARKER = /(?<![\p{L}\p{N}])to(?![\p{L}\p{N}])/gu;
const EN_NEED_BEFORE_TO = /(?<![\p{L}\p{N}])(?:needs?|request(?:ing)?|want|licen[cs]e)(?![\p{L}\p{N}])/u;
const PURPOSE_END_USE = /(?<![\p{L}\p{N}])(?:su\s+)?dung$/u;
const PURPOSE_GENERIC_VI_WORK =
  /^(?:(?:phuc vu|ho tro|giai quyet|xu ly|lam|hoan thanh|cho)\s+)?(?:(?:cac|nhu cau)\s+)*(?:cong viec|viec|tien|nhu cau)(?![\p{L}\p{N}])/u;
const PURPOSE_GENERIC_VI =
  /^(?:lam viec|moi thu|thuan tien|de dang|su dung|dung|duoc|kip|som|co|thay the|thay|tiep tuc|gia han|nang cap|truy cap|dang nhap)(?![\p{L}\p{N}])/u;
const PURPOSE_GENERIC_EN =
  /^(?:use|get|have|access|replace|work|continue|renew|try|keep|start|improve|do\s+(?:my|our|the)\s+(?:work|job)|the|a|an|my|our|this|that)(?![\p{L}\p{N}])/u;

function isConcretePurpose(raw: string): boolean {
  const norm = stripMarks(fold(raw, true))
    .replace(/[.!?;:]+$/u, '')
    .trim();
  const words = norm.match(/[\p{L}\p{N}-]+/gu) ?? [];
  if (words.length < 3 || PURPOSE_END_USE.test(norm)) return false;
  return !PURPOSE_GENERIC_VI_WORK.test(norm) && !PURPOSE_GENERIC_VI.test(norm) && !PURPOSE_GENERIC_EN.test(norm);
}

function purposeClausesOf(sentence: string, unaccentedReason: boolean): string[] {
  const folded = fold(sentence, true);
  const candidates: string[] = [];
  const takeUntilComma = (after: string) => after.split(',')[0].trim();
  const viPattern = unaccentedReason ? VI_PURPOSE_PLAIN : VI_PURPOSE_ACCENTED;
  for (const match of folded.matchAll(viPattern)) {
    candidates.push(takeUntilComma(folded.slice(match.index + match[0].length)));
  }
  for (const match of folded.matchAll(EN_TO_MARKER)) {
    const before = folded.slice(0, match.index);
    const segment = before.slice(before.lastIndexOf(',') + 1);
    if (EN_NEED_BEFORE_TO.test(segment)) {
      candidates.push(takeUntilComma(folded.slice(match.index + match[0].length)));
    }
  }
  return candidates;
}

export function statedTaskOf(reason: string): string | null {
  const foldedReason = fold(reason, true);
  const unaccentedReason = stripMarks(foldedReason) === foldedReason;
  for (const sentence of splitSentenceSpans(reason)) {
    if (sentence.question || [...sentence.text].length > 200) continue;
    if (purposeClausesOf(sentence.text, unaccentedReason).some(isConcretePurpose)) {
      return sentence.text;
    }
  }
  return null;
}
