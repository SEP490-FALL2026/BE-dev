import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
} from '../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { toDashboardApiException } from '../section/dashboard-section.http-errors';
import {
  SpendingApproverDashboardResponseDto,
  type SpendingApproverDashboardWire,
} from './spending-approver-dashboard.dto';
import { SpendingApproverDashboardService } from './spending-approver-dashboard.service';

@ApiTags('dashboards')
@Controller({ path: 'dashboards/spending-approver', version: '1' })
export class SpendingApproverDashboardController {
  constructor(private readonly dashboard: SpendingApproverDashboardService) {}

  @Get()
  @RequireRoles('SPENDING_APPROVER')
  @ApiOperation({
    operationId: 'spendingApproverDashboardGet',
    summary: 'Read my overview as a Spending Approver',
  })
  @ApiSuccessResponse(SpendingApproverDashboardResponseDto, {
    message: 'DASHBOARD.SPENDING_APPROVER_RETRIEVED',
    description:
      'Open spend approvals assigned to the caller (count, overdue count, this-year total, first 5 items), SENT budget versions awaiting decision (count and first 5), and AT_SOURCE links to budgetSummary, budgetTable and budgetReviewPeriodList.',
  })
  @ApiErrorResponses(UNAUTHENTICATED_RESPONSE, GUARDED_SERVICE_UNAVAILABLE_RESPONSE, {
    status: HttpStatus.FORBIDDEN,
    description: 'The caller does not hold the SPENDING_APPROVER role.',
    examples: [FORBIDDEN_EXAMPLE],
  })
  async get(@CurrentPrincipal() actor: AuthenticatedPrincipal): Promise<SpendingApproverDashboardWire> {
    try {
      return await this.dashboard.overview(actor);
    } catch (error) {
      throw toDashboardApiException(error);
    }
  }
}
