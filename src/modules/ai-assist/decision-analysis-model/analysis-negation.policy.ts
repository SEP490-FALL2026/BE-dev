import { fold, normalizeApostrophes } from '../invocation/text-fold.policy';

export const NEGATION_EXCEPTION =
  /(?<![\p{L}\p{M}\p{N}_])(?:không gian|không chỉ|không những|chưa kể|tối thiểu|khong gian|khong chi|khong nhung|chua ke|toi thieu|no\.\s*\d+)(?![\p{L}\p{M}\p{N}_])/gu;

export const CO_DUNG_DAU =
  /(?<![\p{L}\p{M}\p{N}_])(?:có dùng|co dung)(?![\p{L}\p{M}\p{N}_]).*(?<![\p{L}\p{M}\p{N}_])(?:(?:đâu|dau)[\s.!?]*$|đâu\s+mà(?![\p{L}\p{M}\p{N}_]))/u;

const WB_L = String.raw`(?<![\p{L}\p{M}\p{N}_])`;
const WB_R = String.raw`(?![\p{L}\p{M}\p{N}_])`;
const EN_NEG = String.raw`not|no|don't|dont|do not|doesn't|doesnt|haven't|havent|hasn't|hasnt|hadn't|hadnt|never|without|lack|cannot|can't|cant|didn't|didnt|isn't|isnt|won't|wont`;
const DESIRE_USE_MARKED = new RegExp(
  `${WB_L}(?:(?:chưa|không|chẳng|thiếu|${EN_NEG})(?:\\s+(?:còn|hề|bao giờ|phải|really|currently))?\\s+(?:quen|muốn|cần|dùng|sử dụng|can|use|using|used|want|need)|khong\\s+(?:dùng|dung|sử dụng|su dung))${WB_R}`,
  'u',
);
const DESIRE_USE_UNMARKED = new RegExp(
  `${WB_L}(?:chua|khong|chang|thieu|${EN_NEG})(?:\\s+(?:con|he|bao gio|phai|really|currently))?\\s+(?:quen|muon|can|dung|su dung|use|using|used|want|need)${WB_R}`,
  'u',
);

/**
 * Loại bỏ các cụm ngoại lệ chứa từ giống phủ định nhưng mang nghĩa khẳng định hoặc đánh số.
 */
export function stripNegationExceptions(text: string): string {
  return text.replace(NEGATION_EXCEPTION, ' ');
}

/**
 * Kiểm tra mệnh đề chỉ phủ định ý muốn hoặc việc dùng (W2), không bác bỏ việc đang giữ.
 */
export function negatesDesireOrUse(rawClause: string, unaccentedSource: boolean): boolean {
  const cleaned = stripNegationExceptions(normalizeApostrophes(fold(rawClause, true)));
  return (unaccentedSource ? DESIRE_USE_UNMARKED : DESIRE_USE_MARKED).test(cleaned);
}
