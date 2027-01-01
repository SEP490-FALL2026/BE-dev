import { addWorkingDays } from '../../src/core/working-days';
import { FLOW_DEMO_PASSWORD } from '../support/flows/flow-template';
import { FlowWorld } from '../support/flows/flow-world';

interface OffboardingDetailWire {
  id: string;
  state: string;
  accessBlockMode: string;
  lastWorkingDay: string;
  accessBlocked: boolean;
  accessBlockedFrom: string | null;
  closure: { closedBySystem: boolean } | null;
  blockers: Record<string, number>;
}

/**
 * MF-2 nghỉ đột ngột trên bộ dữ liệu `shared-demo-v5` (SPEC N4, VD-N4c & VD-N4d):
 * - Ghi `BLOCK_NOW` cho `NV-DES1` (`Đỗ Thị Lan`, phòng `DES`, IT phụ trách `NV-ITA2`): chặn token & đăng nhập ngay.
 * - IT mở thu hồi trước khi ghi khóa tài khoản ⟹ 409 `ACCOUNT_LOCK_NOT_RECORDED`; khóa xong mở thu hồi ⟹ 200 nguồn `ABRUPT_DEPARTURE`.
 * - Đánh dấu đã nghỉ và chạy lượt đóng tự động khi vẫn còn tác vụ thu hồi ⟹ hồ sơ không đóng được (`closure: null`, có blocker `PERSONAL_RIGHTS_OPEN`); route đóng tay cũ `/closure` trả 404.
 * - Người không còn quyền nào (`NV-ENG9`, phòng `FIN`, IT phụ trách `NV-ITA2`) nghỉ đột ngột: khóa xong mở thu hồi ⟹ 409 `NOTHING_TO_REVOKE`, không tạo tác vụ mới.
 */
