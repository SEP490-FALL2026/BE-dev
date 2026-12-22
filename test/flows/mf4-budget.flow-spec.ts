import type { Response } from 'supertest';
import { sendingCycleLock } from '../support/budget-files';
import { attachedVersionForm, MISSING_FORM_ATTACHMENT_ID } from '../support/budget-form';
import { confirmationBody, decryptConfirmationCode } from '../support/confirmation-challenge';
import { bm10Body, budgetFile } from '../support/flows/flow-budget';
import { appointHead } from '../support/flows/flow-people';
import { FlowWorld } from '../support/flows/flow-world';
import type { IssuedConfirmation } from '../../src/modules/identity-access/public/confirmation.types';

/**
 * MF-4 (`QĐ-111z`…`QĐ-111ad`, BG-1/BG-2, test-plan section 6): Finance makes a cycle a draft and opens it, each head sends `BM-10` (one amount
 * and its files) while it is open, the cycle locks the day after its deadline, Finance builds each version (from `BM-10`, or from the baseline
 * for a department that sent nothing) with the reserve Finance types as an amount (0 when none is typed), sends it with a file of its own,
 * and the spending approver approves it or returns it with a reason. An approved version is the current budget once Finance issues it with
 * the code of its mail (budget-review-v2 R5). Real sign-in, the seeded dataset, the bytes of the files through the
 * fake object storage, a clock the test moves, and nothing else replaced.
 *
 * The dataset (`shared-demo-v5`): the cycles of the year and of the next one are locked (their versions were sent) and every Cost Center holds
 * its approved version for the year (IT's from the baseline: the department has no head); for the next year Engineering's BM-10 waits for
 * Finance and the versions of Finance and IT wait for the spending approver; the cycle of the year after the next is open and holds one BM-10:
 * the one Finance gave back to Design (its head edits and sends it again). The scenarios that send BM-10 work on that cycle (Finance and
 * Engineering sent nothing there; IT has no head, so the scenario that needs IT's BM-10 names a head first), the whole cycle on a year after it
 * that the test makes.
 */
