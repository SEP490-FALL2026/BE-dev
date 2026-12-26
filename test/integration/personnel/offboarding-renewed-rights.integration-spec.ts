import { OffboardingHarness, type CaseWire } from '../../support/offboarding-harness';
import { pretendBusinessToday } from '../../support/pretend-today';
import type { Department, Person } from '../../support/request-harness';
import { carry, nextPeriod } from '../../support/subscription-periods';

const h = new OffboardingHarness();

describe('offboarding revocation of renewed rights (integration, PostgreSQL)', () => {
  let department: Department;

  const setDay = (day: string) => {
    pretendBusinessToday(h.ctx.app, day);
    jest.spyOn(h, 'today').mockReturnValue(day);
  };

  beforeAll(async () => {
    await h.start();
    department = await h.departmentWithUnit('P-ORR');
    await h.setItAdminInCharge(department, { employeeId: h.it1.employeeId, account: h.it1 });
  }, 300000);

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => h.stop());

  const lockDeparture = async (person: Person): Promise<string> => {
    const departure = await h.recordedCase(person, { lastWorkingDay: '2026-12-04' });
    setDay('2026-12-05');
    await h
      .lockAccount(departure.id, {
        note: 'Đã khóa tài khoản công ty, phiên và token',
        evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE')],
      })
      .expect(200);
    return departure.id;
  };

  const renewedSeats = async (code: string, source: 'RENEWAL_CARRY' | 'REQUEST' = 'RENEWAL_CARRY') => {
    setDay('2026-12-04');
    const person = await h.worker(department, code);
    const previousId = await h.subscription(10, 'K2', source === 'RENEWAL_CARRY' ? { endDate: '2026-12-31' } : {});
    const previousSeatId = await h.seatOf(person, { subscriptionId: previousId }, code);
    const startDate = '2027-01-01';
    if (source === 'RENEWAL_CARRY') {
      const nextId = await nextPeriod(h, previousId, 'ACTIVE', startDate);
      await carry(h, previousId, nextId, startDate);
    } else {
      await h.ctx.sql.query('UPDATE license_assignments SET valid_until = $2::date WHERE id = $1', [
        previousSeatId,
        startDate,
      ]);
      await h.ctx.sql.query(
        `INSERT INTO license_assignments (id, organization_id, kind, source, plan_id, subscription_id, employee_id,
            account_identifier, normalized_account_identifier, valid_from, valid_from_basis, predecessor_id, created_by_app_user_id)
         SELECT gen_random_uuid(), organization_id, kind, 'REQUEST', plan_id, subscription_id, employee_id,
                account_identifier, normalized_account_identifier, valid_until, 'ACTUAL', id, created_by_app_user_id
           FROM license_assignments WHERE id = $1`,
        [previousSeatId],
      );
    }
    const {
      rows: [carriedSeat],
    } = await h.ctx.sql.query<{ id: string }>(`SELECT id FROM license_assignments WHERE predecessor_id = $1`, [
      previousSeatId,
    ]);
    return { person, previousSeatId, carriedSeatId: carriedSeat.id };
  };

  const detailOf = async (caseId: string) => h.dataOf<CaseWire>(await h.readCase(caseId).expect(200));

  it('VD-G1i revokes a renewed seat on the last working day and cancels the future carry', async () => {
    const { person, previousSeatId, carriedSeatId } = await renewedSeats('E-ORR-LAST-DAY');
    const departure = await h.recordedCase(person, { lastWorkingDay: '2026-12-05' });
    setDay('2026-12-05');
    const opened = h.dataOf<CaseWire>(
      await h
        .revokeRights(departure.id, {
          accountLock: {
            note: 'Đã khóa tài khoản công ty, phiên và token',
            evidenceDocumentIds: [await h.evidenceForLock('ACCOUNT_LOCK_EVIDENCE')],
          },
        })
        .expect(200),
    );
    expect(opened).toMatchObject({
      state: 'HANDING_OVER',
      accessBlocked: false,
      revocation: { dueOn: '2026-12-05' },
    });
    const taskId = await h.liveTaskOf(carriedSeatId);
    expect(taskId).not.toBeNull();
    await h.claim(taskId as string).expect(200);
    await h.revoked(taskId as string, { completion: 'ACCOUNT_REMOVED', evidence: 'Đã thu hồi quyền' }).expect(200);
    expect((await h.assignmentRow(previousSeatId)).valid_until).toBe('2026-12-05');
    const { rows } = await h.ctx.sql.query(
      'SELECT valid_until::text AS until, cancelled_at IS NOT NULL AS cancelled FROM license_assignments WHERE id = $1',
      [carriedSeatId],
    );
    expect(rows).toEqual([{ until: '2027-01-01', cancelled: true }]);
    expect((await detailOf(departure.id)).revocation.rightsWithoutCompletedTask).toBe(0);
  });

  it('VD-G4 opens one revocation on the carried right when IT names no assignments', async () => {
    const { person, previousSeatId, carriedSeatId } = await renewedSeats('E-ORR-LAN');
    const caseId = await lockDeparture(person);
    const before = await detailOf(caseId);
    expect(before).toMatchObject({ heldRights: 1, revocation: { rightsWithoutCompletedTask: 1 } });
    expect(before.checklist?.revokeAccess.withoutTask).toBe(1);

    const opened = await h.revokeRights(caseId, {});
    expect(opened.status === 200 ? 'OK' : h.codeOf(opened)).toBe('OK');
    expect(h.dataOf<CaseWire>(opened).revocations).toEqual({ created: 1, reasonAdded: 0 });
    expect(await h.liveTaskOf(previousSeatId)).toBeNull();
    expect(await h.liveTaskOf(carriedSeatId)).not.toBeNull();
    const after = await detailOf(caseId);
    expect(after.revocation.rightsWithoutCompletedTask).toBe(1);
    expect(after.checklist?.revokeAccess.withoutTask).toBe(0);
  });

  it.each(['previous', 'carried', 'both'] as const)(
    'VD-G4b opens one carried right when IT names %s',
    async (target) => {
      const { person, previousSeatId, carriedSeatId } = await renewedSeats(`E-ORR-${target.toUpperCase()}`);
      const caseId = await lockDeparture(person);
      const assignmentIds = {
        previous: [previousSeatId],
        carried: [carriedSeatId],
        both: [previousSeatId, carriedSeatId],
      }[target];

      const response = h.dataOf<CaseWire>(await h.revokeRights(caseId, { assignmentIds }).expect(200));
      expect(response.revocations).toEqual({ created: 1, reasonAdded: 0 });
      expect(await h.liveTaskOf(previousSeatId)).toBeNull();
      expect(await h.liveTaskOf(carriedSeatId)).not.toBeNull();
    },
  );

  it('VD-G4c opens Jira only when the K1 right will end at the end of its paid term', async () => {
    setDay('2026-12-04');
    const code = 'E-ORR-K1';
    const person = await h.worker(department, code);
    const k1 = await h.seatOf(person, { subscriptionId: await h.subscription(10, 'K1') }, code);
    const jira = await h.seatOf(person, { subscriptionId: await h.subscription(10, 'K2') }, code);
    await h.ctx.sql.query('UPDATE license_assignments SET valid_until = $2::date WHERE id = $1', [k1, '2026-12-21']);
    const caseId = await lockDeparture(person);

    const response = h.dataOf<CaseWire>(await h.revokeRights(caseId, {}).expect(200));
    expect(response.revocations).toEqual({ created: 1, reasonAdded: 0 });
    expect(await h.liveTaskOf(k1)).toBeNull();
    expect(await h.liveTaskOf(jira)).not.toBeNull();
  });

  it('VD-G4e does not follow an ordinary request continuation when IT names the previous right', async () => {
    const { person, previousSeatId, carriedSeatId } = await renewedSeats('E-ORR-REQUEST', 'REQUEST');
    const caseId = await lockDeparture(person);

    const refused = await h.revokeRights(caseId, { assignmentIds: [previousSeatId] }).expect(422);
    expect(h.codeOf(refused)).toBe('OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE');
    expect(await h.liveTaskOf(carriedSeatId)).toBeNull();
  });
});