describe('MF-2 nghỉ đột ngột (BLOCK_NOW) @MF2 @D1', () => {
  let world: FlowWorld;
  let lastDayFuture: string;

  const call = () => world.calls;
  const groundsNote = 'Chỉ thị CT-2026-17 của Ban Giám đốc';
  const login = async (code: string) =>
    call().anonymous('post', '/auth/login', { email: world.actors.emailOf(code), password: FLOW_DEMO_PASSWORD });

  beforeAll(async () => {
    world = await FlowWorld.open();
    lastDayFuture = addWorkingDays(call().today(), 5, new Set());
    await world.actors.ensure('NV-SA', 'NV-ITA2', 'NV-DES1', 'NV-ENG3', 'NV-ENG9');
  }, 300000);

  afterAll(async () => {
    await world?.close();
  });

  it('field abrupt cũ ⟹ 422 và không ghi hồ sơ #1 @B1', async () => {
    const before = await world.facts.count('offboarding_cases');

    const response = await call().post('NV-SA', '/offboarding-cases', {
      employeeId: await world.facts.employeeId('NV-ENG3'),
      lastWorkingDay: lastDayFuture,
      accessBlockMode: 'BLOCK_NOW',
      abrupt: true,
      groundsNote,
    });

    expect(response.status).toBe(422);
    expect(call().codeOf(response)).toBe('VALIDATION_ERROR');
    expect(await world.facts.count('offboarding_cases')).toBe(before);
  });

  it('VD-N4c: Đỗ Thị Lan nghỉ đột ngột: chặn đăng nhập ngay, mở thu hồi trước khóa bị từ chối rồi nhận sau khóa, còn tác vụ thì không đóng được #1 #3 @B1', async () => {
    expect((await call().get('NV-DES1', '/me')).status).toBe(200);
    const lanId = await world.facts.employeeId('NV-DES1');
    const heldBefore = await world.facts.count(
      'license_assignments',
      'employee_id = $1 AND valid_until IS NULL AND cancelled_at IS NULL',
      [lanId],
    );
    expect(heldBefore).toBeGreaterThanOrEqual(2);

    const recorded = await call().post('NV-SA', '/offboarding-cases', {
      employeeId: lanId,
      accessBlockMode: 'BLOCK_NOW',
      groundsNote,
      successor: { kind: 'NONE' },
    });
    expect(recorded.status).toBe(201);
    const record = call().data<OffboardingDetailWire>(recorded);
    const caseId = record.id;
    expect(record).toMatchObject({
      state: 'LEFT',
      accessBlockMode: 'BLOCK_NOW',
      lastWorkingDay: call().today(),
      accessBlocked: true,
      accessBlockedFrom: call().today(),
    });

    // Token đang có và đăng nhập mới đều bị chặn ngay lập tức; nhân viên chuyển sang trạng thái TERMINATED ngay.
    expect((await call().get('NV-DES1', '/me')).status).toBe(401);
    expect((await login('NV-DES1')).status).toBe(401);
    expect(
      (await world.facts.one<{ status: string }>(`SELECT status::text FROM employees WHERE id = $1`, [lanId])).status,
    ).toBe('TERMINATED');

    // Mở thu hồi trước khi ghi khóa tài khoản bị từ chối.
    const beforeLock = await call().post('NV-ITA2', `/offboarding-cases/${caseId}/revocations`, {});
    expect([beforeLock.status, call().codeOf(beforeLock)]).toEqual([409, 'OFFBOARDING_CASE.ACCOUNT_LOCK_NOT_RECORDED']);

    // Ghi khóa tài khoản rồi mở thu hồi: thành công, tạo tác vụ nguồn ABRUPT_DEPARTURE.
    const lock = await call().post('NV-ITA2', `/offboarding-cases/${caseId}/account-lock`, {
      evidenceDocumentIds: [await world.evidence('NV-ITA2', 'ACCOUNT_LOCK_EVIDENCE')],
      note: 'Đã khóa tài khoản công ty và thu hồi phiên đăng nhập',
    });
    expect(lock.status).toBe(200);

    const opened = await call().post('NV-ITA2', `/offboarding-cases/${caseId}/revocations`, {});
    expect(opened.status).toBe(200);
    expect(
      await world.facts.rows<{ revocation_source: string }>(
        `SELECT t.revocation_source::text
           FROM provisioning_tasks t JOIN license_assignments a ON a.id = t.assignment_id
          WHERE t.kind = 'REVOKE' AND a.employee_id = $1`,
        [lanId],
      ),
    ).toEqual(Array.from({ length: heldBefore }, () => ({ revocation_source: 'ABRUPT_DEPARTURE' })));

    const openAgain = await call().post('NV-ITA2', `/offboarding-cases/${caseId}/revocations`, {});
    expect([openAgain.status, call().codeOf(openAgain)]).toEqual([409, 'OFFBOARDING_CASE.NOTHING_TO_REVOKE']);

    // Hồ sơ BLOCK_NOW đã ở trạng thái LEFT ngay khi ghi; kiểm tra route đóng tay cũ đã bỏ (404) và lượt đóng tự động không đóng được khi còn tác vụ thu hồi.
    const oldClosureRoute = await call().post('NV-ITA2', `/offboarding-cases/${caseId}/closure`);
    expect(oldClosureRoute.status).toBe(404);

    await world.clock.sweep('departureClosure');
    const detail = call().data<OffboardingDetailWire>(await call().get('NV-SA', `/offboarding-cases/${caseId}`));
    expect(detail.state).toBe('LEFT');
    expect(detail.closure).toBeNull();
    expect(detail.blockers.PERSONAL_RIGHTS_OPEN).toBe(heldBefore);
  });

  it('VD-N4d: người không còn quyền nào nghỉ đột ngột: khóa rồi mở thu hồi ⟹ 409 NOTHING_TO_REVOKE, không tạo tác vụ mới #24 @B0', async () => {
    const nobody = await world.facts.employeeId('NV-ENG9');
    expect(
      await world.facts.count(
        'license_assignments',
        'employee_id = $1 AND valid_until IS NULL AND cancelled_at IS NULL',
        [nobody],
      ),
    ).toBe(0);

    const recorded = await call().post('NV-SA', '/offboarding-cases', {
      employeeId: nobody,
      accessBlockMode: 'BLOCK_NOW',
      groundsNote,
    });
    expect(recorded.status).toBe(201);
    const id = call().data<{ id: string }>(recorded).id;
    const revokesBefore = await world.facts.count('provisioning_tasks', "kind = 'REVOKE'");

    const lock = await call().post('NV-ITA2', `/offboarding-cases/${id}/account-lock`, {
      evidenceDocumentIds: [await world.evidence('NV-ITA2', 'ACCOUNT_LOCK_EVIDENCE')],
      note: 'Đã khóa tài khoản',
    });
    expect(lock.status).toBe(200);

    const revoke = await call().post('NV-ITA2', `/offboarding-cases/${id}/revocations`, {});
    expect([revoke.status, call().codeOf(revoke)]).toEqual([409, 'OFFBOARDING_CASE.NOTHING_TO_REVOKE']);
    expect(await world.facts.count('provisioning_tasks', "kind = 'REVOKE'")).toBe(revokesBefore);
  });
});
