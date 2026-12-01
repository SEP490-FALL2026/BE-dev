import request from 'supertest';
import type { SeatHarness } from './seat-baseline-harness';

/**
 * The Super Admin appoints `substituteEmployeeId` to stand in for the IT Admin in charge of the department (`QĐ-118e`), `work` is done, and the
 * appointment is ended even when it fails. Only the Super Admin appoints and ends, through the routes.
 */
export async function withSubstitute<T>(
  h: SeatHarness,
  departmentId: string,
  substituteEmployeeId: string,
  reason: string,
  work: () => Promise<T>,
): Promise<T> {
  const asAdmin = { Authorization: `Bearer ${h.admin}` };
  const appointed = (
    await request(h.server())
      .post(`/api/v1/departments/${departmentId}/it-substitutes`)
      .set(asAdmin)
      .send({ substituteEmployeeId, reason })
      .expect(201)
  ).body as { data: { substitute: { id: string } } };
  try {
    return await work();
  } finally {
    await request(h.server())
      .post(`/api/v1/department-it-substitutes/${appointed.data.substitute.id}/end`)
      .set(asAdmin)
      .expect(201);
  }
}
