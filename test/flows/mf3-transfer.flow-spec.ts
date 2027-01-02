import { FlowWorld } from '../support/flows/flow-world';
import { k1Checklist } from '../support/k1-checklist';

interface MoneyEntry {
  currency: string;
  amountMinor: string;
}

interface TransferMoneyBack {
  cancelledRequests: MoneyEntry[];
  unusedRightMonths: MoneyEntry[];
  total: MoneyEntry[];
}

interface TransferPreviewWire {
  rightsToRevoke: { assignmentId: string; provisioningType: string; revocable: boolean }[];
  openRequestsToCancel: { requestId: string; line: boolean; state: string }[];
  moneyBack: TransferMoneyBack;
}

interface TransferDetailWire {
  id: string;
  status: string;
  phase: string;
  moneyBack: TransferMoneyBack | null;
  closure: { closedBySystem: boolean; closedByAppUserId: string | null } | null;
  oldRights: { assignmentId: string; stillHeld: boolean; taskId: string | null }[];
}

const vndMinor = (entries: readonly MoneyEntry[]): bigint =>
  BigInt(entries.find((entry) => entry.currency === 'VND')?.amountMinor ?? '0');

/**
 * MF-3 điều chuyển trên bộ dữ liệu `shared-demo-v5` (SPEC N4, VD-N4a & VD-N4b):
 * - Trưởng phòng mới không phải quyết gì (`transferReview*` đã bỏ).
 * - Tới ngày hiệu lực, hệ thống tự hủy Request mở của phòng cũ, trả tiền về ngân sách phòng cũ khớp bản xem trước,
 *   và mở thu hồi mọi quyền trả phí của phòng cũ.
 * - Khi IT hoàn tất mọi tác vụ thu hồi, hồ sơ điều chuyển tự đóng và người chuyển gửi Request mới được ở phòng mới (tiền giữ ở CC phòng mới).
 */
