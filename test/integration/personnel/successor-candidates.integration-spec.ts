import request from 'supertest';
import { TransactionRunner } from '../../../src/infrastructure/database/transaction-runner';
import { OrganizationHistoryApi } from '../../../src/modules/organization/public/organization-history.api';
import { OrganizationApi } from '../../../src/modules/organization/public/organization.api';
import { OffboardingHarness } from '../../support/offboarding-harness';

const h = new OffboardingHarness();

describe('department successor candidates match the departure write', () => {
  beforeAll(async () => h.start(), 300000);
  afterAll(async () => h.stop());

  const candidates = (departmentId: string, leavingEmployeeId: string, on: string) =>
    request(h.server())
      .get(`/api/v1/departments/${departmentId}/successor-candidates`)
      .query({ leavingEmployeeId, on })
      .set(h.as(h.sa));

  // B-14, B-15, B-17
  it('lists only the eligible manager and applies the same rules when recording the departure', async () => {
    const unit = await h.departmentWithHead('P-D2B-SUCC');
    const eligible = await h.worker(unit.department, 'D2B-SUCC-B', ['MANAGER']);
    const employee = unit.member;
    const moving = await h.worker(unit.department, 'D2B-SUCC-D', ['MANAGER']);
    const other = await h.departmentWithUnit('P-D2B-SUCC-DEST');
    await h.recorded({
      employeeId: moving.employeeId,
      toDepartmentId: other.id,
      effectiveOn: h.day(12),
      groundsNote: h.groundsNote,
    });
    const history = h.ctx.app.get(OrganizationHistoryApi);
    await h.ctx.app.get(TransactionRunner).run(async (tx) => {
      await history.lockDepartments(tx, { updateIds: [], shareIds: [h.seed.departmentId, unit.department.id] });
      await h.ctx.app.get(OrganizationApi).lockEmployeeForUpdate(tx, h.sa.employeeId);
      await history.scheduleStructureChange(tx, {
        organizationId: h.seed.organizationId,
        employeeId: h.sa.employeeId,
        departmentId: unit.department.id,
        effectiveOn: h.day(1),
      });
    });
    const day = h.day(10);

    const response = await candidates(unit.department.id, unit.head.employeeId, day).expect(200);
    expect(h.dataOf(response)).toEqual({
      required: true,
      candidates: [{ employeeId: eligible.employeeId, employeeCode: 'D2B-SUCC-B', fullName: 'Person D2B-SUCC-B' }],
    });
    expect(h.dataOf(await candidates(unit.department.id, employee.employeeId, day).expect(200))).toEqual({
      required: false,
      candidates: [],
    });

    for (const [employeeId, reason] of [
      [employee.employeeId, 'MANAGER_ROLE_REQUIRED'],
      [moving.employeeId, 'HAS_PENDING_TRANSFER'],
      [h.sa.employeeId, 'SUPER_ADMIN_CANNOT_HEAD'],
    ]) {
      const refused = await h
        .recordCase(
          h.body(unit.head, {
            lastWorkingDay: day,
            successor: { kind: 'EMPLOYEE', employeeId },
          }),
        )
        .expect(422);
      expect(h.codeOf(refused)).toBe('OFFBOARDING_CASE.SUCCESSOR_NOT_A_MEMBER_ON_DATE');
      expect(h.detailsOf(refused)).toMatchObject({ reason });
    }
    const recorded = await h.recordedCase(unit.head, {
      lastWorkingDay: day,
      successor: { kind: 'EMPLOYEE', employeeId: eligible.employeeId },
    });
    expect(recorded.headSuccessor).toMatchObject({ kind: 'EMPLOYEE', employee: { id: eligible.employeeId } });
  });

  // B-16
  it('requires a successor even when the departing head is the only manager', async () => {
    const unit = await h.departmentWithHead('P-D2B-SUCC-EMPTY');
    const response = await candidates(unit.department.id, unit.head.employeeId, h.day(10)).expect(200);
    expect(h.dataOf(response)).toEqual({ required: true, candidates: [] });
  });
});
