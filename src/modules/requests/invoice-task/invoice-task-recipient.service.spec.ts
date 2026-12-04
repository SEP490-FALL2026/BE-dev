import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { LicenseLotApi } from '../../catalog/public/license-lot.api';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { InvoiceTaskRecipientService } from './invoice-task-recipient.service';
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
  const prisma = {
    accessRequest: { findMany: jest.fn().mockResolvedValue([]) },
    invoiceTask: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const catalog = {
    getSubscriptionResponsibleItAdmin: jest.fn().mockResolvedValue(null),
  };
  const subscriptionPeriods = {
    getResponsibleSubscriptionIds: jest.fn().mockResolvedValue([]),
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
    prisma as unknown as PrismaService,
    catalog as unknown as CatalogApi,
    subscriptionPeriods as unknown as SubscriptionPeriodApi,
    lots as unknown as LicenseLotApi,
    organization as unknown as OrganizationReadApi,
    identity as unknown as IdentityAccessApi,
  );

  return { service, prisma, catalog, subscriptionPeriods, lots, organization, identity };
}

describe('InvoiceTaskRecipientService', () => {
  describe('recipientsOf', () => {
    it('resolves K2 subscription responsible IT Admin (usable vs unusable vs missing)', async () => {
      const { service, catalog } = makeDeps();
      catalog.getSubscriptionResponsibleItAdmin
        .mockResolvedValueOnce(IT_A)
        .mockResolvedValueOnce(IT_DEAD)
        .mockResolvedValueOnce(null);

      const result = await service.recipientsOf([
        makeTask('t1', 'SUBSCRIPTION', 'sub-1'),
        makeTask('t2', 'SUBSCRIPTION', 'sub-2'),
        makeTask('t3', 'SUBSCRIPTION', 'sub-3'),
      ]);

      expect(result.get('t1')).toBe(IT_A);
      expect(result.get('t2')).toBeNull();
      expect(result.get('t3')).toBeNull();
    });

    it('resolves K1 request: usable in-charge wins over substitute, unusable in-charge falls back to substitute', async () => {
      const { service, prisma, organization } = makeDeps();
      prisma.accessRequest.findMany.mockResolvedValue([
        { id: 'req-1', departmentId: DEPT_1 },
        { id: 'req-2', departmentId: DEPT_2 },
        { id: 'req-3', departmentId: 'dept-none' },
      ]);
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
      const { service, prisma, lots, organization } = makeDeps();
      lots.findLotsByIds.mockResolvedValue(
        new Map([
          ['lot-stock-ok', { id: 'lot-stock-ok', purpose: 'STOCK', requestId: null, responsibleItAdminEmployeeId: IT_A }],
          ['lot-stock-dead', { id: 'lot-stock-dead', purpose: 'STOCK', requestId: null, responsibleItAdminEmployeeId: IT_DEAD }],
          ['lot-req-incharge', { id: 'lot-req-incharge', purpose: 'REQUEST', requestId: 'req-1', responsibleItAdminEmployeeId: IT_B }],
          ['lot-req-sub', { id: 'lot-req-sub', purpose: 'REQUEST', requestId: 'req-2', responsibleItAdminEmployeeId: IT_DEAD }],
        ]),
      );
      prisma.accessRequest.findMany.mockResolvedValue([
        { id: 'req-1', departmentId: DEPT_1 },
        { id: 'req-2', departmentId: DEPT_2 },
      ]);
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

    it('returns subscriptions, winning department requests, responsible lots, and REQUEST lots of winning departments', async () => {
      const { service, prisma, subscriptionPeriods, lots, organization } = makeDeps();
      subscriptionPeriods.getResponsibleSubscriptionIds.mockResolvedValue(['sub-1']);
      lots.getResponsibleLotIds.mockResolvedValue(['lot-stock-1']);
      organization.getItAdminActingScope.mockResolvedValue([DEPT_1, DEPT_2]);
      organization.itAdminsActingFor.mockResolvedValue(
        new Map([
          // IT_B is only substitute in DEPT_1 where IT_A is usable in-charge -> IT_B does NOT win DEPT_1
          [DEPT_1, { inCharge: IT_A, substitute: IT_B, defaultAssignee: IT_B, actors: [IT_A, IT_B] }],
          // IT_B is fallback substitute in DEPT_2 -> IT_B wins DEPT_2
          [DEPT_2, { inCharge: null, substitute: IT_B, defaultAssignee: IT_B, actors: [IT_B] }],
        ]),
      );
      prisma.accessRequest.findMany.mockResolvedValue([{ id: 'req-2' }]);
      prisma.invoiceTask.findMany.mockResolvedValue([{ subjectId: 'lot-req-2' }, { subjectId: 'lot-other' }]);
      lots.findLotsByIds.mockResolvedValue(
        new Map([
          ['lot-req-2', { id: 'lot-req-2', purpose: 'REQUEST', requestId: 'req-2', responsibleItAdminEmployeeId: null }],
          ['lot-other', { id: 'lot-other', purpose: 'REQUEST', requestId: 'req-99', responsibleItAdminEmployeeId: null }],
        ]),
      );

      const subjects = await service.subjectsOf(IT_B);

      expect(subjects).toEqual([
        { kind: 'SUBSCRIPTION', id: 'sub-1' },
        { kind: 'REQUEST', id: 'req-2' },
        { kind: 'LICENSE_LOT', id: 'lot-stock-1' },
        { kind: 'LICENSE_LOT', id: 'lot-req-2' },
      ]);
      expect(prisma.accessRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ departmentId: { in: [DEPT_2] } }) }),
      );
    });
  });
});
