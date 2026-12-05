import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { InvoiceTaskQueryService } from './invoice-task-query.service';
import { InvoiceTaskController } from './invoice-task.controller';
import { invoiceTaskListQuerySchema } from './invoice-task.dto';
import { InvoiceTaskNotFoundError } from './invoice-task.errors';

const ACTOR = { employeeId: 'it-2', roles: ['IT_ADMIN'] } as unknown as AuthenticatedPrincipal;

describe('InvoiceTaskController', () => {
  it('maps InvoiceTaskNotFoundError to 404 INVOICE_TASK.NOT_FOUND', async () => {
    const query = {
      list: jest.fn(),
      get: jest.fn(() => Promise.reject(new InvoiceTaskNotFoundError('task-1'))),
    };
    const controller = new InvoiceTaskController(query as unknown as InvoiceTaskQueryService);

    try {
      await controller.get(ACTOR, { id: '00000000-0000-4000-8000-000000000100' });
      fail('expected ApiException');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiException);
      const apiError = error as ApiException;
      expect(apiError.getStatus()).toBe(HttpStatus.NOT_FOUND);
      expect(apiError.getResponse()).toMatchObject({ code: 'INVOICE_TASK.NOT_FOUND' });
    }
  });

  it('rejects pageSize > 100 in query schema validation', () => {
    const parsed = invoiceTaskListQuerySchema.safeParse({ page: '1', pageSize: '101' });
    expect(parsed.success).toBe(false);
  });

  it('parses overdue="true" to boolean true', () => {
    const parsed = invoiceTaskListQuerySchema.safeParse({ overdue: 'true', source: 'SUBSCRIPTION', state: 'OPEN' });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.overdue).toBe(true);
      expect(parsed.data.page).toBe(1);
      expect(parsed.data.pageSize).toBe(20);
    }
  });
});
