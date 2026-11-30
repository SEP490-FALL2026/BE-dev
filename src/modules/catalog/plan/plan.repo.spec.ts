import type { Prisma } from '../../../generated/prisma/client';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import { readSimilarPlanIds } from './plan-cross-check.repo';
import { PlanRepo } from './plan.repo';

describe('PlanRepo.findWorkspaceDuties', () => {
  it('executes one constant $queryRaw statement and returns PRIMARY_OWNER before ADMIN members', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          workspace_id: 'ws-1',
          workspace_name: 'Figma',
          vendor_id: 'ven-1',
          primary_owner_employee_id: 'emp-1',
          responsible_it_admin_employee_id: 'emp-it',
          emergency_account_declared: true,
          members: [
            { employeeId: 'emp-1', role: 'OWNER' },
            { employeeId: 'emp-2', role: 'ADMIN' },
          ],
          plan_id: 'plan-1',
          plan_name: 'FigJam',
          application_name: 'Figma',
        },
      ]);
    const repo = new PlanRepo({ $queryRaw: queryRaw } as unknown as PrismaService);

    expect(await repo.findWorkspaceDuties([])).toEqual([]);
    expect(queryRaw).not.toHaveBeenCalled();

    expect(await repo.findWorkspaceDuties(['emp-none'])).toEqual([]);
    expect(queryRaw).toHaveBeenCalledTimes(1);

    const duties = await repo.findWorkspaceDuties(['emp-1', 'emp-2']);
    expect(queryRaw).toHaveBeenCalledTimes(2);
    expect(duties.map((d) => [d.employeeId, d.role, d.planId, d.emergencyAccountDeclared])).toEqual([
      ['emp-1', 'PRIMARY_OWNER', 'plan-1', true],
      ['emp-2', 'ADMIN', 'plan-1', true],
    ]);
  });
});

const requested = '019a0000-0000-7000-8000-000000000001';
type Row = { planId: string; planIds: string[]; groupName: string | null };
function setup(rows: Row[]) {
  const query = jest.fn<Promise<Row[]>, [Prisma.Sql]>().mockResolvedValue(rows);
  return { db: { $queryRaw: query } as unknown as DbTx, query };
}

describe('readSimilarPlanIds', () => {
  it('does not issue SQL for an empty plan set', async () => {
    const { db, query } = setup([]);
    await expect(readSimilarPlanIds(db, [], { includeSameApplication: true })).resolves.toEqual(new Map());
    expect(query).not.toHaveBeenCalled();
  });
  it.each([499, 500])('marks the boundary at %i candidates without defaulting missing metadata', async (count) => {
    const ids = Array.from({ length: count }, (_, n) => `candidate-${n}`);
    const { db, query } = setup([{ planId: requested, planIds: ids, groupName: 'Editors' }]);
    expect((await readSimilarPlanIds(db, [requested], { includeSameApplication: true })).get(requested)).toEqual({
      planIds: ids,
      truncated: count === 500,
      groupName: 'Editors',
    });
    expect(query).toHaveBeenCalledTimes(1);
  });
  it('binds plan IDs and emits the bounded non-OTHER and non-self query in one call', async () => {
    const { db, query } = setup([]);
    await readSimilarPlanIds(db, [requested], { includeSameApplication: true });
    const sql = query.mock.calls[0][0];
    expect(sql.values).toContainEqual([requested]);
    expect(sql.values).toContain(true);
    expect(sql.sql).not.toContain(requested);
    expect(sql.sql).toContain("own_group.system_key IS DISTINCT FROM 'OTHER'");
    expect(sql.sql).toContain('other.id <> own.id');
    expect(sql.sql).toContain('ORDER BY other.id LIMIT 500');
    expect(query).toHaveBeenCalledTimes(1);
  });
  it('keeps a known plan with an unclassified group and no candidates', async () => {
    const { db } = setup([{ planId: requested, planIds: [], groupName: null }]);
    expect((await readSimilarPlanIds(db, [requested], { includeSameApplication: true })).get(requested)).toEqual({
      planIds: [],
      truncated: false,
      groupName: null,
    });
  });
});
