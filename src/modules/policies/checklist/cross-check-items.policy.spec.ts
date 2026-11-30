import { POL_MF1 } from '../initial/pol-mf1.types';
import { CROSS_CHECK_ITEMS } from './cross-check-items.policy';

describe('cross-check questions in the initial policy', () => {
  it.each(['1.2-08', '1.7-08'])('asks %s as the canonical PERSON question', (code) => {
    expect(POL_MF1.content.steps.flatMap((step) => step.checklist).find((item) => item.code === code)).toEqual({
      code,
      text: 'Người thụ hưởng chưa giữ quyền phần mềm cùng nhóm chức năng với gói đang xin',
      check: 'PERSON',
    });
    expect(CROSS_CHECK_ITEMS[code]).toBe('SAME_GROUP_HELD');
  });
});
