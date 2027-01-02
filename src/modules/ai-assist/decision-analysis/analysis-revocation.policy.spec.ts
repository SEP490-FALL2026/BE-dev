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
    expect(revocationOf(clause, withCanva(clause), clause)).toBe(expected);
  });

  it.each([
    ['Ghế Canva của em đã bị thu hồi, nay đã được IT cấp lại', 'NOT_LOST'],
    ['Ghế Canva của em đã bị thu hồi, giờ dùng lại được rồi', 'NOT_LOST'],
    ['Ghế Canva của em đã bị thu hồi, nay đã có lại', 'NOT_LOST'],
    ['Ghế Canva của em đã bị thu hồi, em đã xin cấp lại nhưng chưa được duyệt', 'OWN'],
    ['Ghế Canva của em đã bị thu hồi. Em đã trả lại laptop cũ cho IT.', 'OWN'],
    ['Ghế Canva của em đã bị thu hồi, ghế đó đã cấp lại cho bạn An', 'OWN'],
    ['Ghế Canva của em đã bị thu hồi, dự án đã dừng lại được 2 tuần', 'OWN'],
    ['My Canva seat was revoked and has not been restored', 'OWN'],
  ] as const)('revocationOf distinguishes real restoration from waiting or other objects: %s', (reason, expected) => {
    const clause = reason.split(/[,.]/u)[0];
    expect(revocationOf(clause, withCanva(clause), reason)).toBe(expected);
  });

  it('keeps model CONSISTENT (returns null) when another tool was revoked (item 6 mutation)', () => {
    const clause = 'Ghế Figma bị thu hồi nên em cần Canva';
    const status = revocationOf(clause, withCanva(clause), clause);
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
