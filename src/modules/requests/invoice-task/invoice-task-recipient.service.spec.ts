import type { LicenseLotApi } from '../../catalog/public/license-lot.api';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { InvoiceTaskRecipientService } from './invoice-task-recipient.service';
import type { InvoiceTaskRepo } from './invoice-task.repo';
import type { InvoiceTaskRow } from './invoice-task.types';

const ORG_ID = '00000000-0000-4000-8000-000000000001';
const IT_A = '00000000-0000-4000-8000-0000000000a1';
const IT_B = '00000000-0000-4000-8000-0000000000a2';
const IT_DEAD = '00000000-0000-4000-8000-0000000000a9';
const DEPT_1 = '00000000-0000-4000-8000-0000000000d1';
const DEPT_2 = '00000000-0000-4000-8000-0000000000d2';

const makeTask = (id: string, subjectKind: InvoiceTaskRow['subjectKind'], subjectId: string): InvoiceTaskRow => ({
  id,
  organizationId: ORG_ID,
  subjectKind,
  subjectId,
  paymentDate: '2026-12-01',
  dueOn: '2026-12-08',
  state: 'OPEN',
  closedReason: null,
  closedAt: null,
  createdAt: new Date('2026-12-01T00:00:00.000Z'),
});

function makeDeps() {
  const repo = {
    requestDepartments: jest.fn().mockResolvedValue(new Map()),
    requestPlanIds: jest.fn().mockResolvedValue(new Map()),
    requestIdsOfDepartments: jest.fn().mockResolvedValue([]),
    distinctLotSubjectIds: jest.fn().mockResolvedValue([]),
  };
  const subscriptionPeriods = {
    getResponsibleSubscriptionIds: jest.fn().mockResolvedValue([]),
    getPurchaseFacts: jest.fn().mockResolvedValue([]),
    linesOfSubscriptions: jest.fn().mockResolvedValue(new Map()),
  };
  const lots = {
    findLotsByIds: jest.fn().mockResolvedValue(new Map()),
    getResponsibleLotIds: jest.fn().mockResolvedValue([]),
  };
  const organization = {
    itAdminsActingFor: jest.fn().mockResolvedValue(new Map()),
    getItAdminActingScope: jest.fn().mockResolvedValue([]),
  };
  const identity = {
    findUsableItAdminEmployeeIds: jest.fn((ids: readonly string[]) =>
      Promise.resolve(new Set(ids.filter((id) => id !== IT_DEAD))),
    ),
  };

  const service = new InvoiceTaskRecipientService(
    repo as unknown as InvoiceTaskRepo,
    subscriptionPeriods as unknown as SubscriptionPeriodApi,
    lots as unknown as LicenseLotApi,
    organization as unknown as OrganizationReadApi,
    identity as unknown as IdentityAccessApi,
  );

  return { service, repo, subscriptionPeriods, lots, organization, identity };
}