describe('MF-4 ngân sách năm: nháp → mở → BM-10 → chốt → phiên bản → duyệt/trả về @MF4 @D1', () => {
  let world: FlowWorld;
  /** The year the scenarios propose for: the open cycle, two years after the one of the clock (see the note above). */
  let year: number;
  let figma: string;

  const call = () => world.calls;
  const wire = (response: { body: unknown }) => (response.body as { data: Record<string, unknown> }).data;

  /** The head sends BM-10 of a year with one uploaded file: the id of the proposal. */
  const proposal = async (headCode: string, forYear = year, amount = '30000000'): Promise<string> => {
    const response = await call().post(headCode, '/budget-proposals', await bm10Body(world, headCode, forYear, amount));
    expect(response.status).toBe(201);

    return (wire(response).proposal as { id: string }).id;
  };

  /** Finance sends a version with a BM-12 workbook while the cycle is locked. */
  const sendVersion = async (id: string) => {
    const { employeeId } = await world.facts.one<{ employeeId: string }>(
      'SELECT created_by_employee_id AS "employeeId" FROM budget_versions WHERE id = $1',
      [id],
    );
    const form = await attachedVersionForm({ ctx: world.ctx, storage: world.storage, versionId: id, employeeId });
    return submit(id, { formAttachmentId: form ?? MISSING_FORM_ATTACHMENT_ID });
  };

  /** The submission of a version, with its cycle locked for the send as the fixture of the suites does (and open again after, for the BM-10 that follow). */
  const submit = (id: string, body: object = {}) =>
    sendingCycleLock.run(world.ctx.sql, id, call().today(), () =>
      call().post('NV-FIN1', `/budget-versions/${id}/submission`, body),
    );

  const versionState = async (id: string) =>
    (await world.facts.one<{ state: string }>(`SELECT state::text FROM budget_versions WHERE id = $1`, [id])).state;

  /** Finance issues approved versions: asks for the code, reads it from the mail, and signs the issuing with it. */
  const issue = async (versionIds: string[]) => {
    const asked = await call().post('NV-FIN1', '/budget-version-issuances/confirmation-challenges', { versionIds });
    expect(asked.status).toBe(201);
    const challenge = call().data<IssuedConfirmation>(asked);
    const code = await decryptConfirmationCode(world.ctx, challenge.challengeId);
    const issued = await call().post('NV-FIN1', '/budget-version-issuances', {
      versionIds,
      ...confirmationBody(challenge, code),
    });
    expect(issued.status).toBe(200);
  };

  beforeAll(async () => {
    world = await FlowWorld.open();
    year = Number(call().today().slice(0, 4)) + 2;
    figma = await call().planId('Figma Professional (Full seat)');
    // Seed v6 only creates cycles Y and Y+1; open cycle Y+2 via API as the fixture for these scenarios.
    expect(
      (
        await call().post('NV-FIN1', '/budget-cycles', {
          year,
          submissionDeadline: call().inDays(30),
          decisionDeadline: call().inDays(45),
          annualCeiling: { amount: '600000000' },
          sharedPoolReserve: { amount: '60000000' },
        })
      ).status,
    ).toBe(201);
    expect((await call().post('NV-FIN1', `/budget-cycles/${year}/opening`)).status).toBe(201);
  }, 300000);

  afterAll(async () => {
    await world?.close();
  });

  describe('F4-01 đề xuất chỉ có số tiền và tệp; không nhập dự phòng thì dự phòng 0 @MF4 @D1', () => {
    it('phòng Thiết kế có đề xuất bị Finance trả về: trưởng phòng sửa và gửi lại, Finance lập, Người duyệt chi duyệt, Finance ban hành #14 12b @B2', async () => {
      // Seed v6 has no pre-seeded Y+2 proposal: Design submits a BM-10 and Finance returns it via API first.
      const firstId = await proposal('NV-DESH', year, '25000000');
      const returned = await call().post('NV-FIN1', `/budget-proposals/${firstId}/return`, {
        reason: 'Cần bổ sung chi tiết danh sách phần mềm thiết kế',
      });
      expect(returned.status).toBe(200);
      const given = { id: firstId };
      const file = await budgetFile(world, 'NV-DESH', '/budget-proposals/attachments', 30_000_000n);
      const resent = await call().post('NV-DESH', `/budget-proposals/${given.id}/resubmission`, {
        requestedAmount: { amount: '30000000' },
        attachmentIds: [file],
        formAttachmentId: file,
      });
      expect(resent.status).toBe(201);
      const proposalId = (wire(resent).proposal as { id: string }).id;
      expect(proposalId).not.toBe(given.id);
      expect(await world.facts.count('budget_proposals', 'id = $1', [proposalId])).toBe(1);

      // Finance names the base only: the reserve is 0 (budget-lite H1) and the server gives the version a currency and a Cost Center.
      const created = await call().post('NV-FIN1', '/budget-versions', { proposalId, base: { amount: '30000000' } });
      expect(created.status).toBe(201);
      const version = wire(created).version as { id: string; reserve: { amount: string }; base: { amount: string } };
      expect(version.base.amount).toBe('30000000');
      expect(Number(version.reserve.amount)).toBe(0);
      const row = await world.facts.one<{
        currency: string;
        reserve_percent: number | null;
        cost_center_code: string;
        state: string;
      }>(
        `SELECT v.currency, v.reserve_percent, c.code AS cost_center_code, v.state::text AS state
           FROM budget_versions v JOIN cost_centers c ON c.id = v.cost_center_id WHERE v.id = $1`,
        [version.id],
      );
      expect(row).toEqual({ currency: 'VND', reserve_percent: null, cost_center_code: 'CC-DES', state: 'DRAFT' });

      // A version submission requires the id of its attached BM-12.
      const bare = await submit(version.id);
      expect([bare.status, call().codeOf(bare)]).toEqual([422, 'VALIDATION_ERROR']);
      expect(bare.body).toMatchObject({
        error: { details: { issues: [expect.objectContaining({ path: 'formAttachmentId' })] } },
      });
      expect((await sendVersion(version.id)).status).toBe(200);
      expect(await versionState(version.id)).toBe('SENT');
      expect(
        (await call().post('NV-CEO', `/budget-versions/${version.id}/decision`, { decision: 'APPROVE' })).status,
      ).toBe(200);
      expect(await versionState(version.id)).toBe('APPROVED_AWAITING_ISSUE');
      expect(wire(await call().get('NV-DESH', `/budgets/mine?year=${year}`)).budget).toMatchObject({
        status: 'NO_ACTIVE_BUDGET',
      });
      await issue([version.id]);
      expect(await versionState(version.id)).toBe('APPROVED');

      const mine = await call().get('NV-DESH', `/budgets/mine?year=${year}`);
      expect(mine.status).toBe(200);
      // The base 30 000 000 and no reserve make the 30 000 000 of the year; the proposal keeps its own total.
      expect(wire(mine).budget).toMatchObject({
        costCenter: { code: 'CC-DES' },
        year,
        status: 'ACTIVE',
        total: { amount: '30000000', currency: 'VND' },
        version: { number: 1 },
        proposal: { state: 'REVIEWED' },
      });
    });

    it('phòng có ngân sách của năm: Request của phòng Kỹ thuật được trình lô và có bước duyệt chi #6 @B1', async () => {
      // The budget of Design is tight on purpose and its people hold Figma or wait for it: the department with the room the scenario needs is
      // Engineering, whose budget the dataset made wide, and NV-ENG3 holds no Figma and waits for none.
      const id = await call().submitRequest('NV-ENG3', figma);
      expect((await call().approveNeed('NV-ENGH', id)).status).toBe(200);

      expect((await call().submitBatch('NV-ENGH', [id])).status).toBe(201);

      const check = await call().get('NV-FIN1', `/access-requests/${id}/budget-check`);
      expect(check.status).toBe(200);
      expect(wire(check).budgetCheck).toMatchObject({
        route: 'SPEND_APPROVAL',
        primaryCode: 'BUDGET_OK',
        yearCount: 1,
        // The price of the month (500 000 in v6) for the months left of the year, the month of today counted whole (BR-MF1-06).
        bindingTotal: { amount: String(500_000 * (12 - Number(call().today().slice(5, 7)) + 1)), currency: 'VND' },
      });
      expect(
        (await world.facts.one<{ state: string }>(`SELECT state::text FROM access_requests WHERE id = $1`, [id])).state,
      ).toBe('AWAITING_SPEND_DECISION');
    });
  });

  describe('F4-01 chỉ số tiền: Cost Center chỉ để chọn đơn vị của chính mình, tiền tệ không do client gửi @MF4 @D1', () => {
    it('đề xuất gửi Cost Center của phòng khác ⟹ 403; phiên bản gửi costCenterId, mọi chỗ gửi currency ⟹ 422 chỉ đúng key đó; không ghi gì #14 @B2', async () => {
      const issuesOf = (response: Response) =>
        (call().detailsOf(response) as { issues: { path: string }[] }).issues.map((issue) => issue.path);
      const proposals = await world.facts.count('budget_proposals');
      const versions = await world.facts.count('budget_versions');
      const costCenter = (await world.facts.one<{ id: string }>(`SELECT id FROM cost_centers WHERE code = 'CC-DES'`))
        .id;
      const valid = await bm10Body(world, 'NV-FINH', year, '1000000');

      const withCostCenter = await call().post('NV-FINH', '/budget-proposals', { ...valid, costCenterId: costCenter });
      const withCurrency = await call().post('NV-FINH', '/budget-proposals', {
        ...valid,
        requestedAmount: { amount: '1000000', currency: 'VND' },
      });
      const baseWithCurrency = await call().post('NV-FIN1', '/budget-versions', {
        proposalId: '5b1b4f7e-0a52-4b0e-9f5b-9f3c1a2d7e10',
        base: { amount: '1000000', currency: 'VND' },
      });
      const versionWithCostCenter = await call().post('NV-FIN1', '/budget-versions', {
        proposalId: '5b1b4f7e-0a52-4b0e-9f5b-9f3c1a2d7e10',
        base: { amount: '1000000' },
        costCenterId: costCenter,
      });

      // A head may name a Cost Center only to choose among the units they answer for (`QĐ-106k`): the Cost Center of another department is refused.
      expect(withCostCenter.status).toBe(403);
      expect(call().codeOf(withCostCenter)).toBe('BUDGET.NOT_YOUR_COST_CENTER');
      for (const response of [withCurrency, baseWithCurrency, versionWithCostCenter]) {
        expect(response.status).toBe(422);
        expect(call().codeOf(response)).toBe('VALIDATION_ERROR');
      }
      expect(issuesOf(versionWithCostCenter)).toEqual(['']);
      expect(issuesOf(withCurrency)).toEqual(['requestedAmount']);
      expect(issuesOf(baseWithCurrency)).toEqual(['base']);
      expect(await world.facts.count('budget_proposals')).toBe(proposals);
      expect(await world.facts.count('budget_versions')).toBe(versions);
      // The same proposal without the extra keys is accepted: the 422 came from the keys.
      expect((await call().post('NV-FINH', '/budget-proposals', valid)).status).toBe(201);
    });
  });

  describe('F4-01b dataset có ngân sách năm nay và năm sau @MF4 @D1', () => {
    it('Request 9 tháng (mức tối đa của gói mua theo tháng) của phòng Kỹ thuật đi thẳng tới duyệt chi, giữ chỗ một khoản cho năm của số tiền (QĐ-109) #14 @B1', async () => {
      const chatgpt = await call().planId('ChatGPT Plus');
      // ChatGPT Plus is bought by the month (K1): it takes 1 to 12 months and never more (QĐ-111i).
      // NV-ENG2 waits for ChatGPT Plus already (R25); NV-ENG3 does not.
      const id = await call().submitRequest('NV-ENG3', chatgpt, { termMonths: 9 });
      expect((await call().approveNeed('NV-ENGH', id)).status).toBe(200);
      expect((await call().submitBatch('NV-ENGH', [id])).status).toBe(201);

      const state = (
        await world.facts.one<{ state: string }>(`SELECT state::text FROM access_requests WHERE id = $1`, [id])
      ).state;
      expect(state).toBe('AWAITING_SPEND_DECISION');
      expect(
        (await call().post('NV-CEO', `/access-requests/${id}/spend-approval`, { decision: 'APPROVE' })).status,
      ).toBe(200);
      // Rewritten from "giữ chỗ cả hai năm": một Request có một số tiền cho một năm, không có lịch trả nhiều năm.
      expect(await world.facts.count('budget_commitments', 'request_id = $1', [id])).toBe(1);
    });
  });

  describe('F4-02 dự phòng nhập số tự do; yêu cầu sửa và từ chối @MF4 @D1', () => {
    it('dự phòng bất kỳ gửi được không cần lý do; Người duyệt chi yêu cầu sửa, Finance sửa và gửi lại #14 @B2', async () => {
      // IT has no head in the dataset (so no BM-10 of IT): the Super Admin names one, who sends IT's BM-10 of the year, and the version is built from it.
      await appointHead(world, 'ITO', { code: 'NV-ITH1', fullName: 'Trần Văn Thành' });
      const proposalId = await proposal('NV-ITH1');
      const created = await call().post('NV-FIN1', '/budget-versions', {
        proposalId,
        base: { amount: '30000000' },
        reserve: { amount: '6000000' },
      });
      // A reserve of any amount is sent with no reason (budget-lite H1).
      expect(created.status).toBe(201);
      const id = (wire(created).version as { id: string }).id;

      expect((await sendVersion(id)).status).toBe(200);

      expect(
        (
          await call().post('NV-CEO', `/budget-versions/${id}/decision`, {
            decision: 'RETURN',
            reason: 'Giải trình thêm dự phòng',
          })
        ).status,
      ).toBe(200);
      expect(await versionState(id)).toBe('CHANGES_REQUESTED');
      expect((await call().put('NV-FIN1', `/budget-versions/${id}`, { reserve: { amount: '3000000' } })).status).toBe(
        200,
      );
      expect((await sendVersion(id)).status).toBe(200);
      expect(await versionState(id)).toBe('SENT');
    });

    it('Người duyệt chi trả về một phiên bản khác phải nêu lý do; không còn từ chối (QĐ-111ad) #14 @B2', async () => {
      const proposalId = await proposal('NV-ENGH');
      const created = await call().post('NV-FIN1', '/budget-versions', { proposalId, base: { amount: '30000000' } });
      const id = (wire(created).version as { id: string }).id;
      expect((await sendVersion(id)).status).toBe(200);

      const noReason = await call().post('NV-CEO', `/budget-versions/${id}/decision`, { decision: 'RETURN' });
      expect([noReason.status, call().codeOf(noReason)]).toEqual([422, 'VALIDATION_ERROR']);
      const refusal = await call().post('NV-CEO', `/budget-versions/${id}/decision`, {
        decision: 'REJECT',
        reason: 'Chưa cần năm nay',
      });
      expect([refusal.status, call().codeOf(refusal)]).toEqual([422, 'VALIDATION_ERROR']);
      expect(await versionState(id)).toBe('SENT');
      expect(
        (
          await call().post('NV-CEO', `/budget-versions/${id}/decision`, {
            decision: 'RETURN',
            reason: 'Chưa cần năm nay',
          })
        ).status,
      ).toBe(200);
      expect(await versionState(id)).toBe('CHANGES_REQUESTED');
    });
  });

  describe('F4-03 bỏ revision và ngưỡng giá trị cao; ai không được quyết hoặc xem thì bị chặn @MF4 @D1', () => {
    it('route revision gỡ ⟹ 404; ngưỡng giá trị cao ⟹ 422 và không ghi gì #13 @B2', async () => {
      const before = await world.facts.count('budget_versions');

      const revision = await call().post('NV-FIN1', '/budget-versions/revisions', {});
      const threshold = await call().post('NV-FIN1', '/budget-versions', {
        proposalId: '5b1b4f7e-0a52-4b0e-9f5b-9f3c1a2d7e10',
        base: { amount: '1000000' },
        highValuePercent: 10,
      });

      expect(revision.status).toBe(404);
      expect(threshold.status).toBe(422);
      expect(call().codeOf(threshold)).toBe('VALIDATION_ERROR');
      expect(await world.facts.count('budget_versions')).toBe(before);
    });

    it('Finance không quyết phiên bản; trưởng phòng không đọc ngân sách phòng khác #14 @B2', async () => {
      const sent = await world.facts.one<{ id: string }>(
        `SELECT id FROM budget_versions WHERE state = 'SENT' OR state = 'CHANGES_REQUESTED' ORDER BY created_at DESC LIMIT 1`,
      );

      const finance = await call().post('NV-FIN1', `/budget-versions/${sent.id}/decision`, { decision: 'APPROVE' });
      const other = await call().get('NV-DESH', `/budget-versions/${sent.id}`);

      expect(finance.status).toBe(403);
      expect([other.status, call().codeOf(other)]).toEqual([403, 'AUTHORIZATION.FORBIDDEN']);
    });
  });
  describe('F4-04 vòng đời kỳ: nháp → mở → BM-10 → chốt sau hạn → phiên bản từ BM-10 hoặc số liệu nền → duyệt/trả về @MF4 @D1', () => {
    it('kỳ nháp không nhận BM-10; Finance dời hạn (nháp không cần lý do) rồi mở; trưởng phòng nộp; sau hạn kỳ khóa; Finance lập và gửi; Người duyệt chi duyệt một, trả về một; Finance ban hành bản đã duyệt #14 @B2', async () => {
      // The dataset has no draft cycle left, so Finance makes one for the year after the open one.
      const draftYear = year + 1;
      const made = await call().post('NV-FIN1', '/budget-cycles', {
        year: draftYear,
        submissionDeadline: call().inDays(400),
        decisionDeadline: call().inDays(420),
        annualCeiling: { amount: '600000000' },
        sharedPoolReserve: { amount: '60000000' },
      });
      expect(made.status).toBe(201);
      const cycle = async () => wire(await call().get('NV-FIN1', `/budget-cycles/${draftYear}`)) as { status: string };
      expect((await cycle()).status).toBe('DRAFT');

      // A draft takes no BM-10 (`QĐ-111z`).
      const early = await call().post(
        'NV-DESH',
        '/budget-proposals',
        await bm10Body(world, 'NV-DESH', draftYear, '1000'),
      );
      expect([early.status, call().codeOf(early)]).toEqual([409, 'BUDGET_CYCLE.NOT_OPEN']);

      // Finance moves the deadline of the draft to three days from today (no reason for a draft) and opens it.
      const moved = await call().as('NV-FIN1', 'patch', `/budget-cycles/${draftYear}`, {
        submissionDeadline: call().inDays(3),
        decisionDeadline: call().inDays(10),
      });
      expect(moved.status).toBe(200);
      expect((await call().post('NV-FIN1', `/budget-cycles/${draftYear}/opening`)).status).toBe(201);
      expect((await cycle()).status).toBe('OPEN');

      const design = await proposal('NV-DESH', draftYear, '40000000');
      const finance = await proposal('NV-FINH', draftYear, '20000000');

      // The day after the deadline the cycle is locked: a late BM-10 is refused, and nothing reopens it.
      world.clock.jumpDays(4);
      for (const code of ['NV-FIN1', 'NV-ENGH', 'NV-CEO']) await world.actors.signIn(code);
      expect((await cycle()).status).toBe('LOCKED');
      const late = await call().post(
        'NV-ENGH',
        '/budget-proposals',
        await bm10Body(world, 'NV-ENGH', draftYear, '1000'),
      );
      expect([late.status, call().codeOf(late)]).toEqual([409, 'BUDGET_CYCLE.LOCKED']);

      // IT sent nothing (it has no head): Finance builds its version from the baseline, flagged as having no proposal.
      const board = (await world.facts.one<{ id: string }>(`SELECT id FROM cost_centers WHERE code = 'CC-ITO'`)).id;
      const baseline = await call().post('NV-FIN1', '/budget-versions', {
        source: 'BASELINE',
        costCenterId: board,
        year: draftYear,
      });
      expect(baseline.status).toBe(201);
      const baselineId = (wire(baseline).version as { id: string }).id;
      expect(wire(await call().get('NV-FIN1', `/budget-versions/${baselineId}`)).version).toMatchObject({
        origin: 'BASELINE_NO_PROPOSAL',
        noProposalSubmitted: true,
      });

      // Design's BM-10 becomes a version that is approved; Finance's is returned with its reason.
      const approve = await call().post('NV-FIN1', '/budget-versions', {
        proposalId: design,
        base: { amount: '40000000' },
      });
      const approveId = (wire(approve).version as { id: string }).id;
      expect((await sendVersion(approveId)).status).toBe(200);
      expect(
        (await call().post('NV-CEO', `/budget-versions/${approveId}/decision`, { decision: 'APPROVE' })).status,
      ).toBe(200);
      expect(await versionState(approveId)).toBe('APPROVED_AWAITING_ISSUE');
      await issue([approveId]);
      expect(await versionState(approveId)).toBe('APPROVED');

      const back = await call().post('NV-FIN1', '/budget-versions', {
        proposalId: finance,
        base: { amount: '20000000' },
      });
      const backId = (wire(back).version as { id: string }).id;
      expect((await sendVersion(backId)).status).toBe(200);
      const returned = await call().post('NV-CEO', `/budget-versions/${backId}/decision`, {
        decision: 'RETURN',
        reason: 'Thiếu bảng kê thuê bao cần gia hạn',
      });
      expect(returned.status).toBe(200);
      expect(await versionState(backId)).toBe('CHANGES_REQUESTED');
    });
  });
});
