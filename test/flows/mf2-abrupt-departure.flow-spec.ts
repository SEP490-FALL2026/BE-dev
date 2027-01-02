import { addWorkingDays } from '../../src/core/working-days';
import { FLOW_DEMO_PASSWORD } from '../support/flows/flow-template';
import { FlowWorld } from '../support/flows/flow-world';
import { k1Checklist } from '../support/k1-checklist';

interface OffboardingDetailWire {
  id: string;
  state: string;
  accessBlockMode: string;
  lastWorkingDay: string;
  accessBlocked: boolean;
  accessBlockedFrom: string | null;
  closed: boolean;
  mailboxLock: { recordedAt: string; recordedByAppUserId: string | null; recordedBySystem: boolean } | null;
  closure: { closedBySystem: boolean } | null;
  blockers: Record<string, number>;
}

type OpenRevokeTask = {
  id: string;
  status: string;
  provisioning_type: string;
};

async function completeRevocation(
  world: FlowWorld,
  itCode: string,
  task: OpenRevokeTask,
  withMailboxLock: boolean,
): Promise<void> {
  const calls = world.calls;
  if (task.status === 'QUEUED') {
    expect((await calls.post(itCode, `/provisioning-tasks/${task.id}/claim`)).status).toBe(200);
  }
  const evidenceId = await world.evidence(itCode, 'PROVISIONING_EVIDENCE');
  let completed;
  if (task.provisioning_type === 'K1') {
    completed = await calls.post(itCode, `/provisioning-tasks/${task.id}/personal-revocation`, {
      evidenceDocumentIds: [evidenceId],
      paidThroughOn: calls.today(),
      accessState: 'CUT',
      accessCutOn: calls.today(),
      k1Checklist: k1Checklist('DEPARTURE', 'Đã tắt gia hạn K1 và xử lý hộp thư khi nghỉ đột ngột', {
        withLock: withMailboxLock,
        startAt: world.clock.now().getTime() + 1000,
      }),
    });
  } else if (task.provisioning_type === 'K2') {
    completed = await calls.post(itCode, `/provisioning-tasks/${task.id}/seat-revocation`, {
      evidenceDocumentIds: [evidenceId],
      outcome: 'ACCOUNT_REMOVED',
    });
  } else if (task.provisioning_type === 'K4') {
    completed = await calls.post(itCode, `/provisioning-tasks/${task.id}/key-revocation`, {
      evidenceDocumentIds: [evidenceId],
      keyDisposition: 'RETURN_TO_STORE',
    });
  } else {
    completed = await calls.post(itCode, `/provisioning-tasks/${task.id}/internal-revocation`, {
      evidenceDocumentIds: [evidenceId],
    });
  }
  expect(completed.status).toBe(200);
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

    // Chạy lượt công bố chặn (như BlockMomentSweeper) để đóng Request mở và ghi block_announced_at trước khi đóng hồ sơ.
    await world.clock.sweep('blockAnnouncement');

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

    // Hồ sơ BLOCK_NOW đã ở trạng thái LEFT ngay khi ghi; kiểm tra route đóng tay cũ đã bỏ (404).
    const oldClosureRoute = await call().post('NV-ITA2', `/offboarding-cases/${caseId}/closure`);
    expect(oldClosureRoute.status).toBe(404);

    // Hoàn tất mọi tác vụ K1 (nếu có) và mọi tác vụ khác TRỪ đúng 1 tác vụ K2 cuối, ghi khóa hộp thư (1b),
    // rồi chạy departureClosure: hồ sơ vẫn phải mở vì còn đúng 1 quyền K2 (PERSONAL_RIGHTS_OPEN === 1).
    const openTasks = await world.facts.rows<OpenRevokeTask>(
      `SELECT t.id, t.status::text, p.provisioning_type::text
         FROM provisioning_tasks t
         JOIN license_assignments a ON a.id = t.assignment_id
         JOIN plans p ON p.id = a.plan_id
        WHERE t.kind = 'REVOKE'
          AND t.status IN ('QUEUED', 'IN_PROGRESS')
          AND a.employee_id = $1
        ORDER BY t.created_at, t.id`,
      [lanId],
    );
    expect(openTasks).toHaveLength(heldBefore);
    const k1Tasks = openTasks.filter((task) => task.provisioning_type === 'K1');
    const k2Tasks = openTasks.filter((task) => task.provisioning_type === 'K2');
    const otherTasks = openTasks.filter((task) => task.provisioning_type !== 'K1' && task.provisioning_type !== 'K2');
    expect(k2Tasks.length).toBeGreaterThanOrEqual(1);
    const lastK2Task = k2Tasks[k2Tasks.length - 1];

    for (const [index, task] of k1Tasks.entries()) {
      await completeRevocation(world, 'NV-ITA2', task, index === k1Tasks.length - 1);
    }
    for (const task of [...otherTasks, ...k2Tasks.slice(0, -1)]) {
      await completeRevocation(world, 'NV-ITA2', task, false);
    }

    let detail = call().data<OffboardingDetailWire>(await call().get('NV-SA', `/offboarding-cases/${caseId}`));
    if (detail.mailboxLock === null) {
      const mailboxLock = await call().post('NV-ITA2', `/offboarding-cases/${caseId}/mailbox-lock`, {
        evidenceDocumentIds: [await world.evidence('NV-ITA2', 'MAILBOX_LOCK_EVIDENCE')],
        note: 'Đã khóa hộp thư vĩnh viễn sau khi khóa tài khoản',
      });
      expect(mailboxLock.status).toBe(200);
      detail = call().data<OffboardingDetailWire>(await call().get('NV-SA', `/offboarding-cases/${caseId}`));
    }
    expect(detail.mailboxLock).not.toBeNull();
    expect(detail.state).toBe('LEFT');
    expect(detail.closed).toBe(false);
    expect(detail.closure).toBeNull();
    expect(detail.blockers.PERSONAL_RIGHTS_OPEN).toBe(1);

    await world.clock.sweep('departureClosure');
    const afterSweep = call().data<OffboardingDetailWire>(await call().get('NV-SA', `/offboarding-cases/${caseId}`));
    expect(afterSweep.state).toBe('LEFT');
    expect(afterSweep.closed).toBe(false);
    expect(afterSweep.closure).toBeNull();
    expect(afterSweep.blockers.PERSONAL_RIGHTS_OPEN).toBe(1);

    // Hoàn tất tác vụ K2 cuối cùng: hồ sơ tự đóng bởi hệ thống (state giữ LEFT, closed = true, closure.closedBySystem = true).
    await completeRevocation(world, 'NV-ITA2', lastK2Task, false);
    const closedDetail = call().data<OffboardingDetailWire>(await call().get('NV-SA', `/offboarding-cases/${caseId}`));
    expect(closedDetail.state).toBe('LEFT');
    expect(closedDetail.closed).toBe(true);
    expect(closedDetail.closure).toMatchObject({ closedBySystem: true });
    expect(closedDetail.blockers).toEqual({});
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
