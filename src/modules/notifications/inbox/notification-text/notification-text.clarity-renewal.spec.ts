import { renderNotificationText } from './inbox-notification-text.policy';

const AN = '00000000-0000-4000-8000-000000000001';
const PLAN = '00000000-0000-4000-8000-000000000002';
const DEPT = '00000000-0000-4000-8000-000000000003';
const SUB = '00000000-0000-4000-8000-000000000004';
const WS = '00000000-0000-4000-8000-000000000005';
const IT = '00000000-0000-4000-8000-000000000006';

const NAMES = new Map([
  [`EMPLOYEE:${AN}`, 'Nguyễn Văn An'],
  [`EMPLOYEE_DETAIL:${AN}`, 'Nguyễn Văn An (NV001)'],
  [`EMPLOYEE:${IT}`, 'Trần Bình'],
  [`PLAN:${PLAN}`, 'Figma Pro'],
  [`DEPARTMENT:${DEPT}`, 'Thiết kế'],
  [`SUBSCRIPTION:${SUB}`, 'Figma Annual'],
  [`WORKSPACE:${WS}`, 'Acme Design'],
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
      'Quyền Figma Pro của Nguyễn Văn An sẽ kết thúc vào 31/12/2026; có thể gửi yêu cầu gia hạn từ ngày 01/12/2026. Nếu nhân viên vẫn cần dùng, hãy nhắc nhân viên gửi Request tiếp tục sử dụng.',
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

describe('notify-clarity T13: SUBSCRIPTION_RENEWAL_ALERT, RED_ALERT and KEPT', () => {
  it('renders nested audience variants on SUBSCRIPTION_RENEWAL_ALERT and preserves both legacy formats (vi + en)', () => {
    const base = {
      subscriptionId: SUB,
      renewalId: null,
      baseDate: '2026-12-01',
      renewalOn: '2026-12-15',
      seatsNeeded: 8,
      commitment: 'ANNUAL',
      purchasedQuantity: 10,
      workspaceId: WS,
      responsibleItAdminEmployeeId: IT,
    };
    expect(
      renderNotificationText('SUBSCRIPTION_RENEWAL_ALERT', { ...base, audience: 'IT_ADMIN' }, 'vi', NAMES).message,
    ).toBe(
      'Thuê bao Figma Annual (workspace Acme Design) đã đến mốc điều chỉnh của kỳ gói năm: kỳ sau cần 8 seat (đang mua 10), bắt đầu 15/12/2026. Vui lòng làm với nhà cung cấp và ghi kết quả trước 01/12/2026.',
    );
    expect(
      renderNotificationText('SUBSCRIPTION_RENEWAL_ALERT', { ...base, audience: 'IT_ADMIN' }, 'en', NAMES).message,
    ).toBe(
      'Subscription Figma Annual (workspace Acme Design) reached the adjustment point of its annual period: the next period needs 8 seats (currently 10) from 15 Dec 2026. Please settle it with the vendor and record the outcome before 01 Dec 2026.',
    );
    expect(
      renderNotificationText(
        'SUBSCRIPTION_RENEWAL_ALERT',
        { ...base, commitment: 'MONTHLY', audience: 'SUPER_ADMIN' },
        'vi',
        NAMES,
      ).message,
    ).toBe(
      'Thuê bao Figma Annual (workspace Acme Design) đã đến mốc điều chỉnh của kỳ gói tháng nhưng chưa có IT Admin phụ trách đang làm việc (người phụ trách: Trần Bình); vui lòng đổi hoặc gán IT Admin phụ trách thuê bao để người đó ghi kết quả trước 01/12/2026. Kỳ sau cần 8 seat (đang mua 10), bắt đầu 15/12/2026.',
    );
    expect(
      renderNotificationText(
        'SUBSCRIPTION_RENEWAL_ALERT',
        {
          ...base,
          audience: 'SUPER_ADMIN',
          responsibleItAdminEmployeeId: null,
          workspaceId: null,
          purchasedQuantity: 0,
        },
        'en',
        NAMES,
      ).message,
    ).toBe(
      'Subscription Figma Annual reached the adjustment point of its annual period but has no usable IT Admin in charge; please change or assign the IT Admin in charge so they record the outcome before 01 Dec 2026. The next period needs 8 seats from 15 Dec 2026.',
    );

    // R-OLD format 1 (feat/p5 -> today): has commitment, no audience/workspace/purchasedQuantity.
    const legacyP5 = {
      subscriptionId: SUB,
      baseDate: '2026-12-01',
      renewalOn: '2026-12-15',
      seatsNeeded: 8,
      commitment: 'ANNUAL',
    };
    expect(renderNotificationText('SUBSCRIPTION_RENEWAL_ALERT', legacyP5, 'vi', NAMES).message).toBe(
      'Thuê bao Figma Annual đã đến mốc điều chỉnh của kỳ gói năm: kỳ sau cần 8 seat, bắt đầu 15/12/2026. Vui lòng làm với nhà cung cấp và ghi kết quả trước 01/12/2026.',
    );
    // R-OLD format 2 (old milestone): no commitment, has milestoneDays and old audience.
    const legacyMilestone = { subscriptionId: SUB, baseDate: '2026-12-01', milestoneDays: 30, audience: 'SUPER_ADMIN' };
    expect(renderNotificationText('SUBSCRIPTION_RENEWAL_ALERT', legacyMilestone, 'vi', NAMES).message).toBe(
      'Thuê bao Figma Annual sắp đến hạn 01/12/2026. Còn 30 ngày.',
    );
    expect(renderNotificationText('SUBSCRIPTION_RENEWAL_ALERT', legacyMilestone, 'en', NAMES).message).toBe(
      'Subscription Figma Annual is due on 01 Dec 2026. 30 days left.',
    );
  });

  it('renders IT_ADMIN, FINANCE, SUPER_ADMIN and legacy branches on SUBSCRIPTION_RENEWAL_RED_ALERT and workspace on KEPT', () => {
    const base = {
      subscriptionId: SUB,
      baseDate: '2026-12-01',
      renewalOn: '2026-12-15',
      seatsNeeded: 8,
      purchasedQuantity: 10,
      workspaceId: WS,
      responsibleItAdminEmployeeId: IT,
    };
    expect(
      renderNotificationText('SUBSCRIPTION_RENEWAL_RED_ALERT', { ...base, audience: 'FINANCE' }, 'vi', NAMES).message,
    ).toBe(
      'Cảnh báo khẩn (để theo dõi): thuê bao Figma Annual (workspace Acme Design) chưa có kết quả điều chỉnh, hạn 01/12/2026. IT Admin phụ trách Trần Bình cần ghi kết quả. Kỳ sau bắt đầu 15/12/2026 cần 8 seat (đang mua 10). Bạn không cần thao tác.',
    );
    expect(
      renderNotificationText('SUBSCRIPTION_RENEWAL_RED_ALERT', { ...base, audience: 'FINANCE' }, 'en', NAMES).message,
    ).toBe(
      'Red alert (for your information): subscription Figma Annual (workspace Acme Design) has no adjustment outcome, deadline 01 Dec 2026. The IT Admin in charge, Trần Bình, must record it. The next period from 15 Dec 2026 needs 8 seats (currently 10). No action is needed from you.',
    );
    expect(
      renderNotificationText('SUBSCRIPTION_RENEWAL_RED_ALERT', { ...base, audience: 'SUPER_ADMIN' }, 'vi', NAMES)
        .message,
    ).toBe(
      'Còn ít ngày tới hạn 01/12/2026 mà thuê bao Figma Annual (workspace Acme Design) chưa có kết quả điều chỉnh và chưa có IT Admin phụ trách đang làm việc (người phụ trách: Trần Bình). Vui lòng đổi hoặc gán IT Admin phụ trách thuê bao để người đó ghi kết quả. Kỳ sau cần 8 seat (đang mua 10), bắt đầu 15/12/2026.',
    );
    expect(
      renderNotificationText('SUBSCRIPTION_RENEWAL_RED_ALERT', { ...base, audience: 'SUPER_ADMIN' }, 'en', NAMES)
        .message,
    ).toBe(
      'Subscription Figma Annual (workspace Acme Design) has no adjustment outcome, its deadline 01 Dec 2026 is close and it has no usable IT Admin in charge (in charge: Trần Bình). Please change or assign the IT Admin in charge so they record it. The next period needs 8 seats (currently 10) from 15 Dec 2026.',
    );
    expect(
      renderNotificationText(
        'SUBSCRIPTION_RENEWAL_RED_ALERT',
        { subscriptionId: SUB, baseDate: '2026-12-01', renewalOn: '2026-12-15', seatsNeeded: 8 },
        'vi',
        NAMES,
      ).message,
    ).toBe(
      'Còn ít ngày tới hạn 01/12/2026 mà thuê bao Figma Annual chưa có kết quả điều chỉnh. Kỳ sau cần 8 seat, bắt đầu 15/12/2026.',
    );

    const kept = {
      subscriptionId: SUB,
      renewalOn: '2026-12-15',
      purchasedQuantity: 10,
      seatsNeeded: 8,
      workspaceId: WS,
    };
    expect(renderNotificationText('SUBSCRIPTION_RENEWAL_KEPT', kept, 'vi', NAMES).message).toBe(
      'Thuê bao Figma Annual (workspace Acme Design) không được ghi điều chỉnh trước ngày thanh toán 15/12/2026, nên giữ nguyên 10 seat trong khi chỉ cần 8.',
    );
    expect(renderNotificationText('SUBSCRIPTION_RENEWAL_KEPT', kept, 'en', NAMES).message).toBe(
      'No adjustment was recorded for subscription Figma Annual (workspace Acme Design) before its payment day 15 Dec 2026, so it keeps 10 seats while 8 are needed.',
    );
  });
});

describe('notify-clarity T14: OUTCOME_RECORDED, AUTO_RENEWAL_INCIDENT and EXPIRY_MARKED', () => {
  it('renders previousQuantity and renewalOn on SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED and hides renewalOn on CANCEL', () => {
    const reduced = {
      subscriptionId: SUB,
      choice: 'REDUCE',
      quantity: 8,
      previousQuantity: 10,
      outcome: 'AS_DECIDED',
      renewalOn: '2027-01-01',
      substitute: false,
    };
    expect(renderNotificationText('SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED', reduced, 'vi', NAMES).message).toBe(
      'Kết quả điều chỉnh thuê bao Figma Annual: giảm 8 seat (kỳ trước: 10), nhà cung cấp đồng ý. Kỳ mới bắt đầu 01/01/2027.',
    );
    expect(renderNotificationText('SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED', reduced, 'en', NAMES).message).toBe(
      'Adjustment of subscription Figma Annual: reduce 8 seats (previously 10), vendor agreed. The new period starts 01 Jan 2027.',
    );
    const cancelled = { ...reduced, choice: 'CANCEL', quantity: 0, renewalOn: null, substitute: true };
    expect(renderNotificationText('SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED', cancelled, 'vi', NAMES).message).toBe(
      'Kết quả điều chỉnh thuê bao Figma Annual: hủy (kỳ trước: 10), nhà cung cấp đồng ý. Kết quả được một IT Admin khác ghi thay IT Admin phụ trách.',
    );
    expect(renderNotificationText('SUBSCRIPTION_RENEWAL_OUTCOME_RECORDED', cancelled, 'en', NAMES).message).toBe(
      'Adjustment of subscription Figma Annual: cancel (previously 10), vendor agreed. Recorded by another IT Admin on behalf of the IT Admin in charge.',
    );
  });

  it('renders seats and responsible IT Admin on AUTO_RENEWAL_INCIDENT and endDate on EXPIRY_MARKED', () => {
    const incident = {
      subscriptionId: SUB,
      baseDate: '2026-12-31',
      purchasedQuantity: 10,
      chosenQuantity: 6,
      responsibleItAdminEmployeeId: IT,
    };
    expect(renderNotificationText('SUBSCRIPTION_AUTO_RENEWAL_INCIDENT', incident, 'vi', NAMES).message).toBe(
      'Thuê bao Figma Annual (10 seat) có thể đã được nhà cung cấp tự gia hạn vào 31/12/2026 ngoài ý muốn; IT Admin đã ghi 6 seat. Vui lòng kiểm tra với nhà cung cấp. IT Admin phụ trách: Trần Bình.',
    );
    expect(renderNotificationText('SUBSCRIPTION_AUTO_RENEWAL_INCIDENT', incident, 'en', NAMES).message).toBe(
      'Subscription Figma Annual (10 seats) may have been renewed by the vendor on 31 Dec 2026 unintentionally; the IT Admin recorded 6 seats. Please check with the vendor. IT Admin in charge: Trần Bình.',
    );
    expect(
      renderNotificationText('SUBSCRIPTION_AUTO_RENEWAL_INCIDENT', { ...incident, chosenQuantity: 0 }, 'vi', NAMES)
        .message,
    ).toBe(
      'Thuê bao Figma Annual (10 seat) có thể đã được nhà cung cấp tự gia hạn vào 31/12/2026 ngoài ý muốn. Vui lòng kiểm tra với nhà cung cấp. IT Admin phụ trách: Trần Bình.',
    );
    expect(
      renderNotificationText(
        'SUBSCRIPTION_AUTO_RENEWAL_INCIDENT',
        { subscriptionId: SUB, baseDate: '2026-12-31' },
        'vi',
        NAMES,
      ).message,
    ).toBe(
      'Thuê bao Figma Annual có thể đã được nhà cung cấp tự gia hạn vào 31/12/2026 ngoài ý muốn. Vui lòng kiểm tra với nhà cung cấp.',
    );

    const expiry = {
      subscriptionId: SUB,
      baseDate: '2026-12-31',
      endDate: '2026-12-30',
      responsibleItAdminEmployeeId: IT,
    };
    expect(renderNotificationText('SUBSCRIPTION_EXPIRY_MARKED', expiry, 'vi', NAMES).message).toBe(
      'Đã qua ngày gia hạn 31/12/2026 mà thuê bao Figma Annual chưa ghi kết quả và vẫn còn quyền đang gán. Quyền có thể bị nhà cung cấp tạm ngưng. Thuê bao kết thúc 30/12/2026. IT Admin phụ trách: Trần Bình.',
    );
    expect(renderNotificationText('SUBSCRIPTION_EXPIRY_MARKED', expiry, 'en', NAMES).message).toBe(
      'The renewal day 31 Dec 2026 of subscription Figma Annual has passed with no outcome recorded while seats are still assigned. The vendor may suspend them. The subscription ends on 30 Dec 2026. IT Admin in charge: Trần Bình.',
    );
    expect(
      renderNotificationText(
        'SUBSCRIPTION_EXPIRY_MARKED',
        { subscriptionId: SUB, baseDate: '2026-12-31', endDate: null },
        'vi',
        NAMES,
      ).message,
    ).toBe(
      'Đã qua ngày gia hạn 31/12/2026 mà thuê bao Figma Annual chưa ghi kết quả và vẫn còn quyền đang gán. Quyền có thể bị nhà cung cấp tạm ngưng.',
    );
  });
});
