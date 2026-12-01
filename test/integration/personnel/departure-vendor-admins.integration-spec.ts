import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { BlockAnnouncementService } from '../../../src/modules/personnel/departure-deadline/block-announcement.service';
import { DepartureImpactService } from '../../../src/modules/personnel/departure-deadline/departure-impact.service';
import { OffboardingHarness } from '../../support/offboarding-harness';
import type { Person } from '../../support/request-harness';
import type { Unit } from '../../support/spend-harness';

const h = new OffboardingHarness();

/**
 * X-IT.6 (`QĐ-110k`, SPEC P23, T-IT), real PostgreSQL: the plans a person administers at the vendor are listed in the impact of their departure
 * (`<application> / <plan> (OWNER|ADMIN)`), and when the person is the last who still works as an IT Admin among the admins of a plan, the block of
 * their access tells every IT Admin once for the plan. The file is never held back; a plan that another IT Admin who works also administers tells nobody.
 */
describe('the vendor admin roles of a person who leaves (X-IT.6, integration, real PostgreSQL)', () => {
  let counter = 0;
  let department: Unit['department'];
  let outsider: Person;

  beforeAll(async () => {
    await h.start();
    await h.withApprover();
    department = (await h.departmentWithHead('P-VA-T')).department;
    // A plain employee: not an IT Admin, so a plan he administers at the vendor has nobody the company can count on.
    outsider = await h.worker(department, 'VA-OUTSIDER');
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  /**
   * A K2 plan whose workspace (the one of its vendor, W3) has `owner` as its owner and `admin` as its admin, and the name of the plan with
   * its application. The workspace is answered for by the IT Admin who declared the subscription (`h.it1`).
   */
  const planAdministeredBy = async (
    owner: Person,
    admin: Person,
  ): Promise<{ planId: string; workspaceId: string; label: string }> => {
    const subscriptionId = await h.subscription(10);
    const planId = await h.planOf(subscriptionId);
    const workspaceId = (
      await h.ctx.sql.query<{ id: string }>(
        `SELECT w.id FROM workspaces w JOIN applications a ON a.vendor_id = w.vendor_id JOIN plans p ON p.application_id = a.id WHERE p.id = $1`,
        [planId],
      )
    ).rows[0].id;
    await h.ctx.sql.query(`DELETE FROM workspace_admins WHERE workspace_id = $1`, [workspaceId]);
    await h.ctx.sql.query(`UPDATE workspaces SET primary_owner_employee_id = $2 WHERE id = $1`, [
      workspaceId,
      owner.employeeId,
    ]);
    await h.ctx.sql.query(
      `INSERT INTO workspace_admins (workspace_id, employee_id, role)
       VALUES ($1, $2, 'OWNER'::"WorkspaceRole"), ($1, $3, 'ADMIN'::"WorkspaceRole")`,
      [workspaceId, owner.employeeId, admin.employeeId],
    );
    const { rows } = await h.ctx.sql.query<{ label: string }>(
      `SELECT a.name || ' / ' || p.name AS label FROM plans p JOIN applications a ON a.id = p.application_id WHERE p.id = $1`,
      [planId],
    );

    return { planId, workspaceId, label: rows[0].label };
  };
  const itAdmin = async (): Promise<Person> => {
    counter += 1;

    return h.worker(department, `VA-IT${counter}`, ['IT_ADMIN']);
  };
  const impact = (person: Person) =>
    h.ctx.app.get(TransactionRunner, { strict: false }).run((tx) =>
      h.ctx.app.get(DepartureImpactService, { strict: false }).impactOf(tx, {
        employeeId: person.employeeId,
        today: h.today(),
        lastWorkingDay: h.day(10),
        headSuccessorRequired: false,
      }),
    );
  /** The notices `WORKSPACE_ADMIN_NOT_WORKING` of a workspace about one administrator (QĐ-110k, QĐ-117e, QĐ-118f). */
  const warnings = async (workspaceId: string, administrator: Person) =>
    (
      await h.ctx.sql.query<{ recipient: string; params: Record<string, unknown> }>(
        `SELECT recipient_employee_id AS recipient, params FROM in_app_notifications
          WHERE code = 'WORKSPACE_ADMIN_NOT_WORKING' AND subject_id = $1 AND params ->> 'employeeId' = $2
          ORDER BY recipient_employee_id`,
        [workspaceId, administrator.employeeId],
      )
    ).rows;
  const announce = () =>
    h.ctx.app.get(BlockAnnouncementService, { strict: false }).announce(new Date(Date.now() + 60_000));

  it('lists each plan the person administers at the vendor with their role, and nothing for a person who administers none', async () => {
    const leaver = await itAdmin();
    const owned = await planAdministeredBy(leaver, outsider);
    const administered = await planAdministeredBy(outsider, leaver);

    const found = await impact(leaver);

    expect([...found.vendorAdminRoles].sort()).toEqual(
      [`${owned.label} (OWNER)`, `${administered.label} (ADMIN)`].sort(),
    );
    expect((await impact(await itAdmin())).vendorAdminRoles).toEqual([]);
  });

  it('tells the IT Admin who answers for the workspace once when the person who leaves is the last who works as one among its admins (QĐ-110k, QĐ-118f)', async () => {
    const leaver = await itAdmin();
    const bare = await planAdministeredBy(leaver, outsider);
    const recorded = await h.recordedCase(leaver, { accessBlockMode: 'BLOCK_NOW', lastWorkingDay: undefined });

    await announce();
    await announce();

    const told = await warnings(bare.workspaceId, leaver);
    expect(told.map((notice) => notice.recipient)).toEqual([h.it1.employeeId]);
    expect(told[0].params).toMatchObject({
      workspaceId: bare.workspaceId,
      employeeId: leaver.employeeId,
      workingAdminCount: 0,
    });
    // The file is not held back by it (QĐ-110e): it is read as it was.
    await h.readCase(recorded.id).expect(200);
  });

  it('tells the same IT Admin, with the count of the admins who still work, when another IT Admin who works also administers the workspace', async () => {
    const leaver = await itAdmin();
    const colleague = await itAdmin();
    const shared = await planAdministeredBy(leaver, colleague);
    await h.recordedCase(leaver, { accessBlockMode: 'BLOCK_NOW', lastWorkingDay: undefined });

    await announce();

    const told = await warnings(shared.workspaceId, leaver);
    expect(told.map((notice) => notice.recipient)).toEqual([h.it1.employeeId]);
    expect(told[0].params).toMatchObject({ workingAdminCount: 1 });
  });
});
