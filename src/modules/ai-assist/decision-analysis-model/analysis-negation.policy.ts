export const NEGATION_EXCEPTION =
  /(?<![\p{L}\p{M}\p{N}_])(?:không gian|không chỉ|không những|chưa kể|tối thiểu|khong gian|khong chi|khong nhung|chua ke|toi thieu|no\.\s*\d+)(?![\p{L}\p{M}\p{N}_])/gu;

/**
 * Loại bỏ các cụm ngoại lệ chứa từ giống phủ định nhưng mang nghĩa khẳng định hoặc đánh số.
 */
export function stripNegationExceptions(text: string): string {
  return text.replace(NEGATION_EXCEPTION, ' ');
}
