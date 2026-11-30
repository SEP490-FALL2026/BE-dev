import type { ProvisioningHarness } from './provisioning-harness';

/** Fixture departments can share an IT Admin beyond the public assignment limit; tests of that limit use the API. */
export async function departmentInCharge(
  h: ProvisioningHarness,
  code: string,
  itEmployeeId = h.it1.employeeId,
): Promise<{ id: string; code: string }> {
  const department = await h.department(code);
  await h.ctx.sql.query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [
    department.id,
    itEmployeeId,
  ]);

  return department;
}
