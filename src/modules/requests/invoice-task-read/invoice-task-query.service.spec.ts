import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { CatalogApi } from '../../catalog/public/catalog.api';
import type { LicenseLotApi } from '../../catalog/public/license-lot.api';
import type { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { AccessRequestRepo } from '../access-request/access-request.repo';
import type { InvoiceTaskRecipientService } from '../invoice-task/invoice-task-recipient.service';
import type { InvoiceTaskRepo } from '../invoice-task/invoice-task.repo';
import type { InvoiceTaskRow } from '../invoice-task/invoice-task.types';
import { InvoiceTaskQueryService } from './invoice-task-query.service';
import { InvoiceTaskNotFoundError } from './invoice-task.errors';

const IT_ACTOR = { employeeId: 'it-1', roles: ['IT_ADMIN'] } as unknown as AuthenticatedPrincipal;
const OTHER_IT = { employeeId: 'it-2', roles: ['IT_ADMIN'] } as unknown as AuthenticatedPrincipal;
const FINANCE_ACTOR = { employeeId: 'fin-1', roles: ['FINANCE'] } as unknown as AuthenticatedPrincipal;

const TASK: InvoiceTaskRow = {
  id: '00000000-0000-4000-8000-000000000100',
  organizationId: '00000000-0000-4000-8000-000000000001',
  subjectKind: 'SUBSCRIPTION',
  subjectId: '00000000-0000-4000-8000-000000000010',
  paymentDate: '2026-12-01',
  dueOn: '2026-12-08',
  state: 'OPEN',
  closedReason: null,
  closedAt: null,
  createdAt: new Date('2026-12-01T00:00:00.000Z'),
};

function makeDeps() {
  const repo = {
    page: jest.fn(() => Promise.resolve({ rows: [TASK], total: 1 })),
    find: jest.fn(() => Promise.resolve(TASK as InvoiceTaskRow | null)),
  };
  const recipients = {
    subjectsOf: jest.fn(() => Promise.resolve([{ kind: 'SUBSCRIPTION' as const, id: TASK.subjectId }])),
    recipientsOf: jest.fn(() => Promise.resolve(new Map([[TASK.id, 'it-1']]))),
  };
  const subscriptions = {
    getPurchaseFacts: jest.fn(() => Promise.resolve([{ subscriptionId: TASK.subjectId, planId: 'plan-1' }])),
  };
  const lots = {
    findLotsByIds: jest.fn(() => Promise.resolve(new Map())),
  };
  const requests = {
    findByIds: jest.fn(() => Promise.resolve([])),
  };
  const catalog = {
    getPlanSummariesWithLogo: jest.fn(() =>
      Promise.resolve([
        {
          planId: 'plan-1',
          planName: 'Pro',
          applicationId: 'app-1',
          applicationName: 'Figma',
          applicationLogoUrl: 'https://cdn.example/figma.png',
        },
      ]),
    ),
  };
  const organization = {
    businessToday: jest.fn(() => Promise.resolve('2026-12-10')),
    getEmployees: jest.fn(() => Promise.resolve([{ id: 'it-1', fullName: 'IT One' }])),
  };

  const service = new InvoiceTaskQueryService(
    repo as unknown as InvoiceTaskRepo,
    recipients as unknown as InvoiceTaskRecipientService,
    subscriptions as unknown as SubscriptionPeriodApi,
    lots as unknown as LicenseLotApi,
    requests as unknown as AccessRequestRepo,
    catalog as unknown as CatalogApi,
    organization as unknown as OrganizationReadApi,
  );
  return { service, repo, recipients };
}

describe('InvoiceTaskQueryService', () => {
  it('scopes IT_ADMIN list to subjectsOf and passes overdueOn=today', async () => {
    const { service, repo, recipients } = makeDeps();
    const res = await service.list(IT_ACTOR, { page: 1, pageSize: 20, overdue: true });

    expect(recipients.subjectsOf).toHaveBeenCalledWith('it-1');
    expect(repo.page).toHaveBeenCalledWith(
      expect.objectContaining({
        subjects: [{ kind: 'SUBSCRIPTION', id: TASK.subjectId }],
        overdue: true,
        overdueOn: '2026-12-10',
      }),
      1,
      20,
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0].overdue).toBe(true);
    expect(res.items[0].assignee).toEqual({ employeeId: 'it-1', fullName: 'IT One' });
  });

  it('lets FINANCE read all tasks without subjects filter', async () => {
    const { service, repo, recipients } = makeDeps();
    await service.list(FINANCE_ACTOR, { page: 1, pageSize: 20 });

    expect(recipients.subjectsOf).not.toHaveBeenCalled();
    expect(repo.page).toHaveBeenCalledWith(expect.objectContaining({ subjects: null }), 1, 20);
  });

  it('throws InvoiceTaskNotFoundError when another IT_ADMIN requests GET /:id', async () => {
    const { service } = makeDeps();
    await expect(service.get(OTHER_IT, TASK.id)).rejects.toThrow(InvoiceTaskNotFoundError);
  });

  it('allows FINANCE to read GET /:id of any task', async () => {
    const { service } = makeDeps();
    const item = await service.get(FINANCE_ACTOR, TASK.id);
    expect(item.id).toBe(TASK.id);
    expect(item.subject.applicationName).toBe('Figma');
  });
});