describe('InvoiceTaskRecipientService', () => {
  describe('recipientsOf', () => {
    it('resolves K2 subscription responsible IT Admin in one batch call (usable vs unusable vs missing)', async () => {
      const { service, subscriptionPeriods } = makeDeps();
      subscriptionPeriods.getPurchaseFacts.mockResolvedValue([
        { subscriptionId: 'sub-1', responsibleItAdminEmployeeId: IT_A },
        { subscriptionId: 'sub-2', responsibleItAdminEmployeeId: IT_DEAD },
        { subscriptionId: 'sub-3', responsibleItAdminEmployeeId: null },
      ]);

      const result = await service.recipientsOf([
        makeTask('t1', 'SUBSCRIPTION', 'sub-1'),
        makeTask('t2', 'SUBSCRIPTION', 'sub-2'),
        makeTask('t3', 'SUBSCRIPTION', 'sub-3'),
      ]);

      expect(subscriptionPeriods.getPurchaseFacts).toHaveBeenCalledTimes(1);
      expect(result.get('t1')).toBe(IT_A);
      expect(result.get('t2')).toBeNull();
      expect(result.get('t3')).toBeNull();
    });

    it('resolves K1 request: usable in-charge wins over substitute, unusable in-charge falls back to substitute', async () => {
      const { service, repo, organization } = makeDeps();
      repo.requestDepartments.mockResolvedValue(
        new Map([
          ['req-1', DEPT_1],
          ['req-2', DEPT_2],
          ['req-3', 'dept-none'],
        ]),
      );
      organization.itAdminsActingFor.mockResolvedValue(
        new Map([
          [DEPT_1, { inCharge: IT_A, substitute: IT_B, defaultAssignee: IT_B, actors: [IT_A, IT_B] }],
          [DEPT_2, { inCharge: null, substitute: IT_B, defaultAssignee: IT_B, actors: [IT_B] }],
          ['dept-none', { inCharge: null, substitute: null, defaultAssignee: null, actors: [] }],
        ]),
      );

      const result = await service.recipientsOf([
        makeTask('t1', 'REQUEST', 'req-1'),
        makeTask('t2', 'REQUEST', 'req-2'),
        makeTask('t3', 'REQUEST', 'req-3'),
        makeTask('t4', 'REQUEST', 'req-missing'),
      ]);

      expect(result.get('t1')).toBe(IT_A);
      expect(result.get('t2')).toBe(IT_B);
      expect(result.get('t3')).toBeNull();
      expect(result.get('t4')).toBeNull();
    });

    it('resolves K4 STOCK lot (usable vs unusable) and K4 REQUEST lot (in-charge wins over substitute)', async () => {
      const { service, repo, lots, organization } = makeDeps();
      lots.findLotsByIds.mockResolvedValue(
        new Map([
          [
            'lot-stock-ok',
            { id: 'lot-stock-ok', purpose: 'STOCK', requestId: null, responsibleItAdminEmployeeId: IT_A },
          ],
          [
            'lot-stock-dead',
            { id: 'lot-stock-dead', purpose: 'STOCK', requestId: null, responsibleItAdminEmployeeId: IT_DEAD },
          ],
          [
            'lot-req-incharge',
            { id: 'lot-req-incharge', purpose: 'REQUEST', requestId: 'req-1', responsibleItAdminEmployeeId: IT_B },
          ],
          [
            'lot-req-sub',
            { id: 'lot-req-sub', purpose: 'REQUEST', requestId: 'req-2', responsibleItAdminEmployeeId: IT_DEAD },
          ],
        ]),
      );
      repo.requestDepartments.mockResolvedValue(
        new Map([
          ['req-1', DEPT_1],
          ['req-2', DEPT_2],
        ]),
      );
      organization.itAdminsActingFor.mockResolvedValue(
        new Map([
          [DEPT_1, { inCharge: IT_A, substitute: IT_B, defaultAssignee: IT_B, actors: [IT_A, IT_B] }],
          [DEPT_2, { inCharge: null, substitute: IT_B, defaultAssignee: IT_B, actors: [IT_B] }],
        ]),
      );

      const result = await service.recipientsOf([
        makeTask('t1', 'LICENSE_LOT', 'lot-stock-ok'),
        makeTask('t2', 'LICENSE_LOT', 'lot-stock-dead'),
        makeTask('t3', 'LICENSE_LOT', 'lot-req-incharge'),
        makeTask('t4', 'LICENSE_LOT', 'lot-req-sub'),
      ]);

      expect(result.get('t1')).toBe(IT_A);
      expect(result.get('t2')).toBeNull();
      expect(result.get('t3')).toBe(IT_A);
      expect(result.get('t4')).toBe(IT_B);
    });
  });

  describe('subjectsOf', () => {
    it('returns empty when employee is not a usable IT Admin', async () => {
      const { service } = makeDeps();
      await expect(service.subjectsOf(IT_DEAD)).resolves.toEqual([]);
    });

    it('returns empty without querying responsibilities when employee is not a usable IT Admin even with mocked data (M32)', async () => {
      const { service, subscriptionPeriods, lots, organization } = makeDeps();
      subscriptionPeriods.getResponsibleSubscriptionIds.mockResolvedValue(['sub-1']);
      lots.getResponsibleLotIds.mockResolvedValue(['lot-1']);
      organization.getItAdminActingScope.mockResolvedValue([DEPT_1]);

      await expect(service.subjectsOf(IT_DEAD)).resolves.toEqual([]);
      expect(subscriptionPeriods.getResponsibleSubscriptionIds).not.toHaveBeenCalled();
      expect(lots.getResponsibleLotIds).not.toHaveBeenCalled();
    });

    it('returns subscriptions, winning department requests, responsible lots, and REQUEST lots of winning departments', async () => {
      const { service, repo, subscriptionPeriods, lots, organization } = makeDeps();
      subscriptionPeriods.getResponsibleSubscriptionIds.mockResolvedValue(['sub-1']);
      lots.getResponsibleLotIds.mockResolvedValue(['lot-stock-1']);
      organization.getItAdminActingScope.mockResolvedValue([DEPT_1, DEPT_2]);
      organization.itAdminsActingFor.mockResolvedValue(
        new Map([
          [DEPT_1, { inCharge: IT_A, substitute: IT_B, defaultAssignee: IT_B, actors: [IT_A, IT_B] }],
          [DEPT_2, { inCharge: null, substitute: IT_B, defaultAssignee: IT_B, actors: [IT_B] }],
        ]),
      );
      repo.requestIdsOfDepartments.mockResolvedValue(['req-2']);
      repo.distinctLotSubjectIds.mockResolvedValue(['lot-req-2', 'lot-other']);
      lots.findLotsByIds.mockResolvedValue(
        new Map([
          [
            'lot-req-2',
            { id: 'lot-req-2', purpose: 'REQUEST', requestId: 'req-2', responsibleItAdminEmployeeId: null },
          ],
          [
            'lot-other',
            { id: 'lot-other', purpose: 'REQUEST', requestId: 'req-99', responsibleItAdminEmployeeId: null },
          ],
        ]),
      );

      const subjects = await service.subjectsOf(IT_B);

      expect(subjects).toEqual([
        { kind: 'SUBSCRIPTION', id: 'sub-1' },
        { kind: 'REQUEST', id: 'req-2' },
        { kind: 'LICENSE_LOT', id: 'lot-stock-1' },
        { kind: 'LICENSE_LOT', id: 'lot-req-2' },
      ]);
      expect(repo.requestIdsOfDepartments).toHaveBeenCalledWith([DEPT_2], undefined);
    });
  });

  describe('planIdsOf (F-13)', () => {
    it('batches lookups and returns planId for single-plan sub, lot, request, and null for multi-plan sub or missing plan', async () => {
      const { service, repo, subscriptionPeriods, lots } = makeDeps();
      subscriptionPeriods.getPurchaseFacts.mockResolvedValue([
        { subscriptionId: 'sub-single', planId: 'plan-a' },
        { subscriptionId: 'sub-multi', planId: 'plan-a' },
      ]);
      subscriptionPeriods.linesOfSubscriptions.mockResolvedValue(
        new Map([
          ['sub-single', [{ planId: 'plan-a' }, { planId: 'plan-a' }]],
          ['sub-multi', [{ planId: 'plan-a' }, { planId: 'plan-b' }]],
        ]),
      );
      lots.findLotsByIds.mockResolvedValue(new Map([['lot-1', { id: 'lot-1', planId: 'plan-lot' }]]));
      repo.requestPlanIds.mockResolvedValue(
        new Map<string, string | null>([
          ['req-1', 'plan-req'],
          ['req-null', null],
        ]),
      );

      const planIds = await service.planIdsOf([
        makeTask('t1', 'SUBSCRIPTION', 'sub-single'),
        makeTask('t2', 'SUBSCRIPTION', 'sub-multi'),
        makeTask('t3', 'LICENSE_LOT', 'lot-1'),
        makeTask('t4', 'REQUEST', 'req-1'),
        makeTask('t5', 'REQUEST', 'req-null'),
      ]);

      expect(planIds.get('t1')).toBe('plan-a');
      expect(planIds.get('t2')).toBeNull();
      expect(planIds.get('t3')).toBe('plan-lot');
      expect(planIds.get('t4')).toBe('plan-req');
      expect(planIds.get('t5')).toBeNull();
      expect(subscriptionPeriods.getPurchaseFacts).toHaveBeenCalledTimes(1);
      expect(subscriptionPeriods.linesOfSubscriptions).toHaveBeenCalledTimes(1);
      expect(lots.findLotsByIds).toHaveBeenCalledTimes(1);
      expect(repo.requestPlanIds).toHaveBeenCalledTimes(1);
    });
  });
});
