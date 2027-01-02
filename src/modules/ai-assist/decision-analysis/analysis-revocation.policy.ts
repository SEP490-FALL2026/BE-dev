import { fold, stripMarks } from '../invocation/text-fold.policy';

export type RevocationClaim = 'REVOKED' | 'REVOKED_DEPT' | 'REVOKED_NOT_YET' | 'REVOKED_OTHER';
export type RevocationBaseKind = 'DENIED' | 'AFFIRMED' | 'OTHER';

export const REVOCATION_TOOL_TOKEN = '__tool__';
export const ACCENTED_EXCEPTION_WORD = /^(?:ngoại trừ|ngoài|trừ|except|other than|besides|apart from)(?![\p{L}\p{N}])/u;

const WB_L = String.raw`(?<![\p{L}\p{N}_])`;
const WB_R = String.raw`(?![\p{L}\p{N}_])`;

const REVOKED_VERB = String.raw`(?:(?:bi|duoc)\s+thu\s+hoi|revoked)`;
const REVOKED_VERB_RE = new RegExp(`${WB_L}${REVOKED_VERB}${WB_R}`, 'u');
const REVOKED_MOD = String.raw`(?:da|vua|moi|he|phai)`;
const REVOKED_UNREAL_RE = new RegExp(
  `${WB_L}(?:sap|se|chua|khong|co\\s+the|chuan\\s+bi|dang|not|being|will\\s+be)(?:\\s+${REVOKED_MOD}){0,3}\\s+${REVOKED_VERB}${WB_R}`,
  'u',
);
const REVOKED_CONDITIONAL_RE = new RegExp(`${WB_L}(?:neu|if)${WB_R}`, 'u');
const ACCENTED_CONDITIONAL_RE = /^(?:nếu|if)(?![\p{L}\p{N}_])/u;
const REVOKED_FEAR_RE = new RegExp(
  `${WB_L}(?:khong\\s+muon|so(?!\\s+(?:my|i|we|our|the|that)(?![\\p{L}\\p{N}_]))|lo)${WB_R}`,
  'u',
);
const ACCENTED_FEAR_RE = /^(?:không\s+muốn|sợ|lo)(?![\p{L}\p{N}_])/u;
const RESTORED_RE = new RegExp(
  `${WB_L}(?:(?:da|duoc|vua|moi)(?:\\s+(?:da|duoc|vua|moi)){0,2}(?:\\s+[\\p{L}]+)?\\s+(?:cap|tra|mo)\\s+lai|(?:cap|tra|mo)\\s+lai\\s+roi|(?:da|nay|gio)\\s+(?:dung|su\\s+dung|vao)\\s+lai\\s+duoc|(?:dung|su\\s+dung|vao)\\s+lai\\s+duoc\\s+roi|restored|reinstated)${WB_R}`,
  'gu',
);
const RESTORED_BLOCKER_RE = new RegExp(
  `${WB_L}(?:xin|de\\s+nghi|can|muon|mong|chua|khong|cho|hy\\s+vong|phai|khi\\s+nao)(?:\\s+(?:som|se|duoc|phai|nao)){0,5}\\s*$`,
  'u',
);

const SELF_2_LEAD = String.raw`(?:^\s*|(?:^|${WB_L})(?:vi|do|nen|va|roi|hien|hien\s+tai|hom\s+qua|tuan\s+truoc|thang\s+truoc)\s+)`;
const REVOKED_TENSE = String.raw`(?:\s+(?:da|vua|moi)){0,3}`;
const SEAT_NOUN = String.raw`(?:ghe|quyen(?:\s+(?:su\s+)?dung)?|tai\s+khoan|goi|license)`;
const DEPT_OWNER = String.raw`(?:phong|nhom|bo\s+phan|team)\s+(?:em|toi|minh)`;

const REVOKED_SELF_1 = new RegExp(
  `(?:${WB_L}${REVOCATION_TOOL_TOKEN}\\s+(?:cua\\s+)?(?:em|toi|minh)|${SELF_2_LEAD}(?:${SEAT_NOUN}\\s+)?${REVOCATION_TOOL_TOKEN})${REVOKED_TENSE}\\s+(?:bi|duoc)\\s+thu\\s+hoi${WB_R}`,
  'u',
);
const REVOKED_SELF_2 = new RegExp(
  `${SELF_2_LEAD}(?:em|toi|minh)${REVOKED_TENSE}\\s+(?:bi|duoc)\\s+thu\\s+hoi(?:\\s+${SEAT_NOUN})?\\s+${REVOCATION_TOOL_TOKEN}${WB_R}`,
  'u',
);
const REVOKED_SELF_3 = new RegExp(
  `${WB_L}my\\s+${REVOCATION_TOOL_TOKEN}(?:\\s+(?:seat|license|access|account))?\\s+(?:was|were|got|has\\s+been|have\\s+been)(?:\\s+(?:already|just))?\\s+revoked${WB_R}`,
  'u',
);
const REVOKED_DEPT_1 = new RegExp(
  `${WB_L}${REVOCATION_TOOL_TOKEN}\\s+cua\\s+${DEPT_OWNER}${REVOKED_TENSE}\\s+(?:bi|duoc)\\s+thu\\s+hoi${WB_R}`,
  'u',
);
const REVOKED_DEPT_2 = new RegExp(
  `${SELF_2_LEAD}${DEPT_OWNER}${REVOKED_TENSE}\\s+(?:bi|duoc)\\s+thu\\s+hoi(?:\\s+${SEAT_NOUN})?\\s+${REVOCATION_TOOL_TOKEN}${WB_R}`,
  'u',
);
const REVOKED_CLAUSE_SPLIT = new RegExp(`${WB_L}(?:nen|vi\\s+vay|do\\s+do|roi|con|so|then|va|and)${WB_R}`, 'u');
const ONLY_TOOL_NOUN = /^(?:ghe|quyen|tai\s+khoan|goi|seat|license|access|account)?$/u;

