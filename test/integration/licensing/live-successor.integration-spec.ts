import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { AssignmentChainRepo } from '../../../src/modules/licensing/assignment/assignment-chain.repo';
import { declareApplication, declarePlan, declareSubscription } from '../../support/builders/catalog.builder';
import { Department, Person, RequestHarness } from '../../support/request-harness';

const h = new RequestHarness();
const NO_COMM = { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false };

/**
 * AC-16 (SPEC 2.2 §3.3, §11): real PostgreSQL verification of AssignmentChainRepo.liveSuccessorOf
 * forward traversal along predecessor_id (including ahead-of-period RENEWAL_CARRY with future valid_from).
 */
describe('AssignmentChainRepo.liveSuccessorOf (AC-16, integration, PostgreSQL)', () => {
  let dept: Department;
  let planId: string;
  let subId: string;
  let runner: TransactionRunner;
  let repo: AssignmentChainRepo;
  let seq = 0;

  beforeAll(async () => {
    await h.start();
    runner = h.ctx.app.get(TransactionRunner);
    repo = h.ctx.app.get(AssignmentChainRepo);
    dept = await h.departmentWithUnit('P-LSUC');
    const head = await h.staff(dept, 'LSUC-H1');
    await h.makeHead(dept, head);

    const appId = await declareApplication(h.ctx, h.it1.accessToken, {
      name: h.unique('LiveSuccApp'),
      kind: 'SAAS',
      vendorName: h.unique('LiveSuccVendor'),
      dataSensitivity: 'LOW',
      communication: NO_COMM,
    });
    planId = await declarePlan(h.ctx, h.it1.accessToken, {
      applicationId: appId,
      name: h.unique('LiveSuccPlan'),
      provisioningType: 'K2',
      pricingModel: 'PER_SEAT',
      controlLevel: 'FULL',
    });
    subId = await declareSubscription(h.ctx, h.it1.accessToken, {
      planId,
      kind: 'TERM',
      billingCycle: 'MONTHLY',
      unitPrice: { amount: '500000', currency: 'VND' },
      startDate: '2026-01-05',
      purchasedQuantity: 50,
    });
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const insertSeat = async (input: {
    employeeId: string;
    validFrom: string;
    validUntil?: string | null;
    predecessorId?: string | null;
    failedAt?: Date | null;
    cancelledAt?: Date | null;
  }): Promise<string> => {
    seq += 1;
    const { rows } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO license_assignments
         (id, organization_id, kind, plan_id, subscription_id, employee_id, account_identifier,
          valid_from, valid_until, predecessor_id, failed_at, cancelled_at, updated_at)
       VALUES
         (gen_random_uuid(), $1, 'PERSONAL', $2, $3, $4, $5,
          $6::date, $7::date, $8::uuid, $9, $10, NOW())
       RETURNING id`,
      [
        h.seed.organizationId,
        planId,
        subId,
        input.employeeId,
        `lsuc-${seq}@acme.vn`,
        input.validFrom,
        input.validUntil ?? null,
        input.predecessorId ?? null,
        input.failedAt ?? null,
        input.cancelledAt ?? null,
      ],
    );
    return rows[0].id;
  };

  const liveOf = (assignmentId: string, employeeId: string) =>
    runner.run((tx) => repo.liveSuccessorOf(tx, assignmentId, employeeId));

  it('returns X when X is still open (valid_until IS NULL)', async () => {
    const emp = await h.staff(dept, 'LSUC-1');
    const x = await insertSeat({ employeeId: emp.employeeId, validFrom: '2026-01-10' });

    expect(await liveOf(x, emp.employeeId)).toBe(x);
  });

  it('returns future-dated RENEWAL_CARRY successor when valid_from is in the future', async () => {
    const emp = await h.staff(dept, 'LSUC-2');
    const futureDay = '2099-01-01';
    const x = await insertSeat({ employeeId: emp.employeeId, validFrom: '2026-01-10', validUntil: futureDay });
    const nextPeriod = await insertSeat({
      employeeId: emp.employeeId,
      validFrom: futureDay,
      validUntil: null,
      predecessorId: x,
    });

    expect(await liveOf(x, emp.employeeId)).toBe(nextPeriod);
  });

  it('returns RENEWAL_CARRY successor when the new period has already started', async () => {
    const emp = await h.staff(dept, 'LSUC-3');
    const x = await insertSeat({ employeeId: emp.employeeId, validFrom: '2026-01-10', validUntil: '2026-02-10' });
    const started = await insertSeat({
      employeeId: emp.employeeId,
      validFrom: '2026-02-10',
      validUntil: null,
      predecessorId: x,
    });

    expect(await liveOf(x, emp.employeeId)).toBe(started);
  });

  it('follows multi-hop renewal continuation chain to the deepest live record', async () => {
    const emp = await h.staff(dept, 'LSUC-4');
    const x = await insertSeat({ employeeId: emp.employeeId, validFrom: '2026-01-10', validUntil: '2026-02-10' });
    const mid = await insertSeat({
      employeeId: emp.employeeId,
      validFrom: '2026-02-10',
      validUntil: '2026-03-10',
      predecessorId: x,
    });
    const tip = await insertSeat({
      employeeId: emp.employeeId,
      validFrom: '2026-03-10',
      validUntil: null,
      predecessorId: mid,
    });

    expect(await liveOf(x, emp.employeeId)).toBe(tip);
  });

  it('returns null when X was handed over (HANDOVER) to another employee', async () => {
    const empA: Person = await h.staff(dept, 'LSUC-5A');
    const empB: Person = await h.staff(dept, 'LSUC-5B');
    const x = await insertSeat({ employeeId: empA.employeeId, validFrom: '2026-01-10', validUntil: '2026-02-10' });
    await insertSeat({
      employeeId: empB.employeeId,
      validFrom: '2026-02-10',
      validUntil: null,
      predecessorId: x,
    });

    expect(await liveOf(x, empA.employeeId)).toBeNull();
  });

  it('returns null when X has ended with no successor', async () => {
    const emp = await h.staff(dept, 'LSUC-6');
    const x = await insertSeat({ employeeId: emp.employeeId, validFrom: '2026-01-10', validUntil: '2026-02-10' });

    expect(await liveOf(x, emp.employeeId)).toBeNull();
  });

  it('ignores failed and cancelled successor records', async () => {
    const emp1 = await h.staff(dept, 'LSUC-7A');
    const xOpen = await insertSeat({ employeeId: emp1.employeeId, validFrom: '2026-01-10' });
    await insertSeat({
      employeeId: emp1.employeeId,
      validFrom: '2026-02-10',
      predecessorId: xOpen,
      failedAt: new Date(),
    });
    await insertSeat({
      employeeId: emp1.employeeId,
      validFrom: '2026-02-10',
      predecessorId: xOpen,
      cancelledAt: new Date(),
    });
    expect(await liveOf(xOpen, emp1.employeeId)).toBe(xOpen);

    const emp2 = await h.staff(dept, 'LSUC-7B');
    const xEnded = await insertSeat({ employeeId: emp2.employeeId, validFrom: '2026-01-10', validUntil: '2026-02-10' });
    await insertSeat({
      employeeId: emp2.employeeId,
      validFrom: '2026-02-10',
      predecessorId: xEnded,
      failedAt: new Date(),
    });
    await insertSeat({
      employeeId: emp2.employeeId,
      validFrom: '2026-02-10',
      predecessorId: xEnded,
      cancelledAt: new Date(),
    });
    expect(await liveOf(xEnded, emp2.employeeId)).toBeNull();
  });
});
