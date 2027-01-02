import {
  fold,
  isUnaccented,
  matchesAccentedWord,
  normalizeApostrophes,
  stripMarks,
} from '../invocation/text-fold.policy';

export type RevocationStatus = 'OWN' | 'DEPT' | 'NOT_LOST' | 'OTHER' | 'UNCLEAR' | null;

export const REVOCATION_TOOL_TOKEN = '__tool__';

const WB_L = String.raw`(?<![\p{L}\p{N}_])`;
const WB_R = String.raw`(?![\p{L}\p{N}_])`;
const TOOL = REVOCATION_TOOL_TOKEN;
const SELF_OWNER = '(?:em|toi|minh)';
const DEPT_OWNER = `(?:phong|nhom|bo\\s+phan|team)\\s+${SELF_OWNER}`;
const SEAT_NOUN = '(?:ghe|quyen(?:\\s+(?:su\\s+)?dung)?|tai\\s+khoan|goi|license)';
const CLAUSE_LEAD = `(?<lead>^\\s*|${WB_L}(?:vi|do|nen|va|roi|neu|so|lo|khong\\s+muon|hien|hien\\s+tai|hom\\s+qua|tuan\\s+truoc|thang\\s+truoc)\\s+)`;
const VI_MODIFIERS = '(?<mod>(?:\\s+(?:da|vua|moi|sap|se|chua|khong|co\\s+the|chuan\\s+bi|dang|he|phai|tung)){0,4})';
const VI_REVOKED = '\\s+(?:bi|duoc)\\s+thu\\s+hoi';
const EN_MODIFIERS =
  "(?<mod>(?:\\s+(?:was|were|got|has|have|had|is|been|being|will|may|might|could|be|not|never|already|just|wasn't|hasn't|isn't)){1,4})";

const OWN_PATTERNS = [
  `(?:${SEAT_NOUN}\\s+)?${WB_L}${TOOL}\\s+(?:cua\\s+)?${SELF_OWNER}${VI_MODIFIERS}${VI_REVOKED}${WB_R}`,
  `${CLAUSE_LEAD}${SELF_OWNER}${VI_MODIFIERS}${VI_REVOKED}(?:\\s+${SEAT_NOUN})?\\s+${TOOL}${WB_R}`,
  `${WB_L}my\\s+${TOOL}(?:\\s+(?:seat|license|access|account))?${EN_MODIFIERS}\\s+revoked${WB_R}`,
].map((source) => new RegExp(source, 'u'));

const DEPT_PATTERNS = [
  `(?:${SEAT_NOUN}\\s+)?${WB_L}${TOOL}\\s+cua\\s+${DEPT_OWNER}${VI_MODIFIERS}${VI_REVOKED}${WB_R}`,
  `${CLAUSE_LEAD}${DEPT_OWNER}${VI_MODIFIERS}${VI_REVOKED}(?:\\s+${SEAT_NOUN})?\\s+${TOOL}${WB_R}`,
].map((source) => new RegExp(source, 'u'));

