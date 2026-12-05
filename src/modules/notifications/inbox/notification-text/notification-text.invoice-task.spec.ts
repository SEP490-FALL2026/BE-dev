import { nameLookupKey, renderNotificationText } from './inbox-notification-text.policy';

const PLAN_ID = '00000000-0000-4000-8000-000000000201';
const TASK_ID = '00000000-0000-4000-8000-000000000301';
const SUB_ID = '00000000-0000-4000-8000-000000000401';

describe('INVOICE_TASK_* notification texts (F-13)', () => {
  const names = new Map([[nameLookupKey('PLAN', PLAN_ID), 'Figma – Organization']]);
  const base = {
    taskId: TASK_ID,
    subjectKind: 'SUBSCRIPTION',
    subjectId: SUB_ID,
    paymentDate: '2026-12-01',
    dueOn: '2026-12-08',
  };

  it.each(['INVOICE_TASK_OPENED', 'INVOICE_TASK_OVERDUE', 'INVOICE_TASK_UNASSIGNED'] as const)(
    '%s appends the plan name when planId is present (vi/en)',
    (code) => {
      const vi = renderNotificationText(code, { ...base, planId: PLAN_ID }, 'vi', names);
      const en = renderNotificationText(code, { ...base, planId: PLAN_ID }, 'en', names);

      expect(vi.message).toContain('Gói Figma – Organization.');
      expect(en.message).toContain('Plan: Figma – Organization.');
    },
  );

  it('preserves the exact prior sentence when planId is absent across all subject kinds', () => {
    const subVi = renderNotificationText('INVOICE_TASK_OPENED', base, 'vi', names);
    const lotVi = renderNotificationText('INVOICE_TASK_OVERDUE', { ...base, subjectKind: 'LICENSE_LOT' }, 'vi', names);
    const reqEn = renderNotificationText(
      'INVOICE_TASK_UNASSIGNED',
      { taskId: TASK_ID, subjectKind: 'REQUEST', subjectId: SUB_ID, dueOn: '2026-12-08' },
      'en',
      names,
    );

    expect(subVi.message).toBe(
      'Kỳ thanh toán ngày 01/12/2026 của thuê bao chưa có hóa đơn. Nộp hóa đơn trước 08/12/2026.',
    );
    expect(lotVi.message).toBe('Tác vụ nộp hóa đơn cho lô bản quyền mua ngày 01/12/2026 đã quá hạn (08/12/2026).');
    expect(reqEn.message).toBe(
      'An invoice submission task for a request has no usable IT Admin recipient. Due by 08 Dec 2026.',
    );
  });
});
