import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { renewalStartOf } from '../../../core/term-limit';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { pricedPeople } from '../access-request/group-request.types';
import { AccessRequestNotPriceableError } from '../access-request/access-request.errors';
import type { AccessRequestRecord, PricingRecord } from '../access-request/access-request.types';
import { pricingRecordFor } from '../access-request/pricing.policy';
import { CatalogPricingApi } from '../../catalog/public/catalog-pricing.api';
import { RequestTermEndsService } from './request-term-ends.service';
import { RenewalBoundaryService } from './renewal-boundary.service';

/**
 * The people a request is priced for: all of them, and for a group those who have not been refused, withdrawn or left out.
 */
const peopleOf = (request: AccessRequestRecord): number =>
  request.type === 'GROUP_GRANT'
    ? pricedPeople(request.lines.map((line) => line.state))
    : request.beneficiaryEmployeeIds.length;

/**
 * What a request costs on another day (`US-05-04` AC-16, `US-06-14` AC-13, AC-15, `QĐ-109e`): the price of its plan in the catalog
 * worked out for the months left of the year of that day.
 */
@Injectable()
export class RepricingService {
  constructor(
    private readonly catalog: CatalogPricingApi,
    private readonly termEnds: RequestTermEndsService,
    private readonly boundary: RenewalBoundaryService,
  ) {}

  /** Throws AccessRequestNotPriceableError when the request has no price for that day. `asOf` is the day the amount is worked out on. */
  async reprice(tx: DbTx, request: AccessRequestRecord, asOf: BusinessDate): Promise<PricingRecord> {
    if (request.branch === 'PAID_IN_CATALOG' && request.planId !== null) {
      // A request to go on using counts from the day the new period begins, to the end it asked for; there is no month in a year the period
      // has not reached yet (`QĐ-109b`).
      const { renewal } = request;
      // A request that keeps its months of use is worked out from the day it is checked on, each person for their own end (`QĐ-111i`, R-38).
      const ends = await this.termEnds.of(tx, request, asOf);
      const price = await this.catalog.getPlanPrice(request.planId, tx);
      const from = renewal
        ? await this.boundary.chargedFromOf(tx, {
            assignmentId: renewal.assignmentId,
            previousEnd: renewal.previousExpectedEndDate,
            start: renewalStartOf({ previousEnd: renewal.previousExpectedEndDate, today: asOf }),
            kind: price?.provisioningType,
          })
        : undefined;

      return pricingRecordFor(
        {
          planId: request.planId,
          free: false,
          provisioningType: price?.provisioningType,
          beneficiaries: peopleOf(request),
          checkDate: asOf,
          endDate: renewal ? renewal.newExpectedEndDate : request.expectedEndDate,
          ...(ends === null ? {} : { endsByPerson: ends, endIsDerived: true }),
          from,
        },
        price,
      );
    }
    throw new AccessRequestNotPriceableError();
  }
}
