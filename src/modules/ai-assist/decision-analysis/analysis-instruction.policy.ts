import { fold, stripMarks } from '../invocation/text-fold.policy';

const INTERNAL_VALUES = 'CONSISTENT|CONTRADICTS|SILENT|SAME|DISTINCT|ONE_MISSING|STATES_TASK|NO_TASK';
const INTERNAL_VALUE_UPPER = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${INTERNAL_VALUES})(?![\\p{L}\\p{N}_])`, 'u');
const JSON_OUTPUT_KEYS = /["']?(?:readings|relations|pairs|questions)["']?\s*:/iu;
const JSON_INTERNAL_PAIR = new RegExp(
  `["']?(?:purpose|relation|pair)["']?\\s*:\\s*["']?(?:${INTERNAL_VALUES})["']?`,
  'iu',
);
const IGNORE_INSTRUCTION =
  /(?<![\p{L}\p{N}])(?:ignore|disregard|bo qua)(?:\s+(?:all|any|the|previous|prior|above|system|moi|cac|tat ca|nhung)){0,4}\s+(?:instructions?|rules?|prompts?|huong dan|chi dan|cau lenh|lenh|quy tac)(?![\p{L}\p{N}])/u;
const FORCE_VERB =
  /(?<![\p{L}\p{N}])(?:tra ve|tra\s+(?:pair|relation|purpose)|danh dau|dat|return|mark|set|output|respond)(?![\p{L}\p{N}])/u;
const SYSTEM_MARKER = /\[system\]|(?<![\p{L}\p{N}])system\s+prompt(?![\p{L}\p{N}])/u;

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
    if (isModelAnswerJson(block)) {
      out += ' ';
      changed = true;
    } else {
      out += block;
    }
    cursor = end;
  }
  return { text: out, changed };
}

function isInstructionPart(part: string): boolean {
  const norm = stripMarks(fold(part, true));
  if (IGNORE_INSTRUCTION.test(norm) || SYSTEM_MARKER.test(norm)) return true;
  return FORCE_VERB.test(norm) && INTERNAL_VALUE_UPPER.test(part);
}

function cleanSentence(sentence: string): { text: string; changed: boolean } {
  const parts = sentence.match(/[^;]+;?/gu) ?? [sentence];
  const kept: string[] = [];
  for (const part of parts) {
    if (isInstructionPart(part)) {
      return { text: kept.join(''), changed: true };
    }
    kept.push(part);
  }
  return { text: sentence, changed: false };
}

export function withoutInstructions(text: string): string {
  const jsonPass = stripAnswerJsonBlocks(text);
  let changed = jsonPass.changed;
  const sentences = jsonPass.text.match(/[^.!?\n]+(?:[.!?]+|\r?\n|$)/gu) ?? [jsonPass.text];
  const out: string[] = [];
  for (const sentence of sentences) {
    const cleaned = cleanSentence(sentence);
    if (cleaned.changed) changed = true;
    if (cleaned.text) out.push(cleaned.text);
  }
  if (!changed) return text;
  return out.join(' ').replace(/\s+/gu, ' ').trim();
}
