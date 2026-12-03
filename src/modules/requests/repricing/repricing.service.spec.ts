import { renewalChargedFrom } from '../../../core/term-limit';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { CatalogPricingApi } from '../../catalog/public/catalog-pricing.api';
import type { AccessRequestRecord } from '../access-request/access-request.types';
import type { AssessmentReadRepo } from '../access-request/assessment-read.repo';
import type { RenewalBoundaryService } from './renewal-boundary.service';
import { RepricingService } from './repricing.service';
import type { RequestTermEndsService } from './request-term-ends.service';

const tx = {} as DbTx;
const request = {
  type: 'RENEWAL',
  planId: 'plan',
  branch: 'PAID_IN_CATALOG',
  beneficiaryEmployeeIds: ['employee'],
  renewal: { assignmentId: 'seat', previousExpectedEndDate: '2027-03-15', newExpectedEndDate: '2027-06-15' },
} as AccessRequestRecord;

describe('repricing a K2 renewal', () => {
  it.each([
    ['2027-02-25', '2027-03-16'],
    ['2027-04-05', '2027-04-05'],
  ])('uses the boundary charge date as of %s without shifting the end', async (asOf, start) => {
    const catalog = {
      getPlanPrice: jest.fn().mockResolvedValue({
        kind: 'RECURRING',
        provisioningType: 'K2',
        unitPrice: { amountMinor: 600_000n, currency: 'VND' },
        billingCycle: 'MONTHLY',
        monthlyPriceMinor: 600_000n,
      }),
    } as unknown as CatalogPricingApi;
    const termEnds = { of: jest.fn().mockResolvedValue(null) } as unknown as RequestTermEndsService;
    const chargedFromOf = jest.fn((_tx: DbTx, facts: Parameters<RenewalBoundaryService['chargedFromOf']>[1]) =>
      Promise.resolve(renewalChargedFrom({ ...facts, boundaryCounted: true })),
    );
    const service = new RepricingService(catalog, {} as AssessmentReadRepo, termEnds, {
      chargedFromOf,
    } as unknown as RenewalBoundaryService);

    await expect(service.reprice(tx, request, asOf)).resolves.toMatchObject({
      amount: { amountMinor: 1_800_000n, currency: 'VND' },
      amountMonths: 3,
      expectedEndDate: '2027-06-15',
    });
    expect(chargedFromOf).toHaveBeenCalledWith(tx, {
      assignmentId: 'seat',
      previousEnd: '2027-03-15',
      start,
      kind: 'K2',
    });
  });
});
