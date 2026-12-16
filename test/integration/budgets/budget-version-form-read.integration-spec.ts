import request from 'supertest';
import { CarriedOverContributions } from '../../../src/modules/budgets/public/budgets.extension-points';
import { BudgetAttachmentHarness, SAMPLE_PDF } from '../../support/budget-attachment-harness';
import { buildCycleForm, buildVersionForm, versionFormExample } from '../../support/budget-form';
import type { Person } from '../../support/request-harness';

const h = new BudgetAttachmentHarness();

describe('read the stored BM-12 check', () => {
  let boss: Person;
  let otherHead: Person;
  let carried: CarriedOverContributions;
  let counter = 0;

  const send = (id: string, formAttachmentId: string) =>
    h.withLockedCycle(
      async () =>
        request(h.server())
          .post(`/api/v1/budget-versions/${id}/submission`)
          .set(h.as(h.finance))
          .send({ formAttachmentId })
          .expect(200),
      h.next,
    );
  const returned = (id: string) =>
    h.decideVersion(id, { decision: 'RETURN', reason: 'Review the BM-12 totals' }, boss.account).expect(200);
  const changed = { fit: false, cells: { I11: 30_000_000, J11: 'cắt 2 seat' } };

  async function setup(base = 51_000_000) {
    const example = await versionFormExample(h, `R${++counter}`, base);
    jest.spyOn(carried, 'rowsOf').mockResolvedValue(example.carried);
    const attachmentId = await buildVersionForm(h, example.version.id, changed);
    return { ...example, attachmentId };
  }

  beforeAll(async () => {
    await h.start();
    const unit = await h.departmentWithUnit('BM12-BOSS');
    boss = await h.staff(unit, 'BM12-APPROVER');
    await h.makeHead(unit, await h.staff(unit, 'BM12-EXEC-HEAD'));
    await h.setRole('SPENDING_APPROVER', boss);
    ({ head: otherHead } = await h.departmentWithHead('BM12-DES'));
    carried = h.ctx.app.get(CarriedOverContributions, { strict: false });
  }, 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('C-17 includes the warning for the spending approver and refuses both department heads', async () => {
    const { version, attachmentId, head } = await setup();
    await send(version.id, attachmentId);
    const res = await h.versionOf(version.id, boss.account).expect(200);
    expect(h.dataOf(res)).toMatchObject({
      version: { formCheck: { attachmentId, warnings: [expect.objectContaining({ code: 'PROPOSAL_LINE_CHANGED' })] } },
    });
    for (const account of [head.account, otherHead.account]) {
      expect(h.codeOf(await h.versionOf(version.id, account).expect(403))).toBe('AUTHORIZATION.FORBIDDEN');
    }
  });

  it('C-18 clears the saved check on edit and records a fresh check on resubmission', async () => {
    const { version, attachmentId } = await setup();
    await send(version.id, attachmentId);
    await returned(version.id);
    await h.updateVersion(version.id, { base: h.money(57_000_000) }).expect(200);
    expect(h.dataOf(await h.versionOf(version.id).expect(200))).toMatchObject({ version: { formCheck: null } });
    const replacement = await buildVersionForm(h, version.id, { fit: false });
    await send(version.id, replacement);
    expect(h.dataOf(await h.versionOf(version.id).expect(200))).toMatchObject({
      version: { formCheck: { attachmentId: replacement, warnings: [] } },
    });
  });

  it('C-19 previews the mismatch while the cycle is open and leaves the version unchanged', async () => {
    const { version, attachmentId } = await setup(57_000_000);
    const result = await request(h.server())
      .post(`/api/v1/budget-versions/${version.id}/form-check`)
      .set(h.as(h.finance))
      .send({ formAttachmentId: attachmentId })
      .expect(200);
    expect(h.dataOf(result)).toMatchObject({
      suggestedBaseMinor: '51000000',
      problems: [expect.objectContaining({ kind: 'BASE_MISMATCH' })],
    });
    expect(h.dataOf(await h.versionOf(version.id).expect(200))).toMatchObject({
      version: { state: 'DRAFT', base: { amount: '57000000' }, formCheck: null },
    });
  });

  it('C-42 returns all four saved rows including the reviewed amounts', async () => {
    const { version, attachmentId } = await setup();
    await send(version.id, attachmentId);
    const { version: detail } = h.dataOf<{ version: { formCheck: { lines: unknown[] } } }>(
      await h.versionOf(version.id).expect(200),
    );
    expect(detail.formCheck.lines).toHaveLength(4);
    expect(detail.formCheck.lines).toContainEqual({
      lineCode: 'BM10-6',
      source: 'PROPOSAL',
      software: 'Figma',
      plan: 'Pro',
      requestedMinor: '36000000',
      finalMinor: '30000000',
      reason: 'cắt 2 seat',
    });
  });

  it.each(['add', 'remove'])('C-62 clears the check after Finance changes VERSION attachments (%s)', async (action) => {
    const { version, attachmentId } = await setup();
    await send(version.id, attachmentId);
    await returned(version.id);
    if (action === 'add') await h.uploaded(SAMPLE_PDF, h.finance, { versionId: version.id });
    else await h.removeVersionAttachment(version.id, attachmentId).expect(200);
    expect(h.dataOf(await h.versionOf(version.id).expect(200))).toMatchObject({ version: { formCheck: null } });
  });

  it('C-49 clears the cycle form reference and both snapshots on editing a returned version', async () => {
    const year = h.year + 10;
    await h.openedCycle(year);
    const { version } = await versionFormExample(h, 'C49', 48_000_000, year);
    const id = await buildCycleForm(h, year);
    await h.lockedCycle(year);
    await request(h.server())
      .post(`/api/v1/budget-versions/${version.id}/submission`)
      .set(h.as(h.finance))
      .send({ formAttachmentId: id })
      .expect(200);
    expect(h.dataOf(await h.versionOf(version.id).expect(200))).toMatchObject({
      version: { formCheck: { attachmentId: id } },
    });
    await returned(version.id);
    await h.updateVersion(version.id, { base: h.money(47_000_000) }).expect(200);
    const { rows } = await h.ctx.sql.query(
      'SELECT form_attachment_id, form_lines, form_warnings FROM budget_versions WHERE id = $1',
      [version.id],
    );
    expect(rows[0]).toEqual({ form_attachment_id: null, form_lines: null, form_warnings: null });
    await request(h.server())
      .post(`/api/v1/budget-cycles/${year}/attachments/${id}/removal`)
      .set(h.as(h.finance))
      .expect(200);
  });
});