describe('MF-3 điều chuyển: thu hồi tự động, hoàn ngân sách và Request ở phòng mới @MF3 @D1', () => {
  let world: FlowWorld;
  let moverId: string;
  let transferId: string;
  let preview: TransferPreviewWire;
  let releaseIdsBefore: string[];

  const call = () => world.calls;
  const groundsNote = 'Quyết định điều chuyển QĐ-ĐC-2026-05 của Phòng Nhân sự';

  beforeAll(async () => {
    world = await FlowWorld.open();
    await world.actors.ensure('NV-SA', 'NV-ENG2', 'NV-ITA1', 'NV-ITA2', 'NV-DESH', 'NV-CEO');
    moverId = await world.facts.employeeId('NV-ENG2');
    const des = (await world.facts.one<{ id: string }>(`SELECT id FROM departments WHERE code = 'DES'`)).id;

    // Super Admin không tự ghi điều chuyển cho chính mình.
    const self = await call().post('NV-SA', '/department-transfers', {
      employeeId: await world.facts.employeeId('NV-SA'),
      toDepartmentId: des,
      effectiveOn: call().inDays(1),
      groundsNote,
    });
    expect([self.status, call().codeOf(self)]).toEqual([403, 'PERSONNEL.SELF_CHANGE_FORBIDDEN']);
    expect(
      await world.facts.count('department_transfers', 'employee_id = $1', [await world.facts.employeeId('NV-SA')]),
    ).toBe(0);

    // Dữ liệu nền ghi ở D0 (luật đồng hồ CR-1): xem trước rồi ghi điều chuyển NV-ENG2 (ENG → DES) hiệu lực ngày mai.
    const body = {
      employeeId: moverId,
      toDepartmentId: des,
      effectiveOn: call().inDays(1),
      groundsNote,
    };
    const previewRes = await call().post('NV-SA', '/department-transfers/preview', body);
    expect(previewRes.status).toBe(200);
    preview = call().data<TransferPreviewWire>(previewRes);
    expect(preview.rightsToRevoke.filter((r) => r.revocable).length).toBeGreaterThanOrEqual(2);
    expect(preview.openRequestsToCancel.length).toBeGreaterThanOrEqual(1);

    const recorded = await call().post('NV-SA', '/department-transfers', body);
    expect(recorded.status).toBe(201);
    transferId = call().data<{ id: string }>(recorded).id;
    releaseIdsBefore = (await world.facts.rows<{ id: string }>(`SELECT id FROM budget_commitment_releases`)).map(
      (row) => row.id,
    );

    world.clock.jumpDays(1);
    await world.clock.sweep('organizationChange');
    await world.clock.sweep('transferEffect');
    for (const code of ['NV-SA', 'NV-ENG2', 'NV-ITA1', 'NV-ITA2', 'NV-DESH', 'NV-CEO']) {
      await world.actors.signIn(code);
    }
  }, 300000);

  afterAll(async () => {
    await world?.close();
  });

  it('VD-N4a: tới ngày hiệu lực, Request chờ cấp bị hủy, mọi quyền trả phí có tác vụ thu hồi và tiền trả về khớp bản xem trước #17 #18 @B3', async () => {
    const detailRes = await call().get('NV-SA', `/department-transfers/${transferId}`);
    expect(detailRes.status).toBe(200);
    const detail = call().data<TransferDetailWire>(detailRes);

    expect(detail.status).toBe('EFFECTIVE');
    expect(detail.phase).toBe('REVOKING');
    expect(detail.moneyBack).toEqual(preview.moneyBack);
    const totalVnd = vndMinor(preview.moneyBack.total);
    expect(totalVnd).toBeGreaterThan(0n);

    // Mọi Request đơn lẻ trong bản xem trước đã bị hủy.
    const allCancelledIds = preview.openRequestsToCancel.map((r) => r.requestId);
    const singleRequests = preview.openRequestsToCancel.filter((r) => !r.line).map((r) => r.requestId);
    expect(singleRequests.length).toBeGreaterThanOrEqual(1);
    const states = await world.facts.rows<{ id: string; state: string }>(
      `SELECT id, state::text FROM access_requests WHERE id = ANY($1::uuid[])`,
      [singleRequests],
    );
    for (const row of states) {
      expect(row.state).toBe('CANCELLED');
    }

    // Đối chiếu trực tiếp tiền đã giải phóng trong budget_commitment_releases với detail.moneyBack.
    const cancelledReleased = await world.facts.one<{ amount: string }>(
      `SELECT coalesce(sum(r.amount_minor), 0)::text AS amount
         FROM budget_commitment_releases r
         JOIN budget_commitments bc ON bc.id = r.commitment_id
        WHERE r.reason = 'REQUEST_CANCELLED'
          AND bc.request_id = ANY($1::uuid[])
          AND NOT (r.id = ANY($2::uuid[]))`,
      [allCancelledIds, releaseIdsBefore],
    );
    const unusedReleased = await world.facts.one<{ amount: string }>(
      `SELECT coalesce(sum(r.amount_minor), 0)::text AS amount
         FROM budget_commitment_releases r
        WHERE r.reason = 'TRANSFER_EFFECTIVE'
          AND r.reason_text LIKE $1`,
      [`transfer:${transferId}:assignment:%`],
    );
    const moneyBack = detail.moneyBack!;
    expect(BigInt(cancelledReleased.amount)).toBe(vndMinor(moneyBack.cancelledRequests));
    expect(BigInt(unusedReleased.amount)).toBe(vndMinor(moneyBack.unusedRightMonths));
    expect(BigInt(cancelledReleased.amount) + BigInt(unusedReleased.amount)).toBe(vndMinor(moneyBack.total));

    // SPEC N20: ghế của tác vụ GRANT đang cấp dở (R30) không có trong bản xem trước; preview.rightsToRevoke khớp 1-1 tác vụ REVOKE nguồn TRANSFER.
    const inFlightGrantRows = await world.facts.rows<{ assignment_id: string }>(
      `SELECT t.assignment_id
         FROM provisioning_tasks t
         JOIN license_assignments a ON a.id = t.assignment_id
        WHERE t.kind = 'GRANT'
          AND t.status IN ('QUEUED', 'RETRY_SCHEDULED', 'IN_PROGRESS', 'FAILED')
          AND a.employee_id = $1`,
      [moverId],
    );
    expect(inFlightGrantRows.length).toBeGreaterThanOrEqual(1);
    const previewedIds = new Set(preview.rightsToRevoke.map((r) => r.assignmentId));
    for (const row of inFlightGrantRows) {
      expect(previewedIds.has(row.assignment_id)).toBe(false);
    }
    const revocableIds = preview.rightsToRevoke.filter((r) => r.revocable).map((r) => r.assignmentId);
    expect(revocableIds.length).toBeGreaterThanOrEqual(2);
    const tasks = await world.facts.rows<{ assignment_id: string; status: string }>(
      `SELECT t.assignment_id, t.status::text
         FROM provisioning_tasks t
         JOIN license_assignments a ON a.id = t.assignment_id
        WHERE t.kind = 'REVOKE'
          AND a.employee_id = $1
          AND t.status IN ('QUEUED', 'IN_PROGRESS')
          AND (
            t.revocation_source = 'TRANSFER'
            OR EXISTS (
              SELECT 1 FROM provisioning_task_reasons r
               WHERE r.task_id = t.id AND r.source = 'TRANSFER' AND r.reference_id = $2
            )
          )`,
      [moverId, transferId],
    );
    expect(new Set(tasks.map((t) => t.assignment_id))).toEqual(new Set(revocableIds));
  });

  it('VD-N4b: sau khi IT hoàn tất toàn bộ thu hồi, hồ sơ điều chuyển đóng và NV-ENG2 gửi Request mới ở DES giữ tiền ở CC-DES #17 #18 @B3', async () => {
    const itCode = 'NV-ITA2';
    // Tác vụ GRANT đang dở của phòng cũ (R30 trong shared-demo-v5): IT chốt thất bại để không còn quyền chờ cấp giữ hồ sơ mở.
    const inFlightGrants = await world.facts.rows<{ id: string }>(
      `SELECT t.id
         FROM provisioning_tasks t
         JOIN license_assignments a ON a.id = t.assignment_id
        WHERE t.kind = 'GRANT'
          AND t.status = 'IN_PROGRESS'
          AND a.employee_id = $1`,
      [moverId],
    );
    for (const grant of inFlightGrants) {
      const failed = await call().post(itCode, `/provisioning-tasks/${grant.id}/report-failure`, {
        reason: 'Người nhận đã chuyển phòng, dừng cấp quyền phòng cũ',
      });
      expect(failed.status).toBe(200);
      const closed = await call().post(itCode, `/provisioning-tasks/${grant.id}/close-failed`, {
        reason: 'Đóng tác vụ cấp phòng cũ sau điều chuyển',
      });
      expect(closed.status).toBe(200);
    }

    const openTasks = await world.facts.rows<{
      id: string;
      status: string;
      provisioning_type: string;
    }>(
      `SELECT t.id, t.status::text, p.provisioning_type::text
         FROM provisioning_tasks t
         JOIN license_assignments a ON a.id = t.assignment_id
         JOIN plans p ON p.id = a.plan_id
        WHERE t.kind = 'REVOKE'
          AND t.status IN ('QUEUED', 'IN_PROGRESS')
          AND a.employee_id = $1
        ORDER BY t.created_at, t.id`,
      [moverId],
    );
    expect(openTasks.length).toBeGreaterThanOrEqual(2);

    for (const task of openTasks) {
      if (task.status === 'QUEUED') {
        const claimed = await call().post(itCode, `/provisioning-tasks/${task.id}/claim`);
        expect(claimed.status).toBe(200);
      }
      const evidenceId = await world.evidence(itCode, 'PROVISIONING_EVIDENCE');
      let completed;
      if (task.provisioning_type === 'K1') {
        completed = await call().post(itCode, `/provisioning-tasks/${task.id}/personal-revocation`, {
          evidenceDocumentIds: [evidenceId],
          paidThroughOn: call().today(),
          accessState: 'CUT',
          accessCutOn: call().today(),
          k1Checklist: k1Checklist('STILL_EMPLOYED', 'Đã tắt gia hạn K1 sau điều chuyển', {
            startAt: world.clock.now().getTime() + 1000,
          }),
        });
      } else if (task.provisioning_type === 'K2') {
        completed = await call().post(itCode, `/provisioning-tasks/${task.id}/seat-revocation`, {
          evidenceDocumentIds: [evidenceId],
          outcome: 'ACCOUNT_REMOVED',
        });
      } else if (task.provisioning_type === 'K4') {
        completed = await call().post(itCode, `/provisioning-tasks/${task.id}/key-revocation`, {
          evidenceDocumentIds: [evidenceId],
          keyDisposition: 'RETURN_TO_STORE',
        });
      } else {
        completed = await call().post(itCode, `/provisioning-tasks/${task.id}/internal-revocation`, {
          evidenceDocumentIds: [evidenceId],
        });
      }
      expect(completed.status).toBe(200);
    }

    await world.clock.sweep('transferEffect');
    const closedDetail = call().data<TransferDetailWire>(
      await call().get('NV-SA', `/department-transfers/${transferId}`),
    );
    expect(closedDetail.phase).toBe('CLOSED');
    expect(closedDetail.closure).toMatchObject({ closedBySystem: true, closedByAppUserId: null });

    // NV-ENG2 gửi Request mới ở DES: nhận 201 và khi duyệt chi, tiền giữ ở Cost Center CC-DES.
    const canva = await call().planId('Canva Business');
    const created = await call().post('NV-ENG2', '/access-requests', {
      planId: canva,
      businessReason: 'Cần công cụ thiết kế tại phòng DES sau điều chuyển',
      termMonths: 1,
    });
    expect(created.status).toBe(201);
    const requestData = call().data<{ request: { id: string; department: { code: string } } }>(created);
    expect(requestData.request.department.code).toBe('DES');

    const reqId = requestData.request.id;
    expect((await call().approveNeed('NV-DESH', reqId)).status).toBe(200);
    const batched = await call().submitBatch('NV-DESH', [reqId]);
    expect(batched.status).toBe(201);
    const batchResult = call().data<{ results: { outcome: string }[] }>(batched).results[0];
    if (batchResult.outcome === 'AWAITING_RESERVE_CONFIRMATION') {
      const confirmed = await call().post('NV-DESH', `/access-requests/${reqId}/reserve-confirmation`, {
        reason: 'Bổ sung công cụ cho thành viên mới chuyển về DES',
      });
      expect(confirmed.status).toBe(200);
    }
    const spent = await call().post('NV-CEO', `/access-requests/${reqId}/spend-approval`, { decision: 'APPROVE' });
    expect(spent.status).toBe(200);

    const commitment = await world.facts.one<{ code: string; state: string; amount_minor: string }>(
      `SELECT cc.code, bc.state::text, bc.amount_minor::text
         FROM budget_commitments bc
         JOIN cost_centers cc ON cc.id = bc.cost_center_id
        WHERE bc.request_id = $1`,
      [reqId],
    );
    expect(commitment.code).toBe('CC-DES');
    expect(commitment.state).toBe('HELD');
    expect(BigInt(commitment.amount_minor)).toBeGreaterThan(0n);
  });
});
