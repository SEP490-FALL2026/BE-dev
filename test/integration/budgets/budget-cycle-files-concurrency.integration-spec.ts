import request from 'supertest';
import { ceilingFormWorkbook } from '../../../src/modules/budgets/budget-forms/ceiling-form.policy';
import { CycleRepo } from '../../../src/modules/budgets/cycle/cycle.repo';
import { BudgetAttachmentHarness } from '../../support/budget-attachment-harness';
import { buildCycleForm, declareCycleFile, versionFormExample } from '../../support/budget-form';
import { Barrier } from '../../support/concurrency-harness';

const h = new BudgetAttachmentHarness();

describe('concurrent changes to budget cycle files', () => {
  const post = (route: string) => request(h.server()).post(route).set(h.as(h.finance));

  beforeAll(async () => h.start(), 240_000);
  afterEach(() => {
    h.storage.beforeCall = undefined;
    jest.restoreAllMocks();
  });
  afterAll(async () => h.stop());

  it('C-58 keeps one of two simultaneous ceiling workbooks and withdraws the losing copy', async () => {
    const year = h.next;
    await h.openedCycle(year);
    const bytes = await ceilingFormWorkbook(year);
    const first = await declareCycleFile(h, year, 'CEILING', bytes);
    const second = await declareCycleFile(h, year, 'CEILING', bytes);
    const barrier = new Barrier(2);
    h.storage.beforeCall = (call) => (call === 'copyIfMatch' ? barrier.wait() : undefined);
    const results = await Promise.all([h.completeAttachment(first), h.completeAttachment(second)]);
    expect(results.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(h.codeOf(results.find((response) => response.status === 409)!)).toBe('BUDGET_ATTACHMENT.LIMIT_REACHED');
    const { rows } = await h.ctx.sql.query<{ id: string; final_object_key: string }>(
      `SELECT id, final_object_key FROM budget_attachments WHERE id = ANY($1::uuid[]) AND status = 'ATTACHED'`,
      [[first, second]],
    );
    expect(rows).toHaveLength(1);
    const copies = h.storage.copied.filter(({ to }) => to.startsWith('budget-documents/'));
    expect(copies).toHaveLength(2);
    expect(h.storage.deleted).toContain(copies.find(({ to }) => to !== rows[0].final_object_key)?.to);
  });

  it('C-59 serializes a submission and removal of the same CYCLE_FORM under the cycle lock', async () => {
    const year = h.year + 2;
    await h.openedCycle(year);
    const { version } = await versionFormExample(h, 'RACE', 48_000_000, year);
    const id = await buildCycleForm(h, year);
    await h.lockedCycle(year);
    const repo = h.ctx.app.get(CycleRepo, { strict: false });
    const lock = repo.lockByYear.bind(repo);
    const barrier = new Barrier(2);
    let release!: () => void;
    const requestEnded = new Promise<void>((resolve) => {
      release = resolve;
    });
    let lockAttempts = 0;
    jest.spyOn(repo, 'lockByYear').mockImplementation(async (tx, organizationId, targetYear, mode) => {
      if (targetYear === year && mode === 'UPDATE') {
        lockAttempts += 1;
        await Promise.race([barrier.wait(), requestEnded]);
      }
      return lock(tx, organizationId, targetYear, mode);
    });
    const [send, remove] = await Promise.all([
      Promise.resolve(post(`/api/v1/budget-versions/${version.id}/submission`).send({ formAttachmentId: id })).finally(
        release,
      ),
      Promise.resolve(post(`/api/v1/budget-cycles/${year}/attachments/${id}/removal`)).finally(release),
    ]);
    expect({ lockAttempts, statuses: [send.status, remove.status] }).toMatchObject({ lockAttempts: 2 });
    if (send.status === 200) {
      expect(remove.status).toBe(409);
      expect(h.codeOf(remove)).toBe('BUDGET_ATTACHMENT.IN_USE');
    } else {
      expect([send.status, remove.status]).toEqual([422, 200]);
      expect(h.codeOf(send)).toBe('VALIDATION_ERROR');
    }
  });
});
