import type { ProvisioningHarness } from './provisioning-harness';

/** Names the IT Admin in charge of a department that exists (the fixture helper of `departmentInCharge`, for a department a suite made some other way). */
export async function putInCharge(
  h: ProvisioningHarness,
  departmentId: string,
  itEmployeeId = h.it1.employeeId,
): Promise<void> {
  await h.ctx.sql.query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [departmentId, itEmployeeId]);
}

/** Fixture departments can share an IT Admin beyond the public assignment limit; tests of that limit use the API. */
export async function departmentInCharge(
  h: ProvisioningHarness,
  code: string,
  itEmployeeId = h.it1.employeeId,
): Promise<{ id: string; code: string }> {
  const department = await h.department(code);
  await putInCharge(h, department.id, itEmployeeId);

  return department;
}
