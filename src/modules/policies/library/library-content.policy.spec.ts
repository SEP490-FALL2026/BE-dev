import { refuseContent } from './library-content.policy';
import type { PolicyContent } from './library.json';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { contentRefusalError } from './library.errors';
import { toLibraryApiException } from './library.http-errors';

const item = (code: string, check: 'SYSTEM' | 'PERSON', text = 'Câu hỏi') => ({ code, text, check });
const step = (code: string, items: ReturnType<typeof item>[]) => ({ code, title: `Bước ${code}`, checklist: items });

const current: PolicyContent = {
  sections: [{ heading: 'Mục đích', body: 'a' }],
  steps: [
    step('1.2', [item('1.2-01', 'SYSTEM'), item('1.2-04', 'PERSON')]),
    step('1.6', [item('1.6-01', 'SYSTEM'), item('1.6-02', 'PERSON')]),
  ],
};

describe('refuseContent (QĐ-112a, QĐ-111ap, US-01-13 AC-6)', () => {
  it('allows an ordinary question whose code names an inherited object property', () => {
    expect(
      refuseContent(current, { ...current, steps: [step('1.2', [item('toString', 'PERSON')]), current.steps[1]] }),
    ).toBeNull();
  });
  describe.each(['1.2-08', '1.7-08'])('fixed cross-check question %s', (code) => {
    const text = 'Người thụ hưởng chưa giữ quyền phần mềm cùng nhóm chức năng với gói đang xin';
    const base: PolicyContent = { sections: [], steps: [step(code.slice(0, 3), [item('other', 'PERSON')])] };
    const withQuestion = (wording: string, check: 'SYSTEM' | 'PERSON'): PolicyContent => ({
      ...base,
      steps: [step(code.slice(0, 3), [item('other', 'PERSON'), item(code, check, wording)])],
    });
    it.each([
      ['changed text', 'Changed wording', 'PERSON'],
      ['system question', text, 'SYSTEM'],
    ] as const)('refuses %s even when first added or re-added', (_case, wording, check) => {
      expect(refuseContent(base, withQuestion(wording, check))).toEqual({
        reason: 'CROSS_CHECK_TEXT_FIXED',
        items: [code],
      });
      expect(refuseContent(withQuestion(text, 'PERSON'), withQuestion(wording, check))).toEqual({
        reason: 'CROSS_CHECK_TEXT_FIXED',
        items: [code],
      });
    });
    it('accepts exactly the canonical PERSON question and allows removal', () => {
      expect(refuseContent(base, withQuestion(text, 'PERSON'))).toBeNull();
      expect(refuseContent(withQuestion(text, 'PERSON'), base)).toBeNull();
    });
    it('returns the dedicated 422 code and the question code through the real error mapper', () => {
      const refusal = refuseContent(base, withQuestion('Changed wording', 'PERSON'));
      expect(refusal).not.toBeNull();
      if (!refusal) throw new Error('Expected cross-check refusal');
      const error = toLibraryApiException(contentRefusalError(refusal));
      expect(error).toBeInstanceOf(ApiException);
      if (!(error instanceof ApiException)) throw new Error('Expected API error');
      expect(error.getStatus()).toBe(422);
      expect(error.getResponse()).toEqual({
        code: 'POLICY_LIBRARY.CROSS_CHECK_TEXT_FIXED',
        message: 'Cross-check questions must keep their canonical text and PERSON check.',
        details: { items: [code] },
      });
    });
  });
  it('accepts a text that only changes words: the title of a step, the question of an item, the sections', () => {
    const next: PolicyContent = {
      sections: [{ heading: 'Phạm vi', body: 'b' }],
      steps: [
        {
          ...step('1.2', [item('1.2-01', 'SYSTEM', 'Hệ thống tự kiểm điều này'), item('1.2-04', 'PERSON', 'Câu mới')]),
          title: 'Tên mới',
        },
        step('1.6', [item('1.6-01', 'SYSTEM'), item('1.6-02', 'PERSON')]),
      ],
    };

    expect(refuseContent(current, next)).toBeNull();
  });

  it('accepts a new question for the person and the removal of one the system answered', () => {
    const next: PolicyContent = {
      ...current,
      steps: [step('1.2', [item('1.2-04', 'PERSON'), item('1.2-09', 'PERSON')]), current.steps[1]],
    };

    expect(refuseContent(current, next)).toBeNull();
  });

  it('refuses a step taken away, naming it', () => {
    expect(refuseContent(current, { ...current, steps: [current.steps[0]] })).toEqual({
      reason: 'STEP_SET_FIXED',
      added: [],
      removed: ['1.6'],
    });
  });

  it('refuses a step added, naming it: the seven steps each belong to one policy', () => {
    expect(
      refuseContent(current, { ...current, steps: [...current.steps, step('1.3', [item('1.3-01', 'PERSON')])] }),
    ).toEqual({
      reason: 'STEP_SET_FIXED',
      added: ['1.3'],
      removed: [],
    });
  });

  it('refuses a policy with no step gaining one, and one with steps losing them all', () => {
    const none: PolicyContent = { sections: current.sections, steps: [] };

    expect(refuseContent(none, current)).toMatchObject({ reason: 'STEP_SET_FIXED', added: ['1.2', '1.6'] });
    expect(refuseContent(current, none)).toMatchObject({ reason: 'STEP_SET_FIXED', removed: ['1.2', '1.6'] });
  });

  it('refuses a question the person answered becoming one the system answers: the screen would tick it for them', () => {
    const next: PolicyContent = {
      ...current,
      steps: [step('1.2', [item('1.2-01', 'SYSTEM'), item('1.2-04', 'SYSTEM')]), current.steps[1]],
    };

    expect(refuseContent(current, next)).toEqual({ reason: 'SYSTEM_ITEM_UNKNOWN', items: ['1.2-04'] });
  });

  it('refuses a new question that claims to be answered by the system', () => {
    const next: PolicyContent = {
      ...current,
      steps: [
        step('1.2', [item('1.2-01', 'SYSTEM'), item('1.2-04', 'PERSON'), item('1.2-09', 'SYSTEM')]),
        current.steps[1],
      ],
    };

    expect(refuseContent(current, next)).toEqual({ reason: 'SYSTEM_ITEM_UNKNOWN', items: ['1.2-09'] });
  });

  it('judges the steps first when both are wrong', () => {
    const next: PolicyContent = { ...current, steps: [step('1.2', [item('1.2-04', 'SYSTEM')])] };

    expect(refuseContent(current, next)).toMatchObject({ reason: 'STEP_SET_FIXED' });
  });
});
