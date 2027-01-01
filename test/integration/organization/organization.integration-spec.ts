import { Client } from 'pg';
import { PrismaService } from '../../../src/infrastructure/database/prisma.service';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { CostCenterCatalogueService } from '../../../src/modules/organization/cost-center/cost-center-catalogue.service';
import { CostCenterRepo } from '../../../src/modules/organization/cost-center/cost-center.repo';
import { DepartmentRecordService } from '../../../src/modules/organization/department/department-record.service';
import { DepartmentHeadRepo } from '../../../src/modules/organization/department/department-head.repo';
import { DepartmentItCoverageRepo } from '../../../src/modules/organization/department/department-it-coverage.repo';
import { DepartmentRepo } from '../../../src/modules/organization/department/department.repo';
import { EmployeeRecordService } from '../../../src/modules/organization/employee/employee-record.service';
import { EmployeeDepartureRepo } from '../../../src/modules/organization/employee/employee-departure.repo';
import { EmployeeRepo } from '../../../src/modules/organization/employee/employee.repo';
import { EmployeeWorkDepartmentRepo } from '../../../src/modules/organization/employee/work-department/employee-work-department.repo';
import { EmployeeWorkDepartmentService } from '../../../src/modules/organization/employee/work-department/employee-work-department.service';
import { ImportLookupRepo } from '../../../src/modules/organization/employee/import-lookup.repo';
import { OrganizationContextService } from '../../../src/modules/organization/organization-context.service';
import { OrganizationRepo } from '../../../src/modules/organization/organization.repo';
import {
  EmployeeCodeTakenError,
  EmployeeEmailTakenError,
  EmployeeNotFoundError,
  OrganizationAlreadyExistsError,
} from '../../../src/modules/organization/public/organization.errors';
import { AnnouncementRepo } from '../../../src/modules/organization/change-announcement/announcement.repo';
import { OrganizationChangeService } from '../../../src/modules/organization/change-announcement/organization-change.service';
import { OrganizationApi } from '../../../src/modules/organization/public/organization.api';
import { OrganizationReadApi } from '../../../src/modules/organization/public/organization-read.api';
import { UnplacedWorkDesignationRepo } from '../../../src/modules/organization/unplaced-work-designation/unplaced-work-designation.repo';
import { OrganizationChangeListeners } from '../../../src/modules/organization/public/organization.extension-points';
import {
  DisposableDatabase,
  dropDisposableDatabase,
  migrateDisposableDatabase,
  provisionDisposableDatabase,
} from '../../support/disposable-database';
import { findPlacementCoverageViolations } from '../../support/placement-coverage';
import { testConfig } from '../../support/test-config';

