import request from 'supertest';
import { pretendBusinessToday } from '../../support/pretend-today';
import { SeatHarness } from '../../support/seat-baseline-harness';
import { legacyServiceAccount } from '../../support/legacy-service-account';

describe('cost attribution to Units only (integration, BBI-D04 → BBI-D08, BBI-D10)', () => {
  describe('over HTTP', () => {
    const h = new SeatHarness();
    // The business day the module's own capabilities read is the context service's, which the facade delegates to: one stub for both.
    const today = (day: string) => pretendBusinessToday(h.ctx.app, day);

    beforeAll(async () => {
      await h.start();
    }, 180000);

    afterEach(() => {
      jest.restoreAllMocks();
    });

    afterAll(async () => {
      await h.stop();
    });

    const created = (response: request.Response): request.Response => {
      if (response.status !== 201) throw new Error(`${response.status} ${JSON.stringify(response.body)}`);

      return response;
    };
    // A department the Super Admin creates and a Cost Center Finance creates for it (`QĐ-87d(1)`).
    const department = async (code: string) => {
      const made = h.dataOf<{ id: string; code: string }>(
        await request(h.server())
          .post('/api/v1/departments')
          .set({ Authorization: `Bearer ${h.admin}` })
          .send({ code, name: `Department ${code}` })
          .then(created),
      );
      await h.ctx.sql.query(`UPDATE departments SET effective_from = DATE '2020-01-01' WHERE id = $1`, [made.id]);
      await h.costCenterFor(made.id);

      return made;
    };
    const enter = async (departmentCode: string, code: string): Promise<string> =>
      h.dataOf<{ id: string }>(
        await request(h.server())
          .post('/api/v1/employees')
          .set({ Authorization: `Bearer ${h.admin}` })
          .send({
            employeeCode: code,
            fullName: `Person ${code}`,
            workEmail: `${code.toLowerCase()}@acme.vn`,
            employmentType: 'STAFF',
            hireDate: '2024-06-01',
            departmentCode,
            jobTitle: 'Administrator',
          })
          .then(created),
      ).id;
    const deactivate = (id: string) =>
      request(h.server())
        .post(`/api/v1/departments/${id}/deactivate`)
        .set({ Authorization: `Bearer ${h.admin}` });

    it('refuses to retire a department while it owns an open service account, naming it, and retires it once the account has ended', async () => {
      today('2026-12-01');
      const ops = await department('P-UO3');
      const subscriptionId = await h.subscription(10, 'K2');
      const owner = await enter(ops.code, 'UO-OWN3');
      // A service account of the earlier releases, written by SQL (nothing writes one any more).
      const serviceId = await legacyServiceAccount(h.ctx.sql, {
        subscriptionId,
        employeeId: owner,
        identifier: 'uo3-bot',
        departmentId: ops.id,
      });
      const service = { id: serviceId };
      // This historical placement has ended before the fixed business day; only the service account keeps the department in use.
      await h.ctx.sql.query(
        `UPDATE employee_placements SET valid_from = DATE '2026-01-05', valid_to = DATE '2026-01-06' WHERE employee_id = $1`,
        [owner],
      );

      const refused = await deactivate(ops.id).expect(409);

      expect(h.codeOf(refused)).toBe('DEPARTMENT.IN_USE');
      expect(h.detailsOf(refused)).toMatchObject({
        totalMembers: 0,
        totalServiceAccounts: 1,
        serviceAccounts: [{ assignmentId: service.id, accountIdentifier: 'uo3-bot' }],
      });
      await h.ctx.sql.query(`UPDATE license_assignments SET valid_until = '2026-12-10' WHERE id = $1`, [service.id]);
      today('2026-12-20');
      await deactivate(ops.id).expect(200);
    });
  });
});
