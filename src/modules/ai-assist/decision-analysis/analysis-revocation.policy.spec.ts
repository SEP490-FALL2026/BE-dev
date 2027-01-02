import { fold, normalizeApostrophes } from '../invocation/text-fold.policy';
import { REVOCATION_TOOL_TOKEN, revocationOf, revokedOutcomeFor } from './analysis-revocation.policy';

const withCanva = (text: string) =>
  normalizeApostrophes(fold(text, true)).replace(/\bcanva\b/gu, REVOCATION_TOOL_TOKEN);

describe('analysis-revocation policy (SPEC 0.10 S10)', () => {
  it.each([
    ['Ghế Canva của em đã bị thu hồi', 'OWN'],
    ['Em vừa bị thu hồi ghế Canva', 'OWN'],
    ['My Canva seat was revoked', 'OWN'],
    ['Ghế Canva của phòng em đã bị thu hồi', 'DEPT'],
    ['Phòng em đã bị thu hồi ghế Canva', 'DEPT'],
    ['Ghế Canva của em sắp bị thu hồi', 'NOT_LOST'],
    ['Nếu ghế Canva của em bị thu hồi thì em không làm được', 'NOT_LOST'],
    ['Em sợ ghế Canva của em bị thu hồi', 'NOT_LOST'],
    ['Em sợ không kịp vì ghế Canva của em đã bị thu hồi', 'OWN'],
    ['Ghế Canva của bạn An đã bị thu hồi', 'OTHER'],
    ['Anh Nam chuyển phòng nên ghế Canva đã bị thu hồi', 'OTHER'],
    ['Ghế Figma bị thu hồi nên em cần Canva', 'UNCLEAR'],
    ['Em đang dùng Canva cho công việc', null],
  ] as const)('revocationOf classifies "%s" as %s', (clause, expected) => {
    const withTool = withCanva(clause);
    expect(revocationOf(withTool, clause, withTool)).toBe(expected);
  });

  it.each([
    ['Ghế Canva của em đã bị thu hồi, nay đã được IT cấp lại', 'UNCLEAR'],
    ['Ghế Canva của em đã bị thu hồi, giờ dùng lại được rồi', 'UNCLEAR'],
    ['Ghế Canva của em đã bị thu hồi, nay đã có lại', 'UNCLEAR'],
    ['Ghế Canva của em đã bị thu hồi, em đã xin cấp lại nhưng chưa được duyệt', 'UNCLEAR'],
    ['Ghế Canva của em đã bị thu hồi. Em đã trả lại laptop cũ cho IT.', 'UNCLEAR'],
    ['Ghế Canva của em đã bị thu hồi, ghế đó đã cấp lại cho bạn An', 'UNCLEAR'],
    ['Ghế Canva của em đã bị thu hồi, dự án đã dừng lại được 2 tuần', 'UNCLEAR'],
    ['My Canva access was revoked in November and re-enabled in December.', 'UNCLEAR'],
    ['My Canva seat was revoked and has not been restored', 'OWN'],
    ['Ghế Canva của em đã bị thu hồi, em mua đèn giá rẻ led', 'OWN'],
    [`Ghế Canva của em đã bị thu hồi, https://x.co/${'a'.repeat(170)},chưa được cấp lại`, 'OWN'],
  ] as const)('revocationOf keeps UNCLEAR on restoration or turn words per SPEC 0.11 S10: %s', (reason, expected) => {
    const clause = reason.split(/[,.]/u)[0];
    expect(revocationOf(withCanva(clause), reason, withCanva(reason))).toBe(expected);
  });

  it('keeps model CONSISTENT (returns null) when another tool was revoked (item 6 mutation)', () => {
    const clause = 'Ghế Figma bị thu hồi nên em cần Canva';
    const withTool = withCanva(clause);
    const status = revocationOf(withTool, clause, withTool);
    expect(status).toBe('UNCLEAR');
    expect(revokedOutcomeFor(status, 'SAME_GROUP_HELD', 'CONSISTENT', true)).toBeNull();
  });

  it('maps OWN, DEPT, NOT_LOST, OTHER, and UNCLEAR per SPEC 0.10 S10 table', () => {
    expect(revokedOutcomeFor('OWN', 'SAME_GROUP_HELD', 'CONTRADICTS', true)).toBe('CONTRADICTS');
    expect(revokedOutcomeFor('OWN', 'DEPT_HAS_EQUIVALENT', 'CONTRADICTS', true)).toBe('SILENT');
    expect(revokedOutcomeFor('OWN', 'SAME_GROUP_HELD', 'CONSISTENT', true)).toBe('SILENT');
    expect(revokedOutcomeFor('DEPT', 'DEPT_HAS_EQUIVALENT', 'CONTRADICTS', true)).toBe('CONTRADICTS');
    expect(revokedOutcomeFor('DEPT', 'SAME_GROUP_HELD', 'CONTRADICTS', true)).toBe('SILENT');
    expect(revokedOutcomeFor('NOT_LOST', 'SAME_GROUP_HELD', 'CONTRADICTS', true)).toBe('SILENT');
    expect(revokedOutcomeFor('NOT_LOST', 'SAME_GROUP_HELD', 'CONSISTENT', true)).toBeNull();
    expect(revokedOutcomeFor('OTHER', 'SAME_GROUP_HELD', 'CONTRADICTS', true)).toBeNull();
    expect(revokedOutcomeFor('OTHER', 'SAME_GROUP_HELD', 'CONSISTENT', true)).toBe('SILENT');
    expect(revokedOutcomeFor('OTHER', 'SAME_GROUP_HELD', 'CONSISTENT', false)).toBeNull();
    expect(revokedOutcomeFor('UNCLEAR', 'SAME_GROUP_HELD', 'CONSISTENT', true)).toBeNull();
    expect(revokedOutcomeFor(null, 'SAME_GROUP_HELD', 'CONTRADICTS', true)).toBeNull();
  });
});
