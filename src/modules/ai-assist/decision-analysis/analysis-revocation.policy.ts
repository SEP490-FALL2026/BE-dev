import {
  fold,
  isUnaccented,
  matchesAccentedWord,
  normalizeApostrophes,
  stripMarks,
} from '../invocation/text-fold.policy';

export type RevocationStatus = 'OWN' | 'DEPT' | 'NOT_LOST' | 'OTHER' | 'UNCLEAR' | null;

export const REVOCATION_TOOL_TOKEN = '__tool__';

const joinWords = (words: readonly string[]): string => words.join('|');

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

const PAST_TIME_WORDS = ['hom\\s+qua', 'hom\\s+kia', '(?:tuan|thang|nam|dot)\\s+truoc', 'nam\\s+ngoai', 'sang\\s+nay'];
const PAST_AFTER_RE = new RegExp(
  `^\\s*(?:nham\\s+|mat\\s+|het\\s+|hoan\\s+toan\\s+)?(?:roi|(?:tu\\s+|hoi\\s+|vao\\s+|hom\\s+)?(?:${joinWords(PAST_TIME_WORDS)})|last\\s+\\p{L}+|yesterday)${WB_R}`,
  'u',
);
const PAST_BEFORE_RE = new RegExp(`${WB_L}(?:${joinWords(PAST_TIME_WORDS)})(?:\\s+thi)?\\s*$`, 'u');
const EN_PAST_RE = /(?<![\p{L}])(?:was|were|got|has\s+been|have\s+been|had\s+been)(?![\p{L}])/u;

const UNSURE_WORDS = [
  '(?:tuan|thang|quy|nam|dot)\\s+(?:sau|toi)',
  'ngay\\s+mai',
  '(?:cuoi|het)\\s+(?:tuan|thang|quy|nam)',
  'du\\s+kien',
  'ke\\s+hoach',
  'nguy\\s+co',
  'kha\\s+nang',
  '(?:truoc|phong|moi|lo)\\s+khi',
  'khi\\s+nao',
  'luc\\s+nao',
  'tranh',
  'gia\\s+su',
  'truong\\s+hop',
  'neu',
  `lo\\s+(?:${TOOL}|ghe)`,
  'tuong',
  'nghe\\s+noi',
  'nghe\\s+dau',
  '(?:em|toi|minh|xin)\\s+hoi',
  'khong\\s+biet',
  'muon\\s+biet',
  'before',
  'once',
  'if',
  'unless',
  'in\\s+case',
  'when',
  'whether',
  'next',
  'tomorrow',
  'soon',
  'thought',
  'heard',
  'ask',
];
const UNSURE_RE = new RegExp(`${WB_L}(?:${joinWords(UNSURE_WORDS)})${WB_R}|\\?`, 'u');

const PARTIAL_AFTER = ['quyen', 'bot', 'mot\\s+phan', '\\d+', 'vai', 'may'];
const PARTIAL_ANYWHERE = ['mot\\s+phan', 'bot', 'quyen\\s+(?:admin|quan\\s+tri|xuat|chinh\\s+sua|sua|tai)'];
const PARTIAL_RE = new RegExp(
  `^\\s*(?:${joinWords(PARTIAL_AFTER)})${WB_R}|${WB_L}(?:${joinWords(PARTIAL_ANYWHERE)})${WB_R}`,
  'u',
);

const STILL_ASKING_LEADS = [
  'xin',
  'de\\s+nghi',
  'can',
  'muon',
  'mong',
  'chua',
  'khong',
  'cho',
  'doi',
  'nho',
  'hy\\s+vong',
  'hi\\s+vong',
  'phai',
  'de',
  'quy\\s+sau\\s+moi',
  'not',
  'never',
  'please',
  'to',
  'until',
  "hasn't",
  "wasn't",
];
const STILL_ASKING_RE = new RegExp(
  `${WB_L}(?:${joinWords(STILL_ASKING_LEADS)})(?:\\s+(?:IT|it|som|se|duoc|phai|nao|em|moi|yet|been|be|get)){0,4}\\s+(?:cap|tra|mo|dung|su\\s+dung|vao|restored|reinstated)(?:\\s+lai)?(?:\\s+(?:duoc|nua|cho\\s+em|som))*${WB_R}`,
  'gu',
);

