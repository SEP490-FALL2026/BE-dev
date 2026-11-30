import { JsonColumnShapeError } from '../../../infrastructure/database/json-column.errors';
import { checklistAnswersJson } from './checklist.json';

describe('checklistAnswersJson', () => {
  it('keeps the old three-field answer without adding defaults', () => {
    const old = [{ itemCode: '1.2-04', answer: 'YES', check: 'PERSON' }];
    expect(checklistAnswersJson.encode(checklistAnswersJson.decode(old))).toEqual(old);
  });

  it.each(['PASS', 'FAIL', 'NOT_CHECKED'])('roundtrips %s and a confirmation without a note', (systemResult) => {
    const answers = [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', systemResult, confirmedNote: null }];
    expect(checklistAnswersJson.encode(checklistAnswersJson.decode(answers))).toEqual(answers);
  });

  it('keeps an optional note exactly and distinguishes its absence from null', () => {
    const answer = { itemCode: '1.7-08', answer: 'YES', check: 'PERSON', systemResult: 'FAIL' };
    expect(checklistAnswersJson.decode([answer])).toEqual([answer]);
    expect(checklistAnswersJson.decode([{ ...answer, confirmedNote: 'Reviewed with beneficiary' }])).toEqual([
      { ...answer, confirmedNote: 'Reviewed with beneficiary' },
    ]);
  });

  it.each([
    null,
    [{ itemCode: '1.2-08', answer: 'MAYBE', check: 'PERSON' }],
    [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', systemResult: 'SECRET_BAD_RESULT' }],
    [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', confirmedNote: 1 }],
    [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', confirmedNote: '' }],
    [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', confirmedNote: 'x'.repeat(501) }],
  ])('refuses corrupt stored answers without exposing values (%#)', (value) => {
    expect(() => checklistAnswersJson.decode(value)).toThrow(JsonColumnShapeError);
    expect(() => checklistAnswersJson.decode(value)).toThrow('decision_checklists.answers');
    try {
      checklistAnswersJson.decode(value);
    } catch (error) {
      expect(String(error)).not.toContain('SECRET_BAD_RESULT');
      expect(String(error)).not.toContain('x'.repeat(501));
    }
  });
});
