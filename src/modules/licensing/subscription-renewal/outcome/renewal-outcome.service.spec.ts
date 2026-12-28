import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../../audit/public/audit.api';
import type { SubscriptionPeriodApi } from '../../../catalog/public/subscription-period.api';
import { SubscriptionPeriodRefusedError } from '../../../catalog/public/subscription-period.errors';
import type { AssignmentService } from '../../assignment/assignment.service';
import type { SubscriptionRenewalSeatRepo } from '../subscription-renewal-seat.repo';
import { RenewalError } from '../subscription-renewal.errors';
import type { SubscriptionRenewalRepo } from '../subscription-renewal.repo';
import { RenewalOutcomeService } from './renewal-outcome.service';
import { RenewalOutcomeTrail } from './renewal-outcome-trail.service';

const actor = {
  appUserId: 'u-it',
  employeeId: 'e-it',
  sessionId: 's-1',
  subject: 'u-it',
  roles: ['IT_ADMIN'],
  directRoles: ['IT_ADMIN'],
} as unknown as AuthenticatedPrincipal;

describe('RenewalOutcomeService', () => {
  it('W3-09: writes realisedSavings = null when IT Admin confirms AS_DECIDED outcome with a cheaper nextPeriod (deferred to invoice)', async () => {
    const tx = {};
    const recordOutcome = jest.fn().mockResolvedValue({
      id: 'ren-1',
      organizationId: 'org-1',
      subscriptionId: 'sub-1',
      decision: { choice: 'REDUCE' },
      outcome: {
        kind: 'AS_DECIDED',
        note: null,
        recordedByEmployeeId: 'e-it',
        recordedAt: new Date('2026-12-01T00:00:00Z'),
        vendorFollowUpOpen: false,
        nextSubscriptionId: 'sub-2',
        realisedSavings: null,
      },
      lateFlaggedAt: null,
    });
    const recordNextPeriod = jest.fn().mockResolvedValue({
      subscriptionId: 'sub-2',
      status: 'ACTIVE',
      purchasedQuantity: 11,
      unitPrice: { amountMinor: 6_000_000n, currency: 'VND' },
      billingCycle: 'ANNUAL',
      startDate: '2027-07-01',
      endDate: '2028-06-30',
    });
    const service = new RenewalOutcomeService(
      { recordOutcome, lineTargetsOfRenewal: jest.fn().mockResolvedValue([]) } as unknown as SubscriptionRenewalRepo,
      { notEndedBy: jest.fn().mockResolvedValue([]) } as unknown as SubscriptionRenewalSeatRepo,
      { carry: jest.fn().mockResolvedValue(0) } as unknown as AssignmentService,
      { recordNextPeriod } as unknown as SubscriptionPeriodApi,
      new RenewalOutcomeTrail({ record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditApi, {} as never),
    );

    await service.recordIn(
      tx as never,
      actor,
      {
        record: { id: 'ren-1', subscriptionId: 'sub-1', state: 'DECIDED', decision: { choice: 'REDUCE' } } as never,
        decision: { choice: 'REDUCE', quantity: 11 } as never,
        period: {
          subscriptionId: 'sub-1',
          purchasedQuantity: 12,
          unitPrice: { amountMinor: 6_000_000n, currency: 'VND' },
          billingCycle: 'ANNUAL',
          startDate: '2026-07-01',
          endDate: '2027-06-30',
        } as never,
      },
      {
        outcome: 'AS_DECIDED',
        nextPeriod: { startDate: '2027-07-01', purchasedQuantity: 11 } as never,
      },
      { today: '2026-12-01', now: new Date('2026-12-01T00:00:00Z') },
    );

    expect(recordOutcome).toHaveBeenCalledWith(
      tx,
      'ren-1',
      expect.objectContaining({
        kind: 'AS_DECIDED',
        nextSubscriptionId: 'sub-2',
        realisedSavings: null,
      }),
    );
  });

  it('W3-21: rejects outcome nextPeriod.lines (11, 3) after proposal (11, 2) with 422 QUANTITY_INVALID details.lines', async () => {
    const lineTargetsOfRenewal = jest.fn().mockResolvedValue([
      { subscriptionLineId: 'line-std', recordedQuantity: 11, target: 11, seatsNeeded: 11 },
      { subscriptionLineId: 'line-prm', recordedQuantity: 2, target: 2, seatsNeeded: 2 },
    ]);
    const service = new RenewalOutcomeService(
      { lineTargetsOfRenewal } as unknown as SubscriptionRenewalRepo,
      {} as unknown as SubscriptionRenewalSeatRepo,
      {} as unknown as AssignmentService,
      {} as unknown as SubscriptionPeriodApi,
      new RenewalOutcomeTrail({} as unknown as AuditApi, {} as never),
    );

    const err = await service
      .recordIn(
        {} as never,
        actor,
        {
          record: {
            id: 'ren-1',
            subscriptionId: 'sub-1',
            state: 'DECIDED',
            decision: { choice: 'REDUCE', quantity: 13 },
          } as never,
          decision: { choice: 'REDUCE', quantity: 13 } as never,
          period: { subscriptionId: 'sub-1', purchasedQuantity: 14 } as never,
        },
        {
          outcome: 'DIFFERENT',
          nextPeriod: {
            billingCycle: 'ANNUAL',
            startDate: '2027-07-01',
            autoRenew: true,
            allowsMidTermReduction: false,
            lines: [
              { subscriptionLineId: 'line-std', quantity: 11 },
              { subscriptionLineId: 'line-prm', quantity: 3 },
            ],
          },
        },
        { today: '2027-05-02', now: new Date('2027-05-02T00:00:00Z') },
      )
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(RenewalError);
    expect((err as RenewalError).problem).toBe('QUANTITY_INVALID');
    expect((err as RenewalError).details).toEqual({
      lines: [{ subscriptionLineId: 'line-prm', proposed: 2, quantity: 3 }],
    });
  });

  it('F-11: closes live lines ENDED on CANCEL AS_DECIDED with endDate ?? renewalDay - 1', async () => {
    const tx = {};
    const recordOutcome = jest.fn().mockResolvedValue({
      id: 'ren-1',
      organizationId: 'org-1',
      subscriptionId: 'sub-1',
      decision: { choice: 'CANCEL' },
      outcome: {
        kind: 'AS_DECIDED',
        note: null,
        recordedByEmployeeId: 'e-it',
        recordedAt: new Date('2027-06-15T00:00:00Z'),
        vendorFollowUpOpen: false,
        nextSubscriptionId: null,
        realisedSavings: null,
      },
      lateFlaggedAt: null,
    });
    const closeExpiredLines = jest.fn().mockResolvedValue(undefined);
    const service = new RenewalOutcomeService(
      { recordOutcome, lineTargetsOfRenewal: jest.fn().mockResolvedValue([]) } as unknown as SubscriptionRenewalRepo,
      { notEndedBy: jest.fn().mockResolvedValue([]) } as unknown as SubscriptionRenewalSeatRepo,
      { carry: jest.fn() } as unknown as AssignmentService,
      { closeExpiredLines } as unknown as SubscriptionPeriodApi,
      new RenewalOutcomeTrail({ record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditApi, {} as never),
    );

    await service.recordIn(
      tx as never,
      actor,
      {
        record: { id: 'ren-1', subscriptionId: 'sub-1', state: 'DECIDED', decision: { choice: 'CANCEL' } } as never,
        decision: { choice: 'CANCEL', quantity: null } as never,
        period: {
          subscriptionId: 'sub-1',
          purchasedQuantity: 10,
          endDate: null,
          adjustment: {
            kind: 'RENEWAL_DATE',
            point: '2027-06-01',
            deadline: '2027-07-01',
            end: '2027-07-01',
            redAlertOn: null,
            commitment: 'ANNUAL',
          },
        } as never,
      },
      { outcome: 'AS_DECIDED' },
      { today: '2027-06-15', now: new Date('2027-06-15T00:00:00Z') },
    );

    expect(closeExpiredLines).toHaveBeenCalledWith(tx, 'sub-1', '2027-06-30');
  });

  it('names the plan whose application is retired in the details of PERIOD_REFUSED, so the route answers which plan blocks the renewal', async () => {
    const recordNextPeriod = jest
      .fn()
      .mockRejectedValue(new SubscriptionPeriodRefusedError('APPLICATION_RETIRED', 'plan-9'));
    const service = new RenewalOutcomeService(
      { lineTargetsOfRenewal: jest.fn().mockResolvedValue([]) } as unknown as SubscriptionRenewalRepo,
      { notEndedBy: jest.fn().mockResolvedValue([]) } as unknown as SubscriptionRenewalSeatRepo,
      {} as unknown as AssignmentService,
      { recordNextPeriod } as unknown as SubscriptionPeriodApi,
      new RenewalOutcomeTrail({} as unknown as AuditApi, {} as never),
    );

    const caught = await service
      .recordIn(
        {} as never,
        actor,
        {
          record: { id: 'ren-1', subscriptionId: 'sub-1', state: 'DECIDED', decision: { choice: 'RENEW' } } as never,
          decision: { choice: 'RENEW' } as never,
          period: { subscriptionId: 'sub-1', purchasedQuantity: 12 } as never,
        },
        { outcome: 'AS_DECIDED', nextPeriod: { startDate: '2027-07-01', purchasedQuantity: 12 } as never },
        { today: '2026-12-01', now: new Date('2026-12-01T00:00:00Z') },
      )
      .catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(RenewalError);
    expect(caught).toMatchObject({
      problem: 'PERIOD_REFUSED',
      details: { reason: 'APPLICATION_RETIRED', planId: 'plan-9' },
    });
  });
});
