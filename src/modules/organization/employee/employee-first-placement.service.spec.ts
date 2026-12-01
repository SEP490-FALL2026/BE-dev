import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EmployeeFirstPlacementService } from './employee-first-placement.service';
import { EmployeeForbiddenError, EmployeeSelfChangeForbiddenError } from './employee.errors';

/**
 * `QĐ-87c`: the Super Admin places others for the first time, never their own record (a dataset leaves the Super Admin in no department, and the
 * route used to let them place themselves). The refusal comes before any read or write, so the collaborators here must never be touched.
 */
describe('EmployeeFirstPlacementService.place: whose record', () => {
  const untouched = new Proxy({}, { get: () => () => Promise.reject(new Error('must not be called')) });
  const service = new EmployeeFirstPlacementService(
    untouched as never,
    untouched as never,
    untouched as never,
    untouched as never,
    untouched as never,
    untouched as never,
  );
  const input = { departmentId: 'dep-1', effectiveFrom: '2026-12-02' as never };
  const actor = (roles: string[], employeeId: string) => ({ roles, employeeId }) as unknown as AuthenticatedPrincipal;

  it('refuses the Super Admin their own record with the self-change error, before touching anything', async () => {
    await expect(service.place(actor(['SUPER_ADMIN'], 'emp-sa'), 'emp-sa', input)).rejects.toBeInstanceOf(
      EmployeeSelfChangeForbiddenError,
    );
  });

  it('refuses a caller who is not the Super Admin with the role error, whoever the record is', async () => {
    await expect(service.place(actor(['MANAGER'], 'emp-m'), 'emp-m', input)).rejects.toBeInstanceOf(
      EmployeeForbiddenError,
    );
    await expect(service.place(actor(['IT_ADMIN'], 'emp-i'), 'emp-x', input)).rejects.toBeInstanceOf(
      EmployeeForbiddenError,
    );
  });
});