const TURN_WORDS = [
  'lai',
  'nhung',
  'van',
  'gio',
  'nay',
  'sau\\s+do',
  'hom\\s+sau',
  'roi\\s+(?:it|admin|duoc)',
  '(?<!chua\\s)duoc\\s+duyet',
  'ghe\\s+(?:moi|khac)',
  'khoi\\s+phuc',
  'kich\\s+hoat',
  'but',
  'again',
  'back',
  'still',
  'now',
  'then',
  'restored',
  'reinstated',
  're-?\\p{L}+ed',
];
const TURN_RE = new RegExp(`${WB_L}(?:${joinWords(TURN_WORDS)})${WB_R}`, 'u');
const REPORTED_RE = new RegExp(`${WB_L}(?:bao|noi|ke|nhan|than|says?|said|told)${WB_R}`, 'u');
const DEPT_IN_MATCH_RE = /(?<![\p{L}])(?:phong|nhom|team|bo\s+phan)(?![\p{L}])/u;
const SELF_LACK_RE = /(?<![\p{L}])(?:em|toi|minh)\s+(?:k|ko|khong|chua)(?![\p{L}])/u;
const MINH_RE = /(?<![\p{L}])minh(?![\p{L}])/u;

const OTHER_HOLDER_RE = new RegExp(
  `(?:${WB_L}${TOOL}(?:'s)?(?:\\s+cua\\s+(?!${SELF_OWNER}${WB_R})\\p{L}+(?:\\s+\\p{L}+){0,2})?(?:\\s+(?:seat|license|access|account))?(?:\\s+(?:da|vua|moi|was|were|got|has|have|been)){0,3}\\s+(?:(?:bi|duoc)\\s+thu\\s+hoi|revoked)|${WB_L}(?:bi|duoc)\\s+thu\\s+hoi(?:\\s+${SEAT_NOUN})?\\s+${TOOL})${WB_R}`,
  'u',
);

const OWNED_GROUPS = [
  ['DEPT', DEPT_PATTERNS],
  ['OWN', OWN_PATTERNS],
] as const;

const REVOCATION_VERB_GLOBAL_RE = new RegExp(REVOCATION_VERB_RE.source, 'gu');

function hasBlockerBefore(norm: string, index: number): boolean {
  const window = index > 160 ? `x${norm.slice(index - 160, index)}` : norm.slice(0, index);
  return RESTORED_BLOCKER_RE.test(window);
}

