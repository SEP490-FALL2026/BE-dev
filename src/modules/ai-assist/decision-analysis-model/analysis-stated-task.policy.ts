import { fold, stripMarks } from '../invocation/text-fold.policy';
import { splitSentenceSpans } from './analysis-tool-assertion.policy';

const VI_PURPOSE_ACCENTED = /(?<![\p{L}\p{N}])(?:để|nhằm)(?![\p{L}\p{N}])/gu;
const VI_PURPOSE_PLAIN = /(?<![\p{L}\p{N}])(?:de(?!\s+(?:nghi|xuat)(?![\p{L}\p{N}]))|nham)(?![\p{L}\p{N}])/gu;
const EN_TO_MARKER = /(?<![\p{L}\p{N}])to(?![\p{L}\p{N}])/gu;
const EN_NEED_BEFORE_TO = /(?<![\p{L}\p{N}])(?:needs?|request(?:ing)?|want|licen[cs]e)(?![\p{L}\p{N}])/u;

const PURPOSE_END_USE_MARKED = /(?<![\p{L}\p{M}\p{N}])(?:sử\s+dụng|dùng)$/u;
const PURPOSE_END_USE_PLAIN = /(?<![\p{L}\p{N}])(?:su\s+)?dung$/u;
const PURPOSE_APPROVAL_MARKED = /(?<![\p{L}\p{M}\p{N}])duyệt(?![\p{L}\p{M}\p{N}])/u;
const PURPOSE_APPROVAL_PLAIN = /(?<![\p{L}\p{N}])duyet(?![\p{L}\p{N}])/u;
const PURPOSE_GENERIC_VI_WORK_MARKED =
  /^(?:(?:phục vụ|hỗ trợ|giải quyết|xử lý|làm|hoàn thành|cho)\s+)?(?:(?:các|nhu cầu)\s+)*(?:công việc|việc|tiện|nhu cầu)(?![\p{L}\p{M}\p{N}])/u;
const PURPOSE_GENERIC_VI_WORK_PLAIN =
  /^(?:(?:phuc vu|ho tro|giai quyet|xu ly|lam|hoan thanh|cho)\s+)?(?:(?:cac|nhu cau)\s+)*(?:cong viec|viec|tien|nhu cau)(?![\p{L}\p{N}])/u;
const PURPOSE_GENERIC_VI_MARKED =
  /^(?:làm việc|mọi thứ|thuận tiện|dễ dàng|sử dụng|dùng|được|kịp|sớm|có|thay thế|thay|tiếp tục|gia hạn|nâng cấp|truy cập|đăng nhập|quên|đó|đây|lại|yên|dành|ý)(?![\p{L}\p{M}\p{N}])/u;
const PURPOSE_GENERIC_VI_PLAIN =
  /^(?:lam viec|moi thu|thuan tien|de dang|su dung|dung|duoc|kip|som|co|thay the|thay|tiep tuc|gia han|nang cap|truy cap|dang nhap|quen|do|day|lai|yen|danh|y)(?![\p{L}\p{N}])/u;
const PURPOSE_GENERIC_EN =
  /^(?:use|get|have|access|replace|work|continue|renew|try|keep|start|improve|do\s+(?:my|our|the)\s+(?:work|job)|the|a|an|my|our|this|that)(?![\p{L}\p{M}\p{N}])/u;

function isConcretePurpose(raw: string, unaccentedReason: boolean): boolean {
  const folded = fold(raw, true)
    .replace(/[.!?;:]+$/u, '')
    .trim();
  const plain = stripMarks(folded);
  const words = plain.match(/[\p{L}\p{N}-]+/gu) ?? [];
  if (words.length < 3) return false;
  const target = unaccentedReason ? plain : folded;
  const endUse = unaccentedReason ? PURPOSE_END_USE_PLAIN : PURPOSE_END_USE_MARKED;
  const approval = unaccentedReason ? PURPOSE_APPROVAL_PLAIN : PURPOSE_APPROVAL_MARKED;
  const genericWork = unaccentedReason ? PURPOSE_GENERIC_VI_WORK_PLAIN : PURPOSE_GENERIC_VI_WORK_MARKED;
  const genericVi = unaccentedReason ? PURPOSE_GENERIC_VI_PLAIN : PURPOSE_GENERIC_VI_MARKED;
  return (
    !endUse.test(target) &&
    !approval.test(target) &&
    !genericWork.test(target) &&
    !genericVi.test(target) &&
    !PURPOSE_GENERIC_EN.test(target)
  );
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
    if (
      purposeClausesOf(sentence.text, unaccentedReason).some((clause) => isConcretePurpose(clause, unaccentedReason))
    ) {
      return sentence.text;
    }
  }
  return null;
}