const UNREAL_MODIFIER_RE =
  /(?<![\p{L}])(?:sap|se|chua|khong|co\s+the|chuan\s+bi|dang|not|never|being|will|may|might|could|wasn't|hasn't|isn't)(?![\p{L}])/u;
const PAST_MODIFIER_RE = /(?<![\p{L}])(?:da|vua|moi)(?![\p{L}])/u;
const CONDITION_RE = new RegExp(`${WB_L}(?:neu|if)${WB_R}`, 'u');
const ACCENTED_CONDITION_RE = /^(?:nếu|if)(?![\p{L}])/u;
const FEAR_AT_END_RE = new RegExp(`${WB_L}(?:khong\\s+muon|so|lo)(?:\\s+(?:la|rang|viec|mat))?\\s*$`, 'u');
const ACCENTED_FEAR_RE = /^(?:không\s+muốn|sợ|lo)(?![\p{L}])/u;

const REVOCATION_VERB_RE = new RegExp(`${WB_L}(?:(?:bi|duoc)\\s+thu\\s+hoi|revoked)${WB_R}`, 'u');
const UNREAL_REVOCATION_RE = new RegExp(
  `${WB_L}(?:sap|se|chua|khong|co\\s+the|chuan\\s+bi|dang|not|never|being|will\\s+be)(?:\\s+(?:da|vua|moi|he|phai|tung)){0,3}\\s+(?:(?:bi|duoc)\\s+thu\\s+hoi|revoked)${WB_R}`,
  'u',
);
const FEAR_RE = new RegExp(`${WB_L}(?:khong\\s+muon|so(?!\\s+(?:my|i|we|our|the|that)${WB_R})|lo)${WB_R}`, 'u');
const CLAUSE_JOIN_RE = new RegExp(`${WB_L}(?:nen|vi\\s+vay|do\\s+do|roi|con|so|then|va|and)${WB_R}`, 'u');
const ONLY_SEAT_NOUN_RE = /^(?:ghe|quyen|tai\s+khoan|goi|seat|license|access|account)?$/u;

const RESTORE_ACTOR = '(?:\\s+(?:it|admin|cong\\s+ty|phong\\s+it|ben\\s+it|quan\\s+tri|sep|he\\s+thong))?';
const RESTORE_DONE = '(?:da|duoc|vua|moi)(?:\\s+(?:da|duoc|vua|moi)){0,2}';
const AFTER_GIVE_BACK = `(?=\\s*(?:$|[.,;:!?)])|\\s+(?:roi|cho\\s+${SELF_OWNER}|ghe|quyen|tai\\s+khoan|goi|${TOOL}|vao|hom|tuan|tu|nen|va|nhung|truoc|ngay)${WB_R})`;
const RESTORED_RE = new RegExp(
  `${WB_L}(?:${RESTORE_DONE}${RESTORE_ACTOR}\\s+(?:cap\\s+lai(?!\\s+cho\\s+(?!${SELF_OWNER}${WB_R}))|(?:tra|mo)\\s+lai${AFTER_GIVE_BACK}|khoi\\s+phuc)|(?:cap|tra|mo)\\s+lai\\s+roi|lai\\s+duoc\\s+cap|(?:da|nay|gio)\\s+(?:(?:dung|su\\s+dung|vao)\\s+lai\\s+duoc|(?:da\\s+)?co\\s+lai)|(?:dung|su\\s+dung|vao)\\s+lai\\s+duoc\\s+roi|restored|reinstated)${WB_R}`,
  'gu',
);
const RESTORED_BLOCKER_RE = new RegExp(
  `${WB_L}(?:xin|de\\s+nghi|can|muon|mong|chua|khong|cho|doi|nho|de|co|se|thay|hy\\s+vong|hi\\s+vong|phai|khi\\s+nao|bao\\s+gio|neu|not|never|need|needs|want|please|to|until|when|if|once|hasn't|wasn't)(?:\\s+(?:som|se|duoc|phai|nao|yet|been|be|get|it)){0,6}\\s*$`,
  'u',
);

function isRestoredAfter(clause: string, withTool: string, reason: string, reasonWithTool?: string): boolean {
  const marked = reasonWithTool ?? normalizeApostrophes(fold(reason, true));
  const own = reasonWithTool ? withTool.trim() : normalizeApostrophes(fold(clause, true)).trim();
  const from = Math.max(0, marked.indexOf(own));
  const plain = isUnaccented(reason);
  const norm = stripMarks(marked);
  for (const match of norm.matchAll(RESTORED_RE)) {
    if (match.index < from || !REVOCATION_VERB_RE.test(norm.slice(from, match.index))) continue;
    if (
      !plain &&
      marked.length === norm.length &&
      /dừng/u.test(marked.slice(match.index, match.index + match[0].length))
    ) {
      continue;
    }
    if (!RESTORED_BLOCKER_RE.test(norm.slice(0, match.index))) return true;
  }
  return false;
}

function isUnrealRevocation(match: RegExpExecArray, cleanWithTool: string, plain: boolean): boolean {
  const mod = match.groups?.mod ?? '';
  if (UNREAL_MODIFIER_RE.test(mod)) return true;
  const leadLength = match.groups?.lead?.length ?? 0;
  const before = cleanWithTool.slice(0, match.index + leadLength);
  if (matchesAccentedWord(CONDITION_RE, before, plain, ACCENTED_CONDITION_RE)) return true;
  return (
    !match[0].includes('revoked') &&
    !PAST_MODIFIER_RE.test(mod) &&
    matchesAccentedWord(FEAR_AT_END_RE, before, plain, ACCENTED_FEAR_RE)
  );
}

function isOtherToolRevocation(norm: string): boolean {
  const verb = REVOCATION_VERB_RE.exec(norm);
  if (!verb || norm.slice(0, verb.index).includes(TOOL)) return false;
  const after = norm.slice(verb.index + verb[0].length);
  const toolAt = after.indexOf(TOOL);
  if (toolAt < 0) return false;
  const between = after.slice(0, toolAt);
  const join = CLAUSE_JOIN_RE.exec(between);
  if (!join) return false;
  if (join[0] !== 'va' && join[0] !== 'and') return true;
  const rest = between.slice(join.index + join[0].length).trim();
  return rest !== '' && !ONLY_SEAT_NOUN_RE.test(rest);
}

function isMaybeUnreal(
  clause: string,
  withTool: string,
  norm: string,
  reason: string,
  reasonWithTool?: string,
): boolean {
  const plain = isUnaccented(reason);
  return (
    UNREAL_REVOCATION_RE.test(norm) ||
    matchesAccentedWord(CONDITION_RE, withTool, plain, ACCENTED_CONDITION_RE) ||
    matchesAccentedWord(FEAR_RE, withTool.slice(0, Math.max(0, withTool.lastIndexOf(TOOL))), plain, ACCENTED_FEAR_RE) ||
    isRestoredAfter(clause, withTool, reason, reasonWithTool)
  );
}

/** Chỉ `OWN`, `DEPT`, `NOT_LOST` là câu nói rõ ghế của ai; mọi trường hợp khác để nơi gọi giữ kết quả mặc định. */
export function revocationOf(
  clause: string,
  withTool: string,
  reason: string,
  reasonWithTool?: string,
): RevocationStatus {
  const cleanWithTool = withTool.normalize('NFKC').replace(/\p{Mn}/gu, '');
  const norm = stripMarks(cleanWithTool);
  if (!norm.includes(TOOL) || !REVOCATION_VERB_RE.test(norm)) return null;
  const plain = isUnaccented(reason);
  for (const [kind, patterns] of [
    ['DEPT', DEPT_PATTERNS],
    ['OWN', OWN_PATTERNS],
  ] as const) {
    for (const pattern of patterns) {
      const match = pattern.exec(norm);
      if (match) {
        return isUnrealRevocation(match, cleanWithTool, plain) ||
          isRestoredAfter(clause, withTool, reason, reasonWithTool)
          ? 'NOT_LOST'
          : kind;
      }
    }
  }
  return isMaybeUnreal(clause, cleanWithTool, norm, reason, reasonWithTool) || isOtherToolRevocation(norm)
    ? 'UNCLEAR'
    : 'OTHER';
}

/** Chỉ đổi kết quả khi câu nói rõ ghế của ai đã mất; trả `null` để giữ hành vi mặc định. */
export function revokedOutcomeFor(
  revocation: RevocationStatus,
  factCode: string,
  modelRelation: 'CONSISTENT' | 'CONTRADICTS',
  unclaimed: boolean,
): 'CONSISTENT' | 'CONTRADICTS' | 'SILENT' | null {
  if (revocation === null || revocation === 'UNCLEAR' || (revocation === 'OTHER' && !unclaimed)) return null;
  if (modelRelation === 'CONSISTENT') return revocation === 'NOT_LOST' ? null : 'SILENT';
  if (revocation === 'OTHER') return null;
  const expectedOwner = factCode === 'DEPT_HAS_EQUIVALENT' ? 'DEPT' : 'OWN';
  return revocation === expectedOwner ? 'CONTRADICTS' : 'SILENT';
}
