import { listAuditActionsQuerySchema } from './audit-action-catalog.dto';
import { AUDIT_ACTION_CATALOG, DYNAMIC_ACTION_FAMILIES, auditActionPage } from './audit-action-catalog.policy';

describe('AUDIT_ACTION_CATALOG & auditActionPage', () => {
  it('contains unique actions with non-empty Vietnamese labels <= 120 chars and >= 1 resourceType', () => {
    expect(AUDIT_ACTION_CATALOG.length).toBeGreaterThan(300);

    const seen = new Set<string>();
    for (const entry of AUDIT_ACTION_CATALOG) {
      expect(seen.has(entry.action)).toBe(false);
      seen.add(entry.action);
      expect(entry.label.trim().length).toBeGreaterThan(0);
      expect(entry.label.length).toBeLessThanOrEqual(120);
      expect(entry.module.length).toBeGreaterThan(0);
      expect(entry.resourceTypes.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('registers all 4 dynamic action families', () => {
    expect(DYNAMIC_ACTION_FAMILIES.map((family) => family.prefix)).toEqual([
      'APP_USER.',
      'PURCHASE_INVOICE.',
      'BUDGET_VERSION.',
      'PROVISIONING_TASK.',
    ]);
  });

  it('includes ACCESS_REQUEST.STEP_NOT_REQUIRED with both step and request resource types (J)', () => {
    const entry = AUDIT_ACTION_CATALOG.find((item) => item.action === 'ACCESS_REQUEST.STEP_NOT_REQUIRED');

    expect(entry).toBeDefined();
    expect(entry?.resourceTypes).toEqual(['ACCESS_REQUEST_STEP', 'ACCESS_REQUEST']);
  });

  it('excludes retired dead audit actions and retains active password and budget version actions', () => {
    const actions = new Set(AUDIT_ACTION_CATALOG.map((item) => item.action));
    for (const removed of [
      'BUDGET_ADJUSTMENT.APPROVED',
      'BUDGET_ADJUSTMENT.PENDING',
      'BUDGET_ADJUSTMENT.REJECTED',
      'PURCHASE_INVOICE.SIGNING_CODE_REJECTED',
    ]) {
      expect(actions.has(removed)).toBe(false);
    }
    expect(actions.has('BUDGET_VERSION.APPROVED')).toBe(true);
    expect(actions.has('APP_USER.PASSWORD_CHANGED')).toBe(true);
  });

  it('VD-20: uses updated R1 labels while keeping audit action codes unchanged', () => {
    const byAction = new Map(AUDIT_ACTION_CATALOG.map((item) => [item.action, item.label]));

    expect(byAction.get('PROVISIONING_TASK.REVOCATION_OPENED')).toBe('Tạo tác vụ thu hồi bản quyền');
    expect(byAction.get('DEPARTMENT_TRANSFER.REVOCATION_OPENED')).toBe(
      'Tạo tác vụ thu hồi bản quyền khi nhân sự chuyển phòng ban',
    );
    expect(byAction.get('OFFBOARDING_CASE.REVOCATIONS_OPENED')).toBe(
      'Tạo loạt tác vụ thu hồi bản quyền khi nhân sự nghỉ việc',
    );
    expect(byAction.get('DEVICE_RETURN_TASK.OPENED')).toBe('Tạo tác vụ thu hồi thiết bị');
    expect(byAction.get('DEVICE_STOP_REQUEST.CREATED')).toBe('Tạo yêu cầu ngừng sử dụng phần mềm trên thiết bị');
    expect(byAction.get('GHOST_SEAT.RECLAIM_OPENED')).toBe('Tạo luồng thu hồi ghế phần mềm nhàn rỗi');
  });

  it('VD-20: uses updated R2 audit action labels while keeping action codes and SEAT_LEDGER.VENDOR_RECORDED unchanged', () => {
    const byAction = new Map(AUDIT_ACTION_CATALOG.map((item) => [item.action, item.label]));

    expect(byAction.get('DEVICE_ACTIVATION.OPENED')).toBe('Tạo việc kích hoạt trên thiết bị');
    expect(byAction.get('LICENSE_ASSIGNMENT.RENEWAL_WINDOW_OPENED')).toBe(
      'Bắt đầu thời gian được gửi yêu cầu gia hạn',
    );
    expect(byAction.get('INVOICE_DISCREPANCY.OPENED')).toBe('Ghi nhận sai lệch đối soát hóa đơn mua bản quyền');
    expect(byAction.get('GHOST_SEAT.SUPERSEDED')).toBe('Đề xuất ghế nhàn rỗi được thay bằng hồ sơ mới hơn');
    expect(byAction.get('GHOST_SEAT.ESCALATED')).toBe('Chuyển cấp trên xử lý đề xuất ghế nhàn rỗi quá hạn phản hồi');
    expect(byAction.get('GHOST_SEAT.TIER_RAISED')).toBe('Nâng mức cảnh báo đề xuất ghế nhàn rỗi');
    expect(byAction.get('DEVICE_CREDENTIAL.ROTATED')).toBe('Đổi khóa truy cập định kỳ của collector trên thiết bị');
    expect(byAction.get('ACCESS_REQUEST.LINES_ROUTED')).toBe('Phân luồng duyệt các dòng của yêu cầu nhóm');
    expect(byAction.get('DEPARTMENT_TRANSFER.GRACE_OPENED')).toBe(
      'Mở thời gian ân hạn sử dụng phần mềm sau chuyển phòng ban (dữ liệu cũ)',
    );
    expect(byAction.get('SEAT_LEDGER.VENDOR_RECORDED')).toBe('Đối chiếu số seat với nhà cung cấp');
  });

  it('sorts items by (module, action), filters by module, maps primary resourceType, and paginates cleanly', () => {
    const firstPage = auditActionPage({ page: 1, pageSize: 5 });

    expect(firstPage.items).toHaveLength(5);
    expect(firstPage.pagination).toEqual({
      page: 1,
      pageSize: 5,
      totalItems: AUDIT_ACTION_CATALOG.length,
      totalPages: Math.ceil(AUDIT_ACTION_CATALOG.length / 5),
    });

    const compareCodePoints = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
    const sorted = [...firstPage.items].sort(
      (a, b) => compareCodePoints(a.module, b.module) || compareCodePoints(a.action, b.action),
    );
    expect(firstPage.items).toEqual(sorted);

    // Every pair across the entire catalog must strictly follow Unicode code-point (module, action) order
    for (let i = 1; i < AUDIT_ACTION_CATALOG.length; i += 1) {
      const prev = AUDIT_ACTION_CATALOG[i - 1];
      const curr = AUDIT_ACTION_CATALOG[i];
      const cmp = compareCodePoints(prev.module, curr.module) || compareCodePoints(prev.action, curr.action);
      expect(cmp).toBeLessThan(0);
    }

    const reqPage = auditActionPage({ page: 1, pageSize: 500, module: 'requests' });
    expect(reqPage.items.length).toBeGreaterThan(0);
    expect(reqPage.items.every((item) => item.module === 'requests')).toBe(true);

    const stepNotRequired = reqPage.items.find((item) => item.action === 'ACCESS_REQUEST.STEP_NOT_REQUIRED');
    expect(stepNotRequired?.resourceType).toBe('ACCESS_REQUEST_STEP');

    const emptyModule = auditActionPage({ page: 1, pageSize: 50, module: 'nonexistent' });
    expect(emptyModule).toEqual({
      items: [],
      pagination: { page: 1, pageSize: 50, totalItems: 0, totalPages: 0 },
    });
  });

  describe('listAuditActionsQuerySchema', () => {
    it('defaults page=1 and pageSize=500 and accepts optional module filter', () => {
      expect(listAuditActionsQuerySchema.parse({})).toEqual({ page: 1, pageSize: 500 });
      expect(listAuditActionsQuerySchema.parse({ page: '2', pageSize: '50', module: 'requests' })).toEqual({
        page: 2,
        pageSize: 50,
        module: 'requests',
      });
    });

    it.each([
      ['pageSize above 500', { pageSize: '501' }],
      ['non-positive page', { page: '0' }],
      ['empty module string', { module: '' }],
      ['unknown filter parameter', { unexpected: '1' }],
    ])('rejects %s', (_label, query) => {
      expect(listAuditActionsQuerySchema.safeParse(query).success).toBe(false);
    });
  });
});