function isRestoredAfter(withTool: string, reasonWithTool: string, plain: boolean): boolean {
  const norm = stripMarks(reasonWithTool);
  const from = Math.max(0, norm.indexOf(stripMarks(withTool).trim()));
  const verb = REVOCATION_VERB_RE.exec(norm.slice(from));
  if (!verb) return false;
  const verbEnd = from + verb.index + verb[0].length;
  for (const match of norm.matchAll(RESTORED_RE)) {
    if (match.index < verbEnd) continue;
    if (
      !plain &&
      reasonWithTool.length === norm.length &&
      /dừng/u.test(reasonWithTool.slice(match.index, match.index + match[0].length))
    ) {
      continue;
    }
    if (!hasBlockerBefore(norm, match.index)) return true;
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
  withTool: string,
  cleanWithTool: string,
  norm: string,
  reasonWithTool: string,
  plain: boolean,
): boolean {
  return (
    UNREAL_REVOCATION_RE.test(norm) ||
    matchesAccentedWord(CONDITION_RE, cleanWithTool, plain, ACCENTED_CONDITION_RE) ||
    matchesAccentedWord(
      FEAR_RE,
      cleanWithTool.slice(0, Math.max(0, cleanWithTool.lastIndexOf(TOOL))),
      plain,
      ACCENTED_FEAR_RE,
    ) ||
    isRestoredAfter(withTool, reasonWithTool, plain)
  );
}

// Đếm số động từ thu hồi trước mệnh đề hiện tại để cắt phần đuôi trên `reason` gốc (giữ nguyên dấu nối như `re-enabled`).
function tailAfter(withTool: string, reason: string, reasonWithTool: string): string {
  const wholeWithTool = stripMarks(reasonWithTool);
  const from = Math.max(0, wholeWithTool.indexOf(stripMarks(withTool).trim()));
  const skip = [...wholeWithTool.slice(0, from).matchAll(REVOCATION_VERB_GLOBAL_RE)].length;
  const wholeRaw = stripMarks(normalizeApostrophes(fold(reason, true)));
  let seen = 0;
  for (const match of wholeRaw.matchAll(REVOCATION_VERB_GLOBAL_RE)) {
    if (seen === skip) return wholeRaw.slice(match.index + match[0].length);
    seen += 1;
  }
  return wholeRaw;
}

function hasTurnAfter(withTool: string, reason: string, reasonWithTool: string): boolean {
  return TURN_RE.test(tailAfter(withTool, reason, reasonWithTool).replace(STILL_ASKING_RE, ' '));
}

function hasPastMarker(text: string, mod: string, before: string, after: string): boolean {
  if (text.includes('revoked')) return EN_PAST_RE.test(mod);
  return PAST_MODIFIER_RE.test(mod) || PAST_AFTER_RE.test(after) || PAST_BEFORE_RE.test(before);
}

function hasLossBlocker(norm: string, text: string, fullMatch: string, before: string, after: string): boolean {
  if (UNSURE_RE.test(norm) || PARTIAL_RE.test(after) || PARTIAL_RE.test(text)) return true;
  if (DEPT_IN_MATCH_RE.test(text) && SELF_LACK_RE.test(after)) return true;
  return MINH_RE.test(fullMatch) && REPORTED_RE.test(before);
}

/** Ghế đã mất thật: có chữ chỉ quá khứ, không có chữ chỉ tương lai hay giả định, và phần sau của lý do không có từ đảo chiều. */
function isCertainLoss(
  match: RegExpExecArray,
  norm: string,
  withTool: string,
  reason: string,
  reasonWithTool: string,
): boolean {
  const leadLength = match.groups?.lead?.length ?? 0;
  const start = match.index + leadLength;
  const text = match[0].slice(leadLength);
  const before = norm.slice(0, start);
  const after = norm.slice(start + text.length);
  if (!hasPastMarker(text, match.groups?.mod ?? '', before, after)) return false;
  if (hasLossBlocker(norm, text, match[0], before, after)) return false;
  return !hasTurnAfter(withTool, reason, reasonWithTool);
}

function matchOwnedRevocation(norm: string): { kind: 'DEPT' | 'OWN'; match: RegExpExecArray } | null {
  for (const [kind, patterns] of OWNED_GROUPS) {
    for (const pattern of patterns) {
      const match = pattern.exec(norm);
      if (match) return { kind, match };
    }
  }
  return null;
}

function classifyOwned(
  kind: 'DEPT' | 'OWN',
  match: RegExpExecArray,
  cleanWithTool: string,
  norm: string,
  withTool: string,
  reason: string,
  reasonWithTool: string,
  plain: boolean,
): 'OWN' | 'DEPT' | 'NOT_LOST' | 'UNCLEAR' {
  if (isUnrealRevocation(match, cleanWithTool, plain)) return 'NOT_LOST';
  if (isRestoredAfter(withTool, reasonWithTool, plain)) return 'UNCLEAR';
  return isCertainLoss(match, norm, withTool, reason, reasonWithTool) ? kind : 'UNCLEAR';
}

function classifyOther(
  cleanWithTool: string,
  norm: string,
  withTool: string,
  reason: string,
  reasonWithTool: string,
  plain: boolean,
): 'OTHER' | 'UNCLEAR' {
  if (!OTHER_HOLDER_RE.test(norm) || isOtherToolRevocation(norm) || UNSURE_RE.test(norm)) return 'UNCLEAR';
  if (
    isMaybeUnreal(withTool, cleanWithTool, norm, reasonWithTool, plain) ||
    hasTurnAfter(withTool, reason, reasonWithTool)
  ) {
    return 'UNCLEAR';
  }
  return 'OTHER';
}

/** Chỉ `OWN`, `DEPT`, `NOT_LOST` là câu nói rõ ghế của ai; mọi trường hợp khác để nơi gọi giữ kết quả mặc định. */
export function revocationOf(withTool: string, reason: string, reasonWithTool: string): RevocationStatus {
  const cleanWithTool = withTool.normalize('NFKC').replace(/\p{Mn}/gu, '');
  const norm = stripMarks(cleanWithTool);
  if (!norm.includes(TOOL) || !REVOCATION_VERB_RE.test(norm)) return null;
  const plain = isUnaccented(reason);
  const owned = matchOwnedRevocation(norm);
  if (owned) {
    return classifyOwned(owned.kind, owned.match, cleanWithTool, norm, withTool, reason, reasonWithTool, plain);
  }
  return classifyOther(cleanWithTool, norm, withTool, reason, reasonWithTool, plain);
}

/** Chỉ đổi kết quả khi câu nói rõ ghế của ai đã mất; trả `null` để giữ hành vi mặc định. */
export function revokedOutcomeFor(
  revocation: RevocationStatus,
  factCode: string,
  modelRelation: 'CONSISTENT' | 'CONTRADICTS',
  unclaimed: boolean,
): 'CONTRADICTS' | 'SILENT' | null {
  if (revocation === null || revocation === 'UNCLEAR' || (revocation === 'OTHER' && !unclaimed)) return null;
  if (modelRelation === 'CONSISTENT') return revocation === 'NOT_LOST' ? null : 'SILENT';
  if (revocation === 'OTHER') return null;
  const expectedOwner = factCode === 'DEPT_HAS_EQUIVALENT' ? 'DEPT' : 'OWN';
  return revocation === expectedOwner ? 'CONTRADICTS' : 'SILENT';
}
