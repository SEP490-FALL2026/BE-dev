import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { errorExampleOf } from '../../../infrastructure/http/openapi-error-examples';
import { toBudgetApiException } from '../budget/budget.http-errors';
import { DepartmentCycleDepartmentNotFoundError } from './department-cycles.errors';

export function toDepartmentCyclesApiException(error: unknown): unknown {
  if (error instanceof DepartmentCycleDepartmentNotFoundError) {
    return new ApiException(HttpStatus.NOT_FOUND, { code: 'DEPARTMENT.NOT_FOUND', message: error.message });
  }
  return toBudgetApiException(error);
}

const departmentNotFound = new DepartmentCycleDepartmentNotFoundError();
export const departmentCycleNotFoundExample = errorExampleOf(toDepartmentCyclesApiException(departmentNotFound));