describe('organization foundation (integration)', () => {
  let database: DisposableDatabase;
  let prisma: PrismaService;
  let runner: TransactionRunner;
  let organization: OrganizationApi;
  let organizationReads: OrganizationReadApi;
  let departments: DepartmentRecordService;
  let sql: Client;
  let organizationId: string;
  let unitCostCenterId: string;
  let departmentId: string;

  beforeAll(async () => {
    database = await provisionDisposableDatabase();
    await migrateDisposableDatabase(database);
    const config = testConfig({ DATABASE_URL: database.url });
    prisma = new PrismaService(config);
    runner = new TransactionRunner(prisma, config);
    departments = new DepartmentRecordService(
      new DepartmentRepo(prisma),
      new DepartmentHeadRepo(prisma),
      new DepartmentItCoverageRepo(prisma),
    );
    const organizationRepo = new OrganizationRepo(prisma);
    const employees = new EmployeeRecordService(
      new EmployeeRepo(prisma),
      new ImportLookupRepo(prisma),
      new EmployeeDepartureRepo(),
      departments,
      new EmployeeWorkDepartmentService(new EmployeeWorkDepartmentRepo(prisma)),
    );
    const costCenters = new CostCenterCatalogueService(new CostCenterRepo(prisma));
    const changes = new OrganizationChangeService(
      new OrganizationChangeListeners(),
      new AnnouncementRepo(prisma),
      runner,
    );
    const unplacedWorkDesignations = new UnplacedWorkDesignationRepo(prisma);
    organization = new OrganizationApi(organizationRepo, departments, employees, unplacedWorkDesignations);
    organizationReads = new OrganizationReadApi(
      organizationRepo,
      departments,
      employees,
      costCenters,
      changes,
      new OrganizationContextService(organizationRepo),
      unplacedWorkDesignations,
    );
    sql = new Client({ connectionString: database.url });
    await sql.connect();

    await runner.run(async (tx) => {
      const org = await organization.createOrganization(tx, {
        name: 'Acme',
        timeZone: 'Asia/Ho_Chi_Minh',
        reportingCurrency: 'VND',
      });
      organizationId = org.id;
      // The department first, then the Cost Center created for it (`QĐ-87d(1)`).
      departmentId = (await organization.createDepartment(tx, { organizationId, code: 'P-ENG', name: 'Engineering' }))
        .id;
      const now = new Date();
      const center = await tx.costCenter.create({
        data: { organizationId, code: 'CC-1', name: 'Eng', departmentId, kind: 'UNIT', createdAt: now, linkedAt: now },
        select: { id: true },
      });
      unitCostCenterId = center.id;
    });
  }, 60000);

  afterAll(async () => {
    await sql?.end();
    await prisma?.$disconnect();
    if (database) await dropDisposableDatabase(database);
  });

  const hire = (code: string, email: string | null, date = '2026-01-05') =>
    runner.run((tx) =>
      organization.createEmployeeWithPlacement(tx, {
        organizationId,
        employeeCode: code,
        fullName: `Person ${code}`,
        workEmail: email,
        employmentType: 'STAFF',
        hireDate: date,
        departmentId,
        jobTitle: 'Developer',
      }),
    );

  it('allows exactly one organization per installation', async () => {
    await expect(
      runner.run((tx) =>
        organization.createOrganization(tx, { name: 'Second', timeZone: 'UTC', reportingCurrency: 'USD' }),
      ),
    ).rejects.toBeInstanceOf(OrganizationAlreadyExistsError);
  });

  it('rejects changing the organization time zone', async () => {
    await expect(sql.query(`UPDATE organizations SET time_zone = 'UTC'`)).rejects.toThrow(/immutable/);
    await expect(sql.query(`UPDATE organizations SET name = 'Renamed'`)).resolves.toBeDefined();
  });

  it('rejects a second Cost Center in use for the same department, at the database (QĐ-87d(1))', async () => {
    await expect(
      sql.query(
        `INSERT INTO cost_centers (id, organization_id, code, name, kind, department_id, linked_at)
         VALUES (gen_random_uuid(), $1, 'CC-TWO', 'Two', 'UNIT', $2, now())`,
        [organizationId, departmentId],
      ),
    ).rejects.toThrow(/unique|duplicate/i);
    expect(unitCostCenterId).toBeDefined();
  });

  it('creates an employee with exactly one open placement from the hire date', async () => {
    const { id } = await hire('E1', 'e1@acme.vn', '2026-02-02');

    const { rows } = await sql.query(
      `SELECT valid_from::text AS valid_from, valid_to FROM employee_placements WHERE employee_id = $1`,
      [id],
    );
    expect(rows).toEqual([{ valid_from: '2026-02-02', valid_to: null }]);
  });

  it('rejects a duplicate employee code and a duplicate normalized email', async () => {
    await hire('E2', 'Dup+tag@acme.vn');
    await expect(hire('E2', 'other@acme.vn')).rejects.toBeInstanceOf(EmployeeCodeTakenError);
    await expect(hire('E3', 'dup@ACME.vn')).rejects.toBeInstanceOf(EmployeeEmailTakenError);
  });

  it('allows several employees without a work email', async () => {
    await hire('E4', null);
    await expect(hire('E5', null)).resolves.toBeDefined();
  });

  it('rejects overlapping and empty placements at the database', async () => {
    const { id } = await hire('E6', 'e6@acme.vn', '2026-03-01');

    await expect(
      sql.query(
        `INSERT INTO employee_placements (id, organization_id, employee_id, department_id, valid_from)
         VALUES (gen_random_uuid(), $1, $2, $3, '2026-06-01')`,
        [organizationId, id, departmentId],
      ),
    ).rejects.toThrow(/no_overlap|conflicting key/);

    await expect(
      sql.query(
        `INSERT INTO employee_placements (id, organization_id, employee_id, department_id, valid_from, valid_to)
         VALUES (gen_random_uuid(), $1, $2, $3, '2020-01-02', '2020-01-02')`,
        [organizationId, id, departmentId],
      ),
    ).rejects.toThrow(/valid_range_check/);
  });

  it('coverage query is clean after normal writes', async () => {
    await expect(findPlacementCoverageViolations(sql)).resolves.toEqual([]);
  });

  it('coverage query detects a gap that the exclusion constraint allows', async () => {
    const { id } = await hire('E7', 'e7@acme.vn', '2026-04-01');
    await sql.query(`UPDATE employee_placements SET valid_to = '2026-05-01' WHERE employee_id = $1`, [id]);
    await sql.query(
      `INSERT INTO employee_placements (id, organization_id, employee_id, department_id, valid_from)
       VALUES (gen_random_uuid(), $1, $2, $3, '2026-05-10')`,
      [organizationId, id, departmentId],
    );

    const violations = await findPlacementCoverageViolations(sql);
    expect(violations).toEqual([{ employee_id: id, problem: 'gap or overlap between consecutive placements' }]);

    // database is dropped at afterAll
  });

  // Task A.2 (INV-20): what the coverage query says of the employees of these cases; the gap above stays in the database.
  const problemsOf = async (employeeId: string) =>
    (await findPlacementCoverageViolations(sql))
      .filter((row) => row.employee_id === employeeId)
      .map((row) => row.problem);

  it('coverage query accepts an employee who has no placement (unplaced, INV-20)', async () => {
    const { rows } = await sql.query<{ id: string }>(
      `INSERT INTO employees (id, organization_id, employee_code, full_name, employment_type, hire_date, status, work_state, updated_at)
       VALUES (gen_random_uuid(), $1, 'E-COV1', 'Person E-COV1', 'STAFF', '2026-01-05', 'ACTIVE', 'WORKING', now())
       RETURNING id`,
      [organizationId],
    );

    await expect(problemsOf(rows[0].id)).resolves.toEqual([]);
  });

  it('coverage query detects an active employee with two open placements', async () => {
    const { id } = await hire('E-COV2', 'e-cov2@acme.vn', '2026-01-05');
    // The exclusion constraint refuses two open placements, so it is dropped inside a transaction that is rolled back.
    await sql.query('BEGIN');
    try {
      await sql.query(`ALTER TABLE employee_placements DROP CONSTRAINT employee_placements_no_overlap`);
      await sql.query(
        `INSERT INTO employee_placements (id, organization_id, employee_id, department_id, valid_from)
         VALUES (gen_random_uuid(), $1, $2, $3, '2026-02-01')`,
        [organizationId, id, departmentId],
      );

      await expect(problemsOf(id)).resolves.toEqual([
        'gap or overlap between consecutive placements',
        'active employee with a placement must have exactly one open placement',
      ]);
    } finally {
      await sql.query('ROLLBACK');
    }

    await expect(problemsOf(id)).resolves.toEqual([]);
  });

  it('coverage query detects a first placement before the hire date or between it and the day recorded, and accepts one not before both', async () => {
    const { id } = await hire('E-COV3', 'e-cov3@acme.vn', '2026-06-10');
    const problem = 'first placement does not start at hire date or at the day the employee was recorded';
    await sql.query(`UPDATE employee_placements SET valid_from = '2026-06-09' WHERE employee_id = $1`, [id]);
    await expect(problemsOf(id)).resolves.toEqual([problem]);
    // After the hire date but before the day the employee was recorded (today): neither of the two days, and before both.
    await sql.query(`UPDATE employee_placements SET valid_from = '2026-08-01' WHERE employee_id = $1`, [id]);
    await expect(problemsOf(id)).resolves.toEqual([problem]);

    // A first placement on the hire date, and one later than both days (a recorded employee placed in the future), are valid.
    await sql.query(`UPDATE employee_placements SET valid_from = '2026-06-10' WHERE employee_id = $1`, [id]);
    await expect(problemsOf(id)).resolves.toEqual([]);
    await sql.query(`UPDATE employee_placements SET valid_from = '2999-01-01' WHERE employee_id = $1`, [id]);
    await expect(problemsOf(id)).resolves.toEqual([]);
  });

  it('stores the title of a person as free text in its display form (T-12, QĐ-87e): no catalogue, and none at all is allowed', async () => {
    const make = (code: string, jobTitle: string | null) =>
      runner.run((tx) =>
        organization.createEmployeeWithPlacement(tx, {
          organizationId,
          employeeCode: code,
          fullName: `Person ${code}`,
          workEmail: null,
          employmentType: 'STAFF',
          hireDate: '2026-01-05',
          departmentId,
          jobTitle,
        }),
      );
    const first = await make('E-T1', '  Senior   Designer\t');
    const second = await make('E-T2', 'SENIOR designer');
    const none = await make('E-T3', null);
    const blank = await make('E-T4', '   ');

    const stored = await sql.query<{ code: string; job_title: string | null }>(
      `SELECT employee_code AS code, job_title FROM employees WHERE id = ANY($1::uuid[]) ORDER BY employee_code`,
      [[first.id, second.id, none.id, blank.id]],
    );
    // What the person has is what was typed, in its display form; a blank title is none.
    expect(stored.rows).toEqual([
      { code: 'E-T1', job_title: 'Senior Designer' },
      { code: 'E-T2', job_title: 'SENIOR designer' },
      { code: 'E-T3', job_title: null },
      { code: 'E-T4', job_title: null },
    ]);
  });

  it('locks an employee through the facade and reports a missing one', async () => {
    const { id } = await hire('E8', 'e8@acme.vn');
    await expect(runner.run((tx) => organizationReads.lockEmployeeForShare(tx, id))).resolves.toBeUndefined();
    await expect(
      runner.run((tx) => organizationReads.lockEmployeeForShare(tx, '4f24d10d-63ad-49b1-a7a1-c988765990ae')),
    ).rejects.toThrow(/not found/i);
  });

  // Wave 2 characterization: what the facade answers, pinned before its job title, employee and cost center work moved
  // to capability services. The facade calls stay the same; only who answers them behind it changes.
  it('reports a missing employee with the public EmployeeNotFoundError, for both lock modes', async () => {
    const missing = '0b4d7a5c-2f1e-4c3b-9a8d-7e6f5a4b3c2d';
    const locks = [
      (tx: Parameters<typeof organizationReads.lockEmployeeForShare>[0]) =>
        organizationReads.lockEmployeeForShare(tx, missing),
      (tx: Parameters<typeof organization.lockEmployeeForUpdate>[0]) => organization.lockEmployeeForUpdate(tx, missing),
    ];
    for (const lock of locks) {
      const failure = await runner.run((tx) => lock(tx)).catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(EmployeeNotFoundError);
      expect(failure).toMatchObject({ employeeId: missing });
    }
  });

  it('reads several employees at once, leaving out ids it does not know', async () => {
    const first = await hire('E-MANY1', null);
    const second = await hire('E-MANY2', null);

    await expect(organizationReads.getEmployees([])).resolves.toEqual([]);
    const found = await organizationReads.getEmployees([second.id, '6e1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b', first.id]);
    expect(found.map((employee) => employee.employeeCode).sort()).toEqual(['E-MANY1', 'E-MANY2']);
    expect(Object.keys(found[0]).sort()).toEqual([
      'contractEndDate',
      'employeeCode',
      'employmentType',
      'fullName',
      'hireDate',
      'id',
      'jobTitle',
      'organizationId',
      'status',
      'workEmail',
      'workState',
    ]);
  });

  it('creates the installation cost center as a UNIT for its department, and lists as without one only the active departments that have none in use', async () => {
    const without = async () => (await organizationReads.getOnboardingFacts()).departmentsWithoutCostCenter;
    const before = await without();

    const bare = await runner.run((tx) =>
      organization.createDepartment(tx, { organizationId, code: 'P-BARE', name: 'No cost center yet' }),
    );
    expect((await without()).map((department) => department.code)).toContain('P-BARE');
    expect(await without()).toHaveLength(before.length + 1);

    const unit = await runner.run((tx) => {
      const now = new Date();
      return tx.costCenter.create({
        data: {
          organizationId,
          code: 'CC-BARE',
          name: 'Unit for the bare department',
          departmentId: bare.id,
          kind: 'UNIT',
          createdAt: now,
          linkedAt: now,
        },
        select: { id: true },
      });
    });
    expect(
      (await sql.query('SELECT kind, status, department_id FROM cost_centers WHERE id = $1', [unit.id])).rows,
    ).toEqual([{ kind: 'UNIT', status: 'ACTIVE', department_id: bare.id }]);
    expect(await without()).toHaveLength(before.length);

    // Retired, it is no Cost Center in use: the department is without one again.
    await sql.query(`UPDATE cost_centers SET status = 'INACTIVE', deactivated_at = now() WHERE id = $1`, [unit.id]);
    expect((await without()).map((department) => department.code)).toContain('P-BARE');

    // Retired too, so the later cases still see the departments they were written for.
    await sql.query(`UPDATE departments SET status = 'INACTIVE', deactivated_at = now() WHERE id = $1`, [bare.id]);
  });

  // Wave 3 characterization: the department and head answers of the facade, pinned before the department capability left
  // the module root. Other modules (identity-access, installation, data-import, onboarding) depend on exactly these.
  describe('department facade kept by the Wave 3 move', () => {
    const insertHeadPeriod = (employeeId: string, from: string, to: string | null) =>
      sql.query(
        `INSERT INTO department_head_periods (id, organization_id, department_id, employee_id, valid_from, valid_to)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5)`,
        [organizationId, departmentId, employeeId, from, to],
      );
    const newDepartment = async (code: string, name: string) => {
      const department = await runner.run((tx) => organization.createDepartment(tx, { organizationId, code, name }));
      await runner.run(async (tx) => {
        const now = new Date();
        await tx.costCenter.create({
          data: {
            organizationId,
            code: `CC-${code}`,
            name: `Unit ${code}`,
            departmentId: department.id,
            kind: 'UNIT',
            createdAt: now,
            linkedAt: now,
          },
        });
      });

      return department;
    };

    it('tells who heads a department, on a date and from today on, including a period that begins later', async () => {
      const past = await hire('E-HD1', null);
      const current = await hire('E-HD2', null);
      const later = await hire('E-HD3', null);
      const never = await hire('E-HD4', null);
      await insertHeadPeriod(past.id, '2026-02-01', '2026-03-01');
      await insertHeadPeriod(current.id, '2026-03-01', '2099-01-01');
      await insertHeadPeriod(later.id, '2099-01-01', null);

      expect(await organizationReads.isDepartmentHead(past.id)).toBe(false);
      expect(await organizationReads.isDepartmentHead(current.id)).toBe(true);
      expect(await organizationReads.isDepartmentHead(later.id)).toBe(true);
      expect(await runner.run((tx) => organizationReads.isDepartmentHead(never.id, tx))).toBe(false);
      expect(await organizationReads.getHeadedDepartment(past.id, '2026-02-15')).toEqual({ departmentId });
      expect(await organizationReads.getHeadedDepartment(past.id, '2026-03-01')).toBeNull();
      expect(await organizationReads.getHeadedDepartment(current.id)).toEqual({ departmentId });
      expect(await organizationReads.getHeadedDepartment(later.id)).toBeNull();
    });

    it('creates the installation department as given, and locks a department by code for an entry', async () => {
      const created = await newDepartment('P-NOHEAD', 'No head');
      const retired = await newDepartment('P-RETIRED', 'Retired');
      await sql.query(`UPDATE departments SET status = 'INACTIVE', deactivated_at = now() WHERE id = $1`, [retired.id]);

      expect(
        (
          await sql.query(
            `SELECT d.code, d.name, d.status, d.function_description, d.it_admin_employee_id, c.code AS cost_center
               FROM departments d JOIN cost_centers c ON c.department_id = d.id WHERE d.id = $1`,
            [created.id],
          )
        ).rows,
      ).toEqual([
        {
          code: 'P-NOHEAD',
          name: 'No head',
          status: 'ACTIVE',
          function_description: null,
          it_admin_employee_id: null,
          cost_center: 'CC-P-NOHEAD',
        },
      ]);
      const lock = (code: string) => runner.run((tx) => departments.lockForEntry(tx, organizationId, code));
      await expect(lock('P-NOHEAD')).resolves.toEqual({
        id: created.id,
        code: 'P-NOHEAD',
        name: 'No head',
        active: true,
      });
      await expect(lock('P-RETIRED')).resolves.toEqual({
        id: retired.id,
        code: 'P-RETIRED',
        name: 'Retired',
        active: false,
      });
      await expect(lock('P-NONE')).resolves.toBeNull();
    });

    it('reports the active departments nobody heads today, for the import and the onboarding checklist', async () => {
      const withoutHead = (await sql.query<{ id: string }>(`SELECT id FROM departments WHERE code = 'P-NOHEAD'`))
        .rows[0].id;
      const retired = (await sql.query<{ id: string }>(`SELECT id FROM departments WHERE code = 'P-RETIRED'`)).rows[0]
        .id;

      await expect(
        organizationReads.departmentsWithoutHead([
          departmentId,
          withoutHead,
          retired,
          '5a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
        ]),
      ).resolves.toEqual([{ id: withoutHead, code: 'P-NOHEAD', name: 'No head' }]);

      const facts = await organizationReads.getOnboardingFacts();
      const count = async (query: string) => (await sql.query<{ n: number }>(query)).rows[0].n;
      expect(facts.activeDepartments).toBe(
        await count(`SELECT count(*)::int AS n FROM departments WHERE status = 'ACTIVE'`),
      );
      expect(facts.activeEmployees).toBe(
        await count(`SELECT count(*)::int AS n FROM employees WHERE status = 'ACTIVE'`),
      );
      expect(facts.departmentsWithoutHead).toEqual([{ code: 'P-NOHEAD', name: 'No head' }]);
      expect(facts.departmentsByItAdmin).toEqual([
        { code: 'P-ENG', name: 'Engineering', itAdminEmployeeId: null, itAdminStatus: null },
        { code: 'P-NOHEAD', name: 'No head', itAdminEmployeeId: null, itAdminStatus: null },
      ]);
    });
  });
});
