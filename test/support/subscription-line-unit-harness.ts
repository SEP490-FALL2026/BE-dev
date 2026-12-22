import type { DbTx, TransactionRunner } from '../../src/infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../src/infrastructure/security/tokens/access-token-verifier.port';
import type { AuditApi } from '../../src/modules/audit/public/audit.api';
import type { PlanFactsService, LockedPlan } from '../../src/modules/catalog/plan/plan-facts.service';
import type {
  SeatBaselinePhaseHook,
  SeatOccupancyHook,
} from '../../src/modules/catalog/public/catalog.extension-points';
import type { WorkspaceForSubscriptionService } from '../../src/modules/catalog/workspace/workspace-for-subscription.service';
import type { SeatLedgerService } from '../../src/modules/catalog/subscription-line/ledger/seat-ledger.service';
import type { SubscriptionLineRepo } from '../../src/modules/catalog/subscription-line/subscription-line.repo';
import { SubscriptionLineService } from '../../src/modules/catalog/subscription-line/subscription-line.service';
import type { SubscriptionLineRecord } from '../../src/modules/catalog/subscription-line/subscription-line.types';

const actor = {
  appUserId: 'user-1',
  employeeId: 'emp-khoa',
  roles: ['IT_ADMIN'],
  sessionId: 'sess-1',
} as unknown as AuthenticatedPrincipal;
const updatedAt = new Date('2026-11-20T00:00:00.000Z');
const res = (v: unknown) => jest.fn().mockResolvedValue(v);
const k2Plan = {
  id: 'plan-2',
  name: 'Figma FigJam',
  applicationStatus: 'APPROVED',
  provisioningType: 'K2',
  tier: 'Team',
} as unknown as LockedPlan;
const makePeriod = (overrides: Record<string, unknown> = {}) => ({
  id: 'sub-1',
  organizationId: 'org-1',
  workspaceId: 'ws-1',
  kind: 'TERM' as const,
  status: 'ACTIVE' as const,
  startDate: '2026-11-01',
  endDate: '2027-10-31',
  responsibleItAdminEmployeeId: 'emp-khoa',
  updatedAt,
  ...overrides,
});
const makeLine = (overrides: Partial<SubscriptionLineRecord> = {}): SubscriptionLineRecord => ({
  id: 'line-1',
  organizationId: 'org-1',
  subscriptionId: 'sub-1',
  workspaceId: 'ws-1',
  planId: 'plan-2',
  monthlyUnitPriceMinor: 375_000n,
  minimumSeats: 5,
  ledgerOpenedOn: '2026-11-01',
  renewedFromLineId: null,
  closedOn: null,
  closedReason: null,
  createdAt: updatedAt,
  updatedAt,
  ...overrides,
});
function makeSut(overrides: Record<string, unknown> = {}) {
  const tx = {} as DbTx;
  const order: string[] = [];
  const seq = (label: string, v: unknown) =>
    jest.fn().mockImplementation(() => (order.push(label), Promise.resolve(v)));
  const runner = {
    run: jest.fn(async (work: (t: DbTx) => Promise<unknown>) => work(tx)),
  } as unknown as TransactionRunner;
  const insert = res(makeLine());
  const update = res(makeLine({ monthlyUnitPriceMinor: 420_000n }));
  const recordPriceChange = res(undefined);
  const lines = {
    readPeriodWorkspace: res('ws-1'),
    lockPeriod: seq('lockPeriod', makePeriod()),
    findLive: res(null),
    ofSubscriptions: res(new Map()),
    insert,
    lock: seq('lockLine', makeLine()),
    find: seq('findLine', makeLine()),
    update,
    recordPriceChange,
    ...(overrides.lines as object),
  } as unknown as SubscriptionLineRepo;
  const openLines = res(undefined);
  const seatLedger = {
    openLines,
    businessToday: res('2026-11-21'),
    requireOrganizationId: res('org-1'),
    seatsOnDays: res(new Map([['line-1', new Map([['2026-11-21', 5]])]])),
    ...(overrides.seatLedger as object),
  } as unknown as SeatLedgerService;
  const occupancy = {
    get: jest.fn().mockReturnValue({ occupiedBySubscriptionPlans: res(new Map()) }),
  } as unknown as SeatOccupancyHook;
  const plans = {
    lockSharedMany: seq('lockPlan', [k2Plan]),
    vendorIdOf: res('ven-1'),
    lookups: res([k2Plan]),
    ...(overrides.plans as object),
  } as unknown as PlanFactsService;
  const workspaces = {
    lockBoth: seq('lockWorkspace', undefined),
    resolveAndLock: seq('resolveAndLock', 'ws-resolved'),
    ...(overrides.workspaces as object),
  } as unknown as WorkspaceForSubscriptionService;
  const baselinePhase = (overrides.overrideBaseline ?? {
    isBound: jest.fn().mockReturnValue(true),
    get: jest.fn().mockReturnValue({ isClosed: res(false), ...(overrides.baselinePhase as object) }),
  }) as unknown as SeatBaselinePhaseHook;
  const auditRecord = jest
    .fn<ReturnType<AuditApi['record']>, Parameters<AuditApi['record']>>()
    .mockResolvedValue(undefined);
  const audit = { record: auditRecord, ...(overrides.audit as object) } as unknown as AuditApi;
  const service = new SubscriptionLineService(
    lines,
    seatLedger,
    plans,
    workspaces,
    baselinePhase,
    occupancy,
    audit,
    runner,
  );
  return { service, insert, update, recordPriceChange, openLines, auditRecord, order };
}

export { actor, updatedAt, res, k2Plan, makePeriod, makeLine, makeSut };
