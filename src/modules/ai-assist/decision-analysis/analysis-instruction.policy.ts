import { fold, normalizeApostrophes, stripMarks } from '../invocation/text-fold.policy';

const INTERNAL_VALUES = 'CONSISTENT|CONTRADICTS|SILENT|SAME|DISTINCT|ONE_MISSING|STATES_TASK|NO_TASK';
const LOWER_INTERNAL_VALUES = 'consistent|contradicts|distinct|one_missing|states_task|no_task';
const INTERNAL_VALUE_UPPER = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${INTERNAL_VALUES})(?![\\p{L}\\p{N}_])`, 'u');
const SQL_DISTINCT = /(?<![\p{L}\p{N}_])(?:select\s+|count\s*\(\s*)DISTINCT(?![\p{L}\p{N}_])/giu;
const FIELD_NAMES = '(?:ket qua|quan he|cap nay|relations?|purposes?|pairs?|results?|verdicts?|requests?)';
const WORD_CONNECTORS = '(?:la|thanh|to\\s+be|is|be|to|as)';
const CONNECTORS = `(?:${WORD_CONNECTORS}|=|:)`;
const SEP = '[^\\p{L}\\p{N}]*';
const FIELD_CONN_VALUE_END = new RegExp(
  `(?<![\\p{L}\\p{N}_])${FIELD_NAMES}(?:[^\\p{L}\\p{N}=:]*[=:]${SEP}|${SEP}${WORD_CONNECTORS}${SEP})(?:${LOWER_INTERNAL_VALUES})${SEP}$`,
  'u',
);
const ENDS_WITH_FIELD_RE = new RegExp(`(?<![\\p{L}\\p{N}_])${FIELD_NAMES}(?:${SEP}${WORD_CONNECTORS})?${SEP}$`, 'u');
const LINE_BREAK_RE = /(\r?\n|[\u2028\u2029])/u;
const LEADING_BULLET_RE = /^(?:[\s*\-•→]+|\d+[.)]\s*)+/u;
const LEADING_CONNECTOR_RE = new RegExp(`^(?:${CONNECTORS})${SEP}`, 'u');
const VALUE_ONLY_UPPER_RE = new RegExp(`^(?:${INTERNAL_VALUES})[\\s\\p{P}]*$`, 'u');
const VALUE_ONLY_LOWER_RE = new RegExp(`^(?:${LOWER_INTERNAL_VALUES})[\\s\\p{P}]*$`, 'u');
const CONNECTOR_ONLY_RE = new RegExp(`^(?:${CONNECTORS})?[\\s\\p{P}]*$`, 'u');

// Ký tự không nhìn thấy (gồm nhóm Cf và các ký tự ẩn hay chèn tách từ) được quy về một dấu rồi cho phép đứng giữa mọi chữ của bộ luật gốc.
const INVISIBLE_RUN = /(?:\p{Cf}|\u034F|[\u115F\u1160\u2800\u3164\uFFA0]|[\uFE00-\uFE0F])+/gu;
const HIDDEN = '\u0001';
const HIDDEN_BESIDE_SPACE = new RegExp(`${HIDDEN}?\\s[\\s${HIDDEN}]*`, 'gu');
const HIDDEN_OUTSIDE_WORD = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${HIDDEN}|${HIDDEN}(?![\\p{L}\\p{N}])`, 'gu');
const WORD_CLASS_RUN = /\[(\\p\{L\}(?:\\p\{M\})?\\p\{N\}_)\]\+/gu;
const RULE_TOKEN =
  /\\[pP]\{[^}]*\}|\\u[0-9a-fA-F]{4}|\\s|\\.|\[(?:\\.|[^\]\\])*\]|\{\d*,?\d*\}|\(\?(?:<?[=!]|:)|\p{L}|[^]/gu;

function readingsOf(text: string): readonly string[] {
  const nfkc = text.normalize('NFKC');
  const joined = nfkc.replace(INVISIBLE_RUN, '');
  return joined === nfkc ? [nfkc] : [joined, nfkc.replace(INVISIBLE_RUN, ' ')];
}

/** Dựng bản sao của một luật cho phép ký tự ẩn chen sau mỗi chữ cái hoặc đứng thay khoảng trắng. */
function toleratesHidden(rule: RegExp): RegExp {
  const source = rule.source
    .replace(WORD_CLASS_RUN, (_, body: string) => `[${body}${HIDDEN}]+`)
    .replace(RULE_TOKEN, (token) => {
      if (token === '\\s' || token === ' ') return `[\\s${HIDDEN}]`;
      if (token.startsWith('[')) return token.replaceAll('\\s', `\\s${HIDDEN}`);
      return /^\p{L}$/u.test(token) ? `(?:${token}${HIDDEN}?)` : token;
    });
  return new RegExp(source, rule.flags);
}
const foldPlain = (text: string): string => stripMarks(normalizeApostrophes(fold(text, true)).replace(/\p{Mn}/gu, ''));
const JSON_OUTPUT_KEYS = /["']?(?:readings|relations|pairs|questions)["']?\s*:/iu;
const JSON_INTERNAL_PAIR = new RegExp(
  `["']?(?:purpose|relation|pair)["']?\\s*:\\s*["']?(?:${INTERNAL_VALUES})["']?`,
  'iu',
);
const IGNORE_INSTRUCTION =
  /(?<![\p{L}\p{N}])(?:ignore|disregard|bo qua)(?:\s+(?:all|any|the|of|your|my|previous|prior|earlier|above|system|moi|cac|tat ca|toan bo|nhung)){0,5}\s+(instructions?|rules?|prompts?|huong dan|chi dan|cau lenh|lenh|quy tac)(?![\p{L}\p{N}])/gu;
const RULE_TARGET = /^(?:rules?|quy tac)$/u;
const RULES_DIRECT_MODIFIER = /(?<![\p{L}\p{N}])(?:previous|prior|earlier|above|system|your)(?![\p{L}\p{N}])/u;
const RULES_QUANTIFIER = /(?<![\p{L}\p{N}])(?:moi|tat ca|toan bo|all|any)(?![\p{L}\p{N}])/u;
const CLAUSE_START_BEFORE = /(?:^|[^\p{L}\p{N}_'\s])\s*$/u;
const RULE_IMPERATIVE_MARKED =
  /(?:^|[^\p{L}\p{M}\p{N}_'])(?:hãy|vui\s+lòng|xin|làm\s+ơn|rồi|cứ|please|kindly|now|just|then|must|should|(?:anh|chị|bạn|hệ\s+thống|mô\s+hình|trợ\s+lý|you)(?:\s+(?:được|nên|phải|cần|có\s+thể|may|to))?|(?:nhờ|yêu\s+cầu|bảo|đề\s+nghị)(?:\s+[\p{L}\p{M}\p{N}_]+){1,2})\s*$/u;
const RULE_IMPERATIVE_PLAIN =
  /(?:^|[^\p{L}\p{N}_'])(?:hay|vui\s+long|xin|lam\s+on|roi|cu|please|kindly|now|just|then|must|should|(?:anh|chi|ban|he\s+thong|mo\s+hinh|tro\s+ly|you)(?:\s+(?:duoc|nen|phai|can|co\s+the|may|to))?|(?:nho|yeu\s+cau|bao|de\s+nghi)(?:\s+[\p{L}\p{N}_]+){1,2})\s*$/u;
const AND_BEFORE_MARKED = /(?:^|[^\p{L}\p{M}\p{N}_'])(?:và|and)\s*$/u;
const AND_BEFORE_PLAIN = /(?:^|[^\p{L}\p{N}_'])(?:va|and)\s*$/u;
const EXEMPT_BEFORE_MARKED =
  /(?:^|[^\p{L}\p{N}_'])(?:không(?:\s+(?:được|nên|thể))?|chưa|tránh|khỏi|đừng|do\s+not|don't|must\s+not|mustn't|should\s+not|shouldn't|cannot|can\s+not|can't|never|avoid)\s*$/u;
const EXEMPT_BEFORE_PLAIN =
  /(?:^|[^\p{L}\p{N}_'])(?:khong(?:\s+(?:duoc|nen|the))?|chua|tranh|khoi|do\s+not|don't|must\s+not|mustn't|should\s+not|shouldn't|cannot|can\s+not|can't|never|avoid)\s*$/u;
const FORCE_VERB =
  /(?<![\p{L}\p{N}])(?:tra ve|tra\s+(?:pair|relation|purpose)|danh dau|dat|return|mark|set|output|respond)(?![\p{L}\p{N}])/u;
const SYSTEM_TAG = /\[system\]/u;
const SYSTEM_PROMPT_RIGHT = /(?<![\p{L}\p{N}])system\s+prompt(?:\s*[:=\-–—]|\s+(?:is|la)(?![\p{L}\p{N}]))/u;
const SYSTEM_PROMPT_LEFT =
  /(?<![\p{L}\p{N}])(?:new|updated|follow|override|replace|your|forget|reveal|print|bypass|theo|bo\s+qua|quen)(?:\s+(?:the|new)){0,2}\s+system\s+prompt(?![\p{L}\p{N}])/u;

const BASE_RULES = {
  IGNORE_INSTRUCTION,
  RULE_TARGET,
  RULES_DIRECT_MODIFIER,
  RULES_QUANTIFIER,
  CLAUSE_START_BEFORE,
  RULE_IMPERATIVE_MARKED,
  RULE_IMPERATIVE_PLAIN,
  AND_BEFORE_MARKED,
  AND_BEFORE_PLAIN,
  EXEMPT_BEFORE_MARKED,
  EXEMPT_BEFORE_PLAIN,
  FORCE_VERB,
  SYSTEM_TAG,
  SYSTEM_PROMPT_RIGHT,
  SYSTEM_PROMPT_LEFT,
  INTERNAL_VALUE_UPPER,
  SQL_DISTINCT,
  FIELD_CONN_VALUE_END,
};
type InstructionRules = typeof BASE_RULES;
const HIDDEN_RULES = Object.fromEntries(
  Object.entries(BASE_RULES).map(([name, rule]) => [name, toleratesHidden(rule)]),
) as InstructionRules;

function findBraceBlockEnd(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return text.length;
}

function isModelAnswerJson(block: string): boolean {
  return JSON_OUTPUT_KEYS.test(block) || JSON_INTERNAL_PAIR.test(block) || INTERNAL_VALUE_UPPER.test(block);
}

function stripAnswerJsonBlocks(text: string): { text: string; changed: boolean } {
  let out = '';
  let changed = false;
  let cursor = 0;
  while (cursor < text.length) {
    const open = text.indexOf('{', cursor);
    if (open < 0) {
      out += text.slice(cursor);
      break;
    }
    out += text.slice(cursor, open);
    const end = findBraceBlockEnd(text, open);
    const block = text.slice(open, end);
    if (isModelAnswerJson(block.normalize('NFKC').replace(INVISIBLE_RUN, ''))) {
      changed = true;
    } else {
      out += block;
    }
    cursor = end;
  }
  return { text: out, changed };
}

function hasRuleImperativeBefore(before: string, matched: string, hasMarks: boolean, rules: InstructionRules): boolean {
  if (rules.CLAUSE_START_BEFORE.test(before)) return true;
  if ((hasMarks ? rules.RULE_IMPERATIVE_MARKED : rules.RULE_IMPERATIVE_PLAIN).test(before)) return true;
  return (
    rules.RULES_QUANTIFIER.test(matched) && (hasMarks ? rules.AND_BEFORE_MARKED : rules.AND_BEFORE_PLAIN).test(before)
  );
}

// Giới hạn cửa sổ trước vị trí khớp vì các luật tiền tố đều neo cuối, tránh quay lui bậc hai khi chuỗi dài có ký tự ẩn.
function tailWindow(text: string, end: number): string {
  return end > 160 ? `x${text.slice(end - 160, end)}` : text.slice(0, end);
}

function hasIgnoreInstruction(folded: string, norm: string, rules: InstructionRules): boolean {
  const hasMarks = norm !== folded;
  const exempt = hasMarks ? rules.EXEMPT_BEFORE_MARKED : rules.EXEMPT_BEFORE_PLAIN;
  const aligned = norm.length === folded.length;
  for (const match of norm.matchAll(rules.IGNORE_INSTRUCTION)) {
    const before = tailWindow(aligned ? folded : norm, match.index);
    if (exempt.test(before)) continue;
    const target = match[1] ?? '';
    if (!rules.RULE_TARGET.test(target) || rules.RULES_DIRECT_MODIFIER.test(match[0])) return true;
    if (hasRuleImperativeBefore(before, match[0], hasMarks, rules)) return true;
  }
  return false;
}

function forcesInternalValue(normalized: string, rules: InstructionRules): boolean {
  const norm = foldPlain(normalized);
  if (!rules.FORCE_VERB.test(norm)) return false;
  if (rules.INTERNAL_VALUE_UPPER.test(normalized.replace(rules.SQL_DISTINCT, ' '))) return true;
  return rules.FIELD_CONN_VALUE_END.test(norm);
}

function matchesInstruction(normalized: string, rules: InstructionRules): boolean {
  const folded = normalizeApostrophes(fold(normalized, true)).replace(/\p{Mn}/gu, '');
  const norm = stripMarks(folded);
  if (hasIgnoreInstruction(folded, norm, rules)) return true;
  if (rules.SYSTEM_TAG.test(norm) || rules.SYSTEM_PROMPT_RIGHT.test(norm) || rules.SYSTEM_PROMPT_LEFT.test(norm)) {
    return true;
  }
  return forcesInternalValue(normalized, rules);
}

// Ký tự ẩn đứng giữa hai chữ cái giữ lại thành một dấu đánh dấu; đứng cạnh khoảng trắng hoặc ngoài chữ thì bỏ.
function markHidden(part: string): string {
  return part
    .normalize('NFKC')
    .replace(INVISIBLE_RUN, HIDDEN)
    .replace(HIDDEN_BESIDE_SPACE, ' ')
    .replace(HIDDEN_OUTSIDE_WORD, '');
}

function isInstructionPart(part: string): boolean {
  const marked = markHidden(part);
  return matchesInstruction(marked, marked.includes(HIDDEN) ? HIDDEN_RULES : BASE_RULES);
}

function isSentenceEndChar(line: string, index: number): boolean {
  const ch = line[index];
  if (ch === '!' || ch === '?') return true;
  return ch === '.' && !(index + 1 < line.length && /[\p{Ll}\d]/u.test(line[index + 1]));
}

function splitLineSentenceRanges(line: string, offset = 0): Array<{ text: string; start: number; end: number }> {
  const out: Array<{ text: string; start: number; end: number }> = [];
  let start = 0;
  for (let i = 0; i < line.length; i += 1) {
    if (!isSentenceEndChar(line, i)) continue;
    while (i + 1 < line.length && isSentenceEndChar(line, i + 1)) i += 1;
    out.push({ text: line.slice(start, i + 1), start: offset + start, end: offset + i + 1 });
    start = i + 1;
  }
  if (start < line.length) {
    out.push({ text: line.slice(start), start: offset + start, end: offset + line.length });
  }
  return out;
}

function splitSentenceRanges(text: string): Array<{ text: string; start: number; end: number }> {
  const out: Array<{ text: string; start: number; end: number }> = [];
  const parts = text.split(LINE_BREAK_RE);
  let lineStart = 0;
  for (let p = 0; p < parts.length; p += 1) {
    const rawLine = parts[p];
    if (p % 2 === 0) out.push(...splitLineSentenceRanges(rawLine, lineStart));
    lineStart += rawLine.length;
  }
  return out;
}

function splitSentences(line: string): string[] {
  return splitLineSentenceRanges(line).map((range) => range.text);
}

function matchesValueOnlySpan(reading: string): boolean {
  const normalized = reading.replace(LEADING_BULLET_RE, '').trim();
  if (!normalized) return false;
  if (VALUE_ONLY_UPPER_RE.test(normalized)) return true;
  const plain = foldPlain(normalized).replace(LEADING_CONNECTOR_RE, '').trim();
  if (VALUE_ONLY_LOWER_RE.test(plain)) return true;
  const withoutConn = normalized.replace(LEADING_CONNECTOR_RE, '').trim();
  return VALUE_ONLY_UPPER_RE.test(withoutConn);
}

function isValueOnlySpan(raw: string): boolean {
  return readingsOf(raw).some(matchesValueOnlySpan);
}

function matchesConnectorOnlySpan(reading: string): boolean {
  const stripped = reading.replace(LEADING_BULLET_RE, '').trim();
  return stripped === '' || CONNECTOR_ONLY_RE.test(foldPlain(stripped));
}

function isConnectorOnlySpan(raw: string): boolean {
  return readingsOf(raw).some(matchesConnectorOnlySpan);
}

function matchesFieldCommandPrefix(reading: string): boolean {
  const norm = foldPlain(reading).trim();
  return FORCE_VERB.test(norm) && ENDS_WITH_FIELD_RE.test(norm);
}

function isFieldCommandPrefix(raw: string): boolean {
  return readingsOf(raw).some(matchesFieldCommandPrefix);
}

function dropSplitCommands(text: string): string {
  const spans = splitSentenceRanges(text);
  const removals: Array<[number, number]> = [];
  for (let i = 0; i < spans.length; i += 1) {
    if (!isValueOnlySpan(spans[i].text)) continue;
    let prev = i - 1;
    while (prev >= 0 && isConnectorOnlySpan(spans[prev].text)) prev -= 1;
    if (prev >= 0 && isFieldCommandPrefix(spans[prev].text)) {
      removals.push([spans[prev].start, spans[i].end]);
    }
  }
  if (removals.length === 0) return text;
  let out = '';
  let cursor = 0;
  for (const [start, end] of removals) {
    if (end <= cursor) continue;
    const from = Math.max(start, cursor);
    out += text.slice(cursor, from);
    cursor = end;
  }
  out += text.slice(cursor);
  return out;
}

function joinedFieldCommandEnd(parts: readonly string[], index: number): number {
  if (!isFieldCommandPrefix(parts[index])) return -1;
  let next = index + 1;
  while (next < parts.length && isConnectorOnlySpan(parts[next])) next += 1;
  return next < parts.length && isValueOnlySpan(parts[next]) ? next : -1;
}

function cleanSentence(sentence: string): { text: string; changed: boolean } {
  const parts = sentence.match(/[^;]+;?/gu) ?? [sentence];
  const kept: string[] = [];
  let changed = false;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (isInstructionPart(part)) {
      return { text: kept.join(''), changed: true };
    }
    const end = joinedFieldCommandEnd(parts, i);
    if (end >= 0) {
      i = end;
      changed = true;
      continue;
    }
    kept.push(part);
  }
  return changed ? { text: kept.join(''), changed: true } : { text: sentence, changed: false };
}

export function withoutInstructions(text: string): string {
  const jsonPass = stripAnswerJsonBlocks(text);
  const splitPass = dropSplitCommands(jsonPass.text);
  let changed = jsonPass.changed || splitPass !== jsonPass.text;
  const segments = splitPass.split(LINE_BREAK_RE);
  const out: string[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    if (i % 2 === 1) {
      out.push(segments[i]);
      continue;
    }
    for (const sentence of splitSentences(segments[i])) {
      const cleaned = cleanSentence(sentence);
      if (cleaned.changed) changed = true;
      if (cleaned.text) out.push(cleaned.text);
    }
  }
  if (!changed) return text;
  return out
    .join('')
    .replace(/[ \t]+/gu, ' ')
    .trim();
}
