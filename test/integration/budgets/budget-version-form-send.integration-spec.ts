import request from 'supertest';
import type { Response } from 'supertest';
import { VersionFormService } from '../../../src/modules/budgets/budget-forms/version-form.service';
import { CarriedOverContributions } from '../../../src/modules/budgets/public/budgets.extension-points';
import { BudgetAttachmentHarness, SAMPLE_PDF } from '../../support/budget-attachment-harness';
import { buildCycleForm, buildVersionForm, versionFormExample } from '../../support/budget-form';

const h = new BudgetAttachmentHarness();

describe('send a budget version with BM-12', () => {
  let carried: CarriedOverContributions;
  let counter = 0;

  const send = (id: string, formAttachmentId: string) =>
    h.withLockedCycle(
      async () =>
        request(h.server())
          .post(`/api/v1/budget-versions/${id}/submission`)
          .set(h.as(h.finance))
          .send({ formAttachmentId }),
      h.next,
    );

  const snapshot = async (id: string) =>
    (
      await h.ctx.sql.query<{
        state: string;
        form_lines: unknown[] | null;
        form_warnings: { items: unknown[] } | null;
        form_attachment_id: string | null;
      }>('SELECT state, form_lines, form_warnings, form_attachment_id FROM budget_versions WHERE id = $1', [id])
    ).rows[0];

  async function setup(base?: number) {
    const fixture = await versionFormExample(h, `S${++counter}`, base);
    jest.spyOn(carried, 'rowsOf').mockResolvedValue(fixture.carried);
    return fixture;
  }

  function problem(response: Response, shape: object) {
    expect(response.status).toBe(422);
    expect(h.errorOf(response)).toMatchObject({
      code: 'BUDGET_VERSION.FORM_INVALID',
      details: { problems: [expect.objectContaining(shape)] },
    });
  }

  function invalidAttachment(response: Response) {
    expect(response.status).toBe(422);
    expect(h.errorOf(response)).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: { issues: [expect.objectContaining({ code: 'custom', path: ['formAttachmentId'] })] },
    });
  }

  beforeAll(async () => {
    await h.start();
    carried = h.ctx.app.get(CarriedOverContributions, { strict: false });
  }, 240_000);
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  it('C-3 stores four rows and no warnings for an unchanged template', async () => {
    const { version } = await setup();
    const form = await buildVersionForm(h, version.id, { fit: false });
    expect((await send(version.id, form)).status).toBe(200);
    const stored = await snapshot(version.id);
    expect(stored).toMatchObject({ state: 'SENT', form_attachment_id: form, form_warnings: { items: [] } });
    expect(stored.form_lines).toHaveLength(4);
  });

  it('C-R3 sends BM-12 after a carried request is approved following template download', async () => {
    const { version, carried: rows } = await setup();
    const form = await buildVersionForm(h, version.id, { fit: false });
    jest.spyOn(carried, 'rowsOf').mockResolvedValue(rows.map((row) => ({ ...row, group: 'APPROVED' })));

    expect((await send(version.id, form)).status).toBe(200);
    const stored = await snapshot(version.id);
    expect(stored).toMatchObject({ state: 'SENT', form_warnings: { items: [] } });
    expect(stored.form_lines).toContainEqual(
      expect.objectContaining({ lineCode: 'CP-Notion', source: 'CARRIED_OVER', requestedMinor: '3000000' }),
    );
  });

  it('C-4 stores the reason and the original and final amounts when Finance reduces Figma', async () => {
    const { version } = await setup(51_000_000);
    const form = await buildVersionForm(h, version.id, { fit: false, cells: { I11: 30_000_000, J11: 'cắt 2 seat' } });
    expect((await send(version.id, form)).status).toBe(200);
    expect((await snapshot(version.id)).form_warnings?.items).toEqual([
      {
        code: 'PROPOSAL_LINE_CHANGED',
        lineCode: 'BM10-6',
        expected: '36000000',
        actual: '30000000',
        reason: 'cắt 2 seat',
      },
    ]);
  });

  it('C-5 does not send a changed proposal row without the reason', async () => {
    const { version } = await setup(51_000_000);
    const form = await buildVersionForm(h, version.id, { fit: false, cells: { I11: 30_000_000 } });
    problem(await send(version.id, form), { kind: 'REASON_REQUIRED', row: 11 });
    expect(await snapshot(version.id)).toMatchObject({ state: 'DRAFT', form_lines: null });
  });

  it('C-6 refuses a workbook whose total differs from the base of the version', async () => {
    const { version } = await setup(50_000_000);
    const form = await buildVersionForm(h, version.id, { fit: false });
    problem(await send(version.id, form), { kind: 'BASE_MISMATCH', expected: '50000000', actual: '57000000' });
  });

  it('C-8 sends a deleted proposal row as a warning', async () => {
    const { version } = await setup(45_000_000);
    const form = await buildVersionForm(h, version.id, { fit: false, removeRows: [12] });
    expect((await send(version.id, form)).status).toBe(200);
    expect((await snapshot(version.id)).form_warnings?.items).toEqual([
      { code: 'PROPOSAL_LINE_CUT', lineCode: 'BM10-7', expected: '12000000', actual: null, reason: null },
    ]);
  });

  it('C-15 refuses another version’s file', async () => {
    const { version } = await setup();
    const other = await setup();
    invalidAttachment(await send(version.id, await buildVersionForm(h, other.version.id, { fit: false })));
  });

  it('C-15 refuses a PDF', async () => {
    const { version } = await setup();
    const form = await h.uploaded(SAMPLE_PDF, h.finance, { versionId: version.id });
    invalidAttachment(await send(version.id, form));
  });

  it('C-15 refuses a removed form', async () => {
    const { version } = await setup();
    const form = await buildVersionForm(h, version.id, { fit: false });
    await h.removeVersionAttachment(version.id, form).expect(200);
    invalidAttachment(await send(version.id, form));
  });

  it('C-16 verifies the attachment again after obtaining the submission locks', async () => {
    const { version } = await setup();
    const form = await buildVersionForm(h, version.id, { fit: false });
    const forms = h.ctx.app.get(VersionFormService, { strict: false });
    const prepare = forms.prepareForSend.bind(forms);
    jest.spyOn(VersionFormService.prototype, 'prepareForSend').mockImplementationOnce(async (id, attachmentId) => {
      const prepared = await prepare(id, attachmentId);
      await h.removeVersionAttachment(id, attachmentId).expect(200);
      return prepared;
    });
    invalidAttachment(await send(version.id, form));
    expect(await snapshot(version.id)).toMatchObject({ state: 'DRAFT', form_attachment_id: null });
  });

  it('C-20 sends an unchanged baseline template with only carried rows', async () => {
    const { carried: rows } = await setup();
    const department = await h.departmentWithUnit(`BM12-B${++counter}`);
    jest.spyOn(carried, 'rowsOf').mockResolvedValue(rows.map((row) => ({ ...row, costCenterId: department.unitId })));
    await h.withLockedCycle(async () => {
      const response = await h
        .createVersion({ source: 'BASELINE', year: h.next, costCenterId: department.unitId })
        .expect(201);
      const { version } = h.dataOf<{ version: { id: string; origin: string } }>(response);
      expect(version.origin).toBe('BASELINE_NO_PROPOSAL');
      await h.updateVersion(version.id, { base: h.money(9_000_000) }).expect(200);
      const form = await buildVersionForm(h, version.id, { fit: false });
      const sent = await request(h.server())
        .post(`/api/v1/budget-versions/${version.id}/submission`)
        .set(h.as(h.finance))
        .send({ formAttachmentId: form });
      expect(sent.status).toBe(200);
      expect((await snapshot(version.id)).form_warnings?.items).toEqual([]);
      expect((await snapshot(version.id)).form_lines).toHaveLength(2);
    }, h.next);
  });

  it('C-61 snapshots the system amount seen when sending', async () => {
    const { version, carried: rows } = await setup(51_000_000);
    const form = await buildVersionForm(h, version.id, { fit: false, cells: { I11: 30_000_000, J11: 'cắt 2 seat' } });
    expect((await send(version.id, form)).status).toBe(200);
    jest.spyOn(carried, 'rowsOf').mockResolvedValue([{ ...rows[0], amountMinor: 7_000_000n }, rows[1]]);
    const detail = h.dataOf<{ version: { formCheck: { lines: unknown[] } } }>(
      await h.versionOf(version.id).expect(200),
    );
    expect(detail.version.formCheck.lines).toContainEqual(
      expect.objectContaining({ lineCode: 'CS-Slack', requestedMinor: '6000000' }),
    );
  });

  it('C-57 sends using a combined workbook without a VERSION attachment', async () => {
    const year = h.year + 2;
    await h.openedCycle(year);
    const { version } = await versionFormExample(h, 'C57', 48_000_000, year);
    const id = await buildCycleForm(h, year);
    await h.lockedCycle(year);
    expect(h.dataOf(await h.listVersionAttachments(version.id).expect(200))).toMatchObject({ items: [] });
    await request(h.server())
      .post(`/api/v1/budget-versions/${version.id}/submission`)
      .set(h.as(h.finance))
      .send({ formAttachmentId: id })
      .expect(200);
    expect(await snapshot(version.id)).toMatchObject({ state: 'SENT', form_attachment_id: id });
  });

  it('VD-N16a: sends BM-12 with two LINE_NAME_CHANGED warnings when two codes are swapped without blocking', async () => {
    const { version } = await setup(57_000_000);
    const form = await buildVersionForm(h, version.id, {
      fit: false,
      cells: {
        A11: 'BM10-7',
        A12: 'BM10-6',
        I11: 12_000_000,
        I12: 36_000_000,
      },
    });
    expect((await send(version.id, form)).status).toBe(200);
    const stored = await snapshot(version.id);
    expect(stored.state).toBe('SENT');
    expect(stored.form_warnings?.items).toEqual([
      {
        code: 'LINE_NAME_CHANGED',
        lineCode: 'BM10-6',
        expected: 'Figma · Pro',
        actual: 'Jira · Standard',
        reason: null,
      },
      {
        code: 'LINE_NAME_CHANGED',
        lineCode: 'BM10-7',
        expected: 'Jira · Standard',
        actual: 'Figma · Pro',
        reason: null,
      },
    ]);
  });
});
