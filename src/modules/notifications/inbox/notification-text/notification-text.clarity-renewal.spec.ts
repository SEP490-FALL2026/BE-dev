import { renderNotificationText } from './inbox-notification-text.policy';

const AN = '00000000-0000-4000-8000-000000000001';
const PLAN = '00000000-0000-4000-8000-000000000002';
const DEPT = '00000000-0000-4000-8000-000000000003';

const NAMES = new Map([
  [`EMPLOYEE:${AN}`, 'Nguyễn Văn An'],
  [`EMPLOYEE_DETAIL:${AN}`, 'Nguyễn Văn An (NV001)'],
  [`PLAN:${PLAN}`, 'Figma Pro'],
  [`DEPARTMENT:${DEPT}`, 'Thiết kế'],
]);

describe('notify-clarity T12: LICENSE_EXPIRY_REMINDER and RENEWAL_WINDOW_OPENED', () => {
  it('tells the head to remind the employee instead of sending on their behalf (vi + en)', () => {
    const expiryParams = { holderEmployeeId: AN, planId: PLAN, expectedEndDate: '2026-12-31', audience: 'HEAD' };
    const expiryVi = renderNotificationText('LICENSE_EXPIRY_REMINDER', expiryParams, 'vi', NAMES);
    const expiryEn = renderNotificationText('LICENSE_EXPIRY_REMINDER', expiryParams, 'en', NAMES);
    expect(expiryVi.message).toBe(
      'Quyền Figma Pro của Nguyễn Văn An sẽ hết hạn vào 31/12/2026. Nếu nhân viên vẫn cần dùng, hãy nhắc nhân viên gửi Request tiếp tục sử dụng.',
    );
    expect(expiryEn.message).toBe(
      "Nguyễn Văn An's access to Figma Pro ends on 31 Dec 2026. If they still need it, remind them to send a request to continue using it.",
    );

    const windowParams = {
      holderEmployeeId: AN,
      planId: PLAN,
      expectedEndDate: '2026-12-31',
      opensOn: '2026-12-01',
      audience: 'HEAD',
    };
    const windowVi = renderNotificationText('RENEWAL_WINDOW_OPENED', windowParams, 'vi', NAMES);
    const windowEn = renderNotificationText('RENEWAL_WINDOW_OPENED', windowParams, 'en', NAMES);
    expect(windowVi.message).toBe(
      'Quyền Figma Pro của Nguyễn Văn An sẽ kết thúc vào 31/12/2026; cửa sổ gửi yêu cầu gia hạn mở từ 01/12/2026. Nếu nhân viên vẫn cần dùng, hãy nhắc nhân viên gửi Request tiếp tục sử dụng.',
    );
    expect(windowEn.message).toBe(
      "Nguyễn Văn An's access to Figma Pro ends on 31 Dec 2026; the window to send a renewal request opens on 01 Dec 2026. If they still need it, remind them to send a request to continue using it.",
    );

    for (const text of [expiryVi.message, expiryEn.message, windowVi.message, windowEn.message]) {
      expect(text).not.toMatch(/thay nhân viên|on their behalf/i);
    }
  });

  it('shows employee code and department to IT_ADMIN on LICENSE_EXPIRY_REMINDER and keeps EMPLOYEE unchanged', () => {
    const withDept = {
      holderEmployeeId: AN,
      planId: PLAN,
      expectedEndDate: '2026-12-31',
      audience: 'IT_ADMIN',
      departmentId: DEPT,
    };
    expect(renderNotificationText('LICENSE_EXPIRY_REMINDER', withDept, 'vi', NAMES).message).toBe(
      'Quyền Figma Pro của Nguyễn Văn An (NV001), phòng Thiết kế, sẽ hết hạn vào 31/12/2026; quyền sẽ được thu hồi nếu không gia hạn.',
    );
    expect(renderNotificationText('LICENSE_EXPIRY_REMINDER', withDept, 'en', NAMES).message).toBe(
      "Nguyễn Văn An (NV001)'s access to Figma Pro (department Thiết kế) ends on 31 Dec 2026; it will be revoked unless renewed.",
    );

    const noDept = { ...withDept, departmentId: null };
    expect(renderNotificationText('LICENSE_EXPIRY_REMINDER', noDept, 'vi', NAMES).message).toBe(
      'Quyền Figma Pro của Nguyễn Văn An (NV001) sẽ hết hạn vào 31/12/2026; quyền sẽ được thu hồi nếu không gia hạn.',
    );
    expect(renderNotificationText('LICENSE_EXPIRY_REMINDER', noDept, 'en', NAMES).message).toBe(
      "Nguyễn Văn An (NV001)'s access to Figma Pro ends on 31 Dec 2026; it will be revoked unless renewed.",
    );

    const employee = { ...withDept, audience: 'EMPLOYEE' };
    expect(renderNotificationText('LICENSE_EXPIRY_REMINDER', employee, 'vi', NAMES).message).toBe(
      'Quyền dùng Figma Pro của bạn sẽ hết hạn vào 31/12/2026. Hãy gửi yêu cầu gia hạn nếu bạn vẫn cần dùng.',
    );
    expect(renderNotificationText('LICENSE_EXPIRY_REMINDER', employee, 'en', NAMES).message).toBe(
      'Your access to Figma Pro ends on 31 Dec 2026. Send a renewal request if you still need it.',
    );
  });
});
