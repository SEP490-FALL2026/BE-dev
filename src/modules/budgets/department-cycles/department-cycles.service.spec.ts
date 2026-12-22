import { BudgetNotYourCostCenterError } from '../budget/budget.errors';
import { DepartmentCyclesService } from './department-cycles.service';

it('VD-45b refuses an out-of-scope department before looking up its existence', async () => {
  const organization = {
    getHeadedDepartment: jest.fn().mockResolvedValue({ departmentId: 'own' }),
    getDepartmentBrief: jest.fn(),
  };
  const facts = { isSpendingApprover: jest.fn().mockResolvedValue(false) };
  const service = new DepartmentCyclesService(organization as never, facts as never, {} as never);

  await expect(
    service.list({ roles: ['MANAGER'], employeeId: 'head' } as never, 'other', { page: 1, pageSize: 20 }),
  ).rejects.toBeInstanceOf(BudgetNotYourCostCenterError);
  expect(organization.getDepartmentBrief).not.toHaveBeenCalled();
});
