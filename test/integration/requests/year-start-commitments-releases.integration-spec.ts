import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { BudgetsApi } from '../../../src/modules/budgets/public/budgets.api';
import { BlockAnnouncementService } from '../../../src/modules/personnel/departure-deadline/block-announcement.service';
import { YearStartCommitmentsRepo } from '../../../src/modules/requests/year-start-commitments/year-start-commitments.repo';
import { pretendBusinessToday } from '../../support/pretend-today';
import { yearStartSettlementHarness } from '../../support/year-start-settlement-harness';

const {
  h,
  resetRuns,
  unit,
  planAt,
  people,
  groupApprovedOn,
  passOn,
  openGrant,
  finishGrant,
  finishRevocation,
  contract,
  monthHolds,
} = yearStartSettlementHarness();

describe("releasing a beneficiary's part of an initial year-start commitment", () => {
  beforeAll(async () => {
    await h.start();
    await h.withApprover();
  }, 240000);

  beforeEach(resetRuns);
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => h.stop());

  it('VD-F14v reads the beneficiary hold after acquiring the commitment lock', async () => {
    const u = await unit();
    const { subscription, plan } = await planAt('K2', 300_000);
    const [capped, remaining] = await people(u, 2);
    await contract(capped.employeeId, `${h.year}-12-31`);
    const id = await groupApprovedOn(u, plan, [capped, remaining], `${h.year}-11-01`, 3);
    await contract(capped.employeeId, null);
    const grantedOn = `${h.year}-12-10`;
    await finishGrant(await openGrant(id, subscription, grantedOn, capped.employeeId), grantedOn);
    const budgets = h.ctx.app.get(BudgetsApi, { strict: false });
    const repo = h.ctx.app.get(YearStartCommitmentsRepo, { strict: false });
    const locked = budgets.lockSeatCommitments.bind(budgets);
    const progress = repo.advance.bind(repo);
    let enter!: (pid: number) => void;
    let resume!: () => void;
    const entered = new Promise<number>((resolve) => {
      enter = resolve;
    });
    const hold = new Promise<void>((resolve) => {
      resume = resolve;
    });
    let passPid: number | undefined;
    const revocationLock = jest.spyOn(budgets, 'lockSeatCommitments').mockImplementationOnce(async (...args) => {
      const [tx, requestIds] = args;
      expect(requestIds).toEqual([id]);
      const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      enter(pid);
      await hold;
      return locked(...args);
    });
    const passConnection = jest.spyOn(repo, 'advance').mockImplementation(async (...args) => {
      const [{ pid }] = await args[0].$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      passPid = pid;
      return progress(...args);
    });

    const revoking = finishRevocation(id, capped.employeeId, `${h.next}-01-15`);
    void revoking.catch(() => undefined);
    try {
      const revokingPid = await Promise.race([
        entered,
        revoking.then(() => {
          throw new Error('Revocation completed before it asked for the commitment lock');
        }),
      ]);
      await passOn(`${h.next}-01-15`);
      expect(passPid).toEqual(expect.any(Number));
      expect(passPid).not.toBe(revokingPid);
      const holds = await h.ctx.sql.query(
        'SELECT employee_id, months FROM year_start_seat_holds WHERE request_id = $1 AND budget_year = $2',
        [id, h.next],
      );
      expect(holds.rows).toEqual(
        expect.arrayContaining([
          { employee_id: capped.employeeId, months: 1 },
          { employee_id: remaining.employeeId, months: 3 },
        ]),
      );
      resume();
      await revoking;
    } finally {
      resume();
      passConnection.mockRestore();
      revocationLock.mockRestore();
      await revoking.catch(() => undefined);
    }

    expect(await monthHolds(id)).toEqual([
      { month: `${h.next}-01-01`, share: '600000', released: '164516' },
      { month: `${h.next}-02-01`, share: '300000', released: '0' },
      { month: `${h.next}-03-01`, share: '300000', released: '0' },
    ]);
  });

  it.each([
    ['VD-S3', 'transfer', true, '1500000'],
    ['VD-S3', 'transfer', false, '900000'],
    ['VD-F14p / VD-S3', 'departure', true, '1500000'],
    ['VD-F14p / VD-S3', 'departure', false, '900000'],
  ] as const)(
    '%s %s shows the actual cancellation refund (old commitment held = %s)',
    async (_code, kind, held, amountMinor) => {
      const u = await unit();
      const destination = kind === 'transfer' ? await unit() : null;
      const { plan } = await planAt('K2', 300_000);
      const group = await people(u, 2);
      const id = await groupApprovedOn(u, plan, group, `${h.year}-11-01`, 3);
      const employeeId = group[0].employeeId;
      await passOn();

      const day = `${h.next}-01-05`;
      pretendBusinessToday(h.ctx.app, day);
      if (!held) {
        const budgets = h.ctx.app.get(BudgetsApi, { strict: false });
        const runner = h.ctx.app.get(TransactionRunner, { strict: false });
        await runner.run((tx) =>
          budgets.releaseForRequest(tx, {
            requestId: id,
            reason: 'REQUEST_CANCELLED',
            now: new Date(),
            amounts: [{ year: h.year, amountMinor: 1_200_000n }],
          }),
        );
      }
      const releaseRows = () =>
        h.ctx.sql.query<{ year: number; released: string }>(
          'SELECT year, released_minor::text AS released FROM budget_commitments WHERE request_id = $1 ORDER BY year',
          [id],
        );
      const before = (await releaseRows()).rows;
      const groundsNote = 'Change recorded by Human Resources';
      const body = destination
        ? { employeeId, toDepartmentId: destination.department.id, effectiveOn: day, groundsNote }
        : { employeeId, lastWorkingDay: day, accessBlockMode: 'BLOCK_NOW', groundsNote };
      const path = destination ? '/api/v1/department-transfers' : '/api/v1/offboarding-cases';
      const submit = (route: string) =>
        request(h.server()).post(route).set('Authorization', `Bearer ${h.admin}`).send(body);
      const preview = h.dataOf<{ commitmentToRelease: unknown[] }>(await submit(`${path}/preview`).expect(200));

      expect((await releaseRows()).rows).toEqual(before);
      const release = jest.spyOn(h.ctx.app.get(BudgetsApi, { strict: false }), 'releaseForRequest');
      await submit(path).expect(201);
      if (kind === 'departure') await h.ctx.app.get(BlockAnnouncementService, { strict: false }).announce();
      const after = (await releaseRows()).rows;
      expect(after.map((row, index) => (BigInt(row.released) - BigInt(before[index].released)).toString())).toEqual([
        held ? '600000' : '0',
        '900000',
      ]);
      expect(await monthHolds(id)).toEqual(
        ['01', '02', '03'].map((month) => ({ month: `${h.next}-${month}-01`, share: '600000', released: '300000' })),
      );
      if (!held) {
        const yearsSent = release.mock.calls.flatMap(([, releaseInput]) =>
          releaseInput.requestId === id ? (releaseInput.amounts ?? []).map(({ year }) => year) : [],
        );
        expect(yearsSent).toContain(h.next);
        expect(yearsSent).not.toContain(h.year);
      }
      expect(preview.commitmentToRelease).toEqual([{ currency: 'VND', amountMinor }]);
    },
  );
});