const normalizeApostrophes = (text: string): string => text.replace(/[‘’]/gu, "'");

export function isUnaccented(text: string): boolean {
  const folded = fold(text, true);
  return stripMarks(folded) === folded;
}

export function matchesAccentedWord(
  plainPattern: RegExp,
  marked: string,
  plain: boolean,
  accentedPrefix: RegExp,
): boolean {
  const clean = marked.normalize('NFKC').replace(/\p{Mn}/gu, '');
  const norm = stripMarks(clean);
  if (plain) return plainPattern.test(norm);
  const aligned = clean.length === norm.length;
  for (const match of norm.matchAll(new RegExp(plainPattern.source, 'gu'))) {
    if (aligned && accentedPrefix.test(clean.slice(match.index, match.index + match[0].length))) return true;
  }
  return false;
}

export function hasRevocationVerb(withTool: string): boolean {
  return withTool.includes(REVOCATION_TOOL_TOKEN) && REVOKED_VERB_RE.test(stripMarks(withTool));
}

function isRestoredInReason(reason: string): boolean {
  const norm = stripMarks(normalizeApostrophes(fold(reason, true)));
  for (const match of norm.matchAll(RESTORED_RE)) {
    const before = norm.slice(0, match.index);
    if (REVOKED_VERB_RE.test(before) && !RESTORED_BLOCKER_RE.test(before)) return true;
  }
  return false;
}

function hasFearBeforeTool(withTool: string, plain: boolean): boolean {
  const toolAt = withTool.lastIndexOf(REVOCATION_TOOL_TOKEN);
  if (toolAt <= 0) return false;
  return matchesAccentedWord(REVOKED_FEAR_RE, withTool.slice(0, toolAt), plain, ACCENTED_FEAR_RE);
}

function isRevokedNotYet(norm: string, withTool: string, reason: string): boolean {
  const plain = isUnaccented(reason);
  return (
    REVOKED_UNREAL_RE.test(norm) ||
    matchesAccentedWord(REVOKED_CONDITIONAL_RE, withTool, plain, ACCENTED_CONDITIONAL_RE) ||
    hasFearBeforeTool(withTool, plain) ||
    isRestoredInReason(reason)
  );
}

const isDeptRevoked = (norm: string): boolean => REVOKED_DEPT_1.test(norm) || REVOKED_DEPT_2.test(norm);
const isOwnRevoked = (norm: string): boolean =>
  REVOKED_SELF_1.test(norm) || REVOKED_SELF_2.test(norm) || REVOKED_SELF_3.test(norm);

function isOtherToolRevoked(norm: string): boolean {
  const revMatch = REVOKED_VERB_RE.exec(norm);
  if (!revMatch || norm.slice(0, revMatch.index).includes(REVOCATION_TOOL_TOKEN)) return false;
  const afterRev = norm.slice(revMatch.index + revMatch[0].length);
  const toolIdx = afterRev.indexOf(REVOCATION_TOOL_TOKEN);
  if (toolIdx < 0) return false;
  const between = afterRev.slice(0, toolIdx);
  const split = REVOKED_CLAUSE_SPLIT.exec(between);
  if (!split) return false;
  if (split[0] !== 'va' && split[0] !== 'and') return true;
  const afterSplit = between.slice(split.index + split[0].length).trim();
  return afterSplit !== '' && !ONLY_TOOL_NOUN.test(afterSplit);
}

export function classifyRevokedClause(
  withTool: string,
  reason: string,
  baseKind: RevocationBaseKind,
): RevocationClaim | 'USE_BASE' | null {
  if (!withTool.includes(REVOCATION_TOOL_TOKEN)) return null;
  const norm = stripMarks(withTool);
  if (!REVOKED_VERB_RE.test(norm)) return null;
  if (baseKind === 'DENIED') return 'USE_BASE';
  if (isRevokedNotYet(norm, withTool, reason)) return 'REVOKED_NOT_YET';
  if (isDeptRevoked(norm)) return 'REVOKED_DEPT';
  if (isOwnRevoked(norm)) return 'REVOKED';
  if (baseKind === 'AFFIRMED') return 'USE_BASE';
  if (isOtherToolRevoked(norm)) return 'REVOKED_NOT_YET';
  return 'REVOKED_OTHER';
}
