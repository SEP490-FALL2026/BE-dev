import { HttpStatus } from '@nestjs/common';
import type { ApiException } from '../../../../infrastructure/http/errors/api.exception';
import { SaasIssueError } from '../saas-issue.errors';
import { SAAS_ISSUE_ERROR_EXAMPLES, toSaasIssueApiException } from '../saas-issue.http-errors';

describe('HTTP error mapping', () => {
  it('maps NOT_IN_CHARGE to 403 SAAS_ISSUE.NOT_IN_CHARGE and exposes the OpenAPI example', () => {
    const ex = toSaasIssueApiException(new SaasIssueError('NOT_IN_CHARGE')) as ApiException;

    expect(ex.getStatus()).toBe(HttpStatus.FORBIDDEN);
    expect(ex.getResponse()).toMatchObject({
      code: 'SAAS_ISSUE.NOT_IN_CHARGE',
      message: 'Only the acting IT Admin of the reporter’s department may handle this report.',
    });
    expect(SAAS_ISSUE_ERROR_EXAMPLES.NOT_IN_CHARGE).toBeDefined();
  });
});
