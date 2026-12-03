import type { TermKind } from '../../../core/term-limit';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  AccessRequestAlreadyHoldsAccessError,
  AccessRequestApplicationRetiredError,
  AccessRequestHoldsOtherPlanError,
  AccessRequestNoDepartmentError,
  AccessRequestNotPriceableError,
  AccessRequestOtherPlanRequestOpenError,
  AccessRequestPlanBoundToDeviceError,
  AccessRequestPlanNotFoundError,
  AccessRequestSwitchSourceBusyError,
  AccessRequestSwitchSourceInvalidError,
  AccessRequestTermRefusedError,
} from '../access-request/access-request.errors';
import type { Assessment } from '../access-request/request-facts.service';
import { AccessRequestService, type ItemCheck, type TicketPartyCheck } from '../request-intake/access-request.service';
import type { RequestLimitsRepo } from '../request-limits/request-limits.repo';
import type { OpenNewRequest } from '../request-limits/request-limits.policy';
import { RequestLimitsService } from '../request-limits/request-limits.service';
import type { TicketSubmitBody } from '../request-ticket/request-ticket.dto';
import type { TicketItemRefusal } from '../request-ticket/request-ticket.types';
import { RequestTicketPrecheckService } from './request-ticket-precheck.service';

const EMP = '00000000-0000-4000-8000-0000000000e1';
const ORG = '00000000-0000-4000-8000-0000000000o1';
const DEP = '00000000-0000-4000-8000-0000000000d1';
const CC = '00000000-0000-4000-8000-0000000000c1';
const FIGMA = '00000000-0000-4000-8000-000000000001';
const MIRO = '00000000-0000-4000-8000-000000000002';
const NOTION = '00000000-0000-4000-8000-000000000003';
const K5_PLAN = '00000000-0000-4000-8000-000000000005';
const DEVICE_PLAN = '00000000-0000-4000-8000-000000000006';
const K1_ANNUAL = '00000000-0000-4000-8000-000000000007';
const FIGMA_MONTHLY = '00000000-0000-4000-8000-000000000008';
const OPEN_REQ = '00000000-0000-4000-8000-000000000099';

const actor: AuthenticatedPrincipal = {
  subject: EMP,
  appUserId: EMP,
  sessionId: 'sess-1',
  employeeId: EMP,
  directRoles: ['EMPLOYEE'],
  roles: ['EMPLOYEE'],
};
const tx = {} as DbTx;
const party: TicketPartyCheck = {
  organizationId: ORG,
  now: new Date('2026-06-01T08:00:00.000Z'),
  settings: { slaWorkingDays: 2 },
  mode: 'TICKET',
  facts: { today: '2026-06-01', unit: { departmentId: DEP, costCenter: { id: CC, code: 'CC-1', status: 'ACTIVE' } } },
};

function okCheck(
  planId: string,
  options: { branch?: 'PAID_IN_CATALOG' | 'INTERNAL_FREE'; grace?: boolean; applicationId?: string } = {},
): ItemCheck {
  const assessed = {
    unit: party.facts.unit,
    policy: {
      version: 2,
      branch: options.branch ?? 'PAID_IN_CATALOG',
      chain: ['NEED', 'SPEND_APPROVAL', 'IT_EXECUTION'],
      slaWorkingDays: 2,
    },
    pricing: { status: 'PRICED' },
    routing: { decision: { outcome: 'ASSIGNED', row: 1, role: 'MANAGER', assigneeEmployeeId: 'h1' } },
    term: { start: '2026-06-01', months: 6, end: '2026-11-30', cutAt: null, startedMonths: 6 },
    target: { provisioningType: 'K2' as TermKind, applicationId: options.applicationId ?? `app-${planId}` },
    heldAccess: null,
    graceHold: options.grace ? { transferId: 'tr-1', assignmentId: 'seat-old' } : null,
    termRefusal: null,
    contractEndDate: null,
  } as unknown as Assessment;
  return { ok: true, facts: { body: { planId, businessReason: 'Need for work', termMonths: 6 }, assessed } };
}

function build(overrides: {
  checkMap?: Record<string, ItemCheck | Error>;
  openNew?: OpenNewRequest[];
  openIncludingExempt?: OpenNewRequest[];
  sentThisWeek?: number;
  weeklyLimit?: number;
}) {
  const checkItemWithin = jest.fn(
    (_tx: DbTx, _a: AuthenticatedPrincipal, _p: TicketPartyCheck, item: { planId: string }) => {
      const found = overrides.checkMap?.[item.planId];
      if (found instanceof Error) return Promise.reject(found);
      return Promise.resolve(found ?? okCheck(item.planId));
    },
  );
  const openNewRequestsOf = jest.fn((_tx: DbTx, _ids: readonly string[], opts?: { includeExempt?: boolean }) => {
    const list = opts?.includeExempt
      ? (overrides.openIncludingExempt ?? overrides.openNew ?? [])
      : (overrides.openNew ?? []);
    return Promise.resolve(new Map([[EMP, list]]));
  });
  const sentNewRequestsOf = jest.fn().mockResolvedValue(new Map([[EMP, overrides.sentThisWeek ?? 0]]));
  const getOrganization = jest.fn().mockResolvedValue({ id: ORG, timeZone: 'Asia/Ho_Chi_Minh' });

  const limits = new RequestLimitsService(
    { openNewRequestsOf, sentNewRequestsOf } as unknown as RequestLimitsRepo,
    {} as unknown as OperatingParametersApi,
    { getOrganization } as unknown as OrganizationReadApi,
  );
  const service = new RequestTicketPrecheckService({ checkItemWithin } as unknown as AccessRequestService, limits);
  return { service, checkItemWithin, openNewRequestsOf, sentNewRequestsOf };
}

describe('RequestTicketPrecheckService (item refusals and priority)', () => {
  it.each<{
    caseId: string;
    items: TicketSubmitBody['items'];
    sentThisWeek?: number;
    weeklyLimit?: number;
    openNew?: OpenNewRequest[];
    checkMap?: Record<string, ItemCheck>;
    expected: TicketItemRefusal[];
  }>([
    {
      caseId: 'A: 3 valid paid items',
      items: [
        { planId: FIGMA, businessReason: 'Design', termMonths: 6 },
        { planId: MIRO, businessReason: 'Board', termMonths: 6 },
        { planId: NOTION, businessReason: 'Docs', termMonths: 6 },
      ],
      expected: [],
    },
    {
      caseId: 'D: internal K5 item refused with NOT_PAID_IN_CATALOG',
      items: [
        { planId: FIGMA, businessReason: 'Design', termMonths: 6 },
        { planId: K5_PLAN, businessReason: 'Internal' },
      ],
      checkMap: { [K5_PLAN]: okCheck(K5_PLAN, { branch: 'INTERNAL_FREE' }) },
      expected: [{ position: 2, planId: K5_PLAN, reason: 'NOT_PAID_IN_CATALOG' }],
    },
    {
      caseId: 'E: duplicate planId in ticket',
      items: [
        { planId: FIGMA, businessReason: 'First', termMonths: 6 },
        { planId: FIGMA, businessReason: 'Second', termMonths: 6 },
      ],
      expected: [{ position: 2, planId: FIGMA, reason: 'DUPLICATE_IN_TICKET', duplicateOfPosition: 1 }],
    },
    {
      caseId: 'F/O: distinct plans (same app or annual+monthly L-1) both accepted',
      items: [
        { planId: FIGMA, businessReason: 'Annual', termMonths: 12 },
        { planId: FIGMA_MONTHLY, businessReason: 'Monthly', termMonths: 3 },
      ],
      expected: [],
    },
    {
      caseId: 'G: held seat refused with HAS_ACCESS without blocking other valid items',
      items: [
        { planId: MIRO, businessReason: 'Board', termMonths: 6 },
        { planId: NOTION, businessReason: 'Docs', termMonths: 6 },
        { planId: FIGMA, businessReason: 'Already held', termMonths: 6 },
      ],
      sentThisWeek: 8,
      weeklyLimit: 10,
      checkMap: {
        [FIGMA]: {
          ok: false,
          error: new AccessRequestAlreadyHoldsAccessError({
            assignmentId: 'seat-1',
            effectiveFrom: '2026-01-01',
            validUntil: null,
          }),
        },
      },
      expected: [{ position: 3, planId: FIGMA, reason: 'HAS_ACCESS' }],
    },
    {
      caseId: 'H: weekly limit reached at position 2 carries resetsOn',
      items: [
        { planId: MIRO, businessReason: 'Board', termMonths: 6 },
        { planId: NOTION, businessReason: 'Docs', termMonths: 6 },
      ],
      sentThisWeek: 9,
      weeklyLimit: 10,
      expected: [{ position: 2, planId: NOTION, reason: 'OPEN_LIMIT_REACHED', resetsOn: '2026-06-08' }],
    },
    {
      caseId: 'I: existing open request refused with HAS_OPEN_REQUEST and openRequestId',
      items: [
        { planId: MIRO, businessReason: 'Board', termMonths: 6 },
        { planId: NOTION, businessReason: 'Docs', termMonths: 6 },
      ],
      openNew: [{ requestId: OPEN_REQ, planId: MIRO }],
      expected: [{ position: 1, planId: MIRO, reason: 'HAS_OPEN_REQUEST', openRequestId: OPEN_REQ }],
    },
    {
      caseId: 'M: device-bound plan refused with PLAN_BOUND_TO_DEVICE',
      items: [
        { planId: FIGMA, businessReason: 'Design', termMonths: 6 },
        { planId: DEVICE_PLAN, businessReason: 'Device' },
      ],
      checkMap: { [DEVICE_PLAN]: { ok: false, error: new AccessRequestPlanBoundToDeviceError() } },
      expected: [{ position: 2, planId: DEVICE_PLAN, reason: 'PLAN_BOUND_TO_DEVICE' }],
    },
    {
      caseId: 'N: K1 annual term fixed refused with K1_ANNUAL_TERM_FIXED',
      items: [
        { planId: FIGMA, businessReason: 'Design', termMonths: 6 },
        { planId: K1_ANNUAL, businessReason: 'Annual', termMonths: 6 },
      ],
      checkMap: {
        [K1_ANNUAL]: { ok: false, error: new AccessRequestTermRefusedError('K1_ANNUAL_TERM_FIXED', null, 'K1') },
      },
      expected: [{ position: 2, planId: K1_ANNUAL, reason: 'K1_ANNUAL_TERM_FIXED' }],
    },
  ])('case $caseId', async ({ items, sentThisWeek, weeklyLimit, openNew, checkMap, expected }) => {
    const { service } = build({ checkMap, openNew, sentThisWeek, weeklyLimit });
    const result = await service.precheck(tx, actor, party, items, { weeklyLimit: weeklyLimit ?? 10 });

    expect(result.refusals).toEqual(expected);
    if (expected.length === 0) {
      expect(result.accepted.map((entry) => entry.position)).toEqual(items.map((_, index) => index + 1));
    }
  });

  // Term refusal metadata (contract end date and max months) is forwarded cleanly on precheck refusal.
  it('preserves term details for TERM_CONTRACT_ENDED, K1_ANNUAL_CONTRACT_TOO_SHORT, and TERM_MONTHS_OUT_OF_RANGE', async () => {
    const { service } = build({
      checkMap: {
        [FIGMA]: { ok: false, error: new AccessRequestTermRefusedError('TERM_CONTRACT_ENDED', '2026-05-31', 'K2') },
        [MIRO]: {
          ok: false,
          error: new AccessRequestTermRefusedError('K1_ANNUAL_CONTRACT_TOO_SHORT', '2027-01-31', 'K1'),
        },
        [NOTION]: { ok: false, error: new AccessRequestTermRefusedError('TERM_MONTHS_OUT_OF_RANGE', null, 'K1') },
      },
    });
    const result = await service.precheck(
      tx,
      actor,
      party,
      [
        { planId: FIGMA, businessReason: 'A', termMonths: 3 },
        { planId: MIRO, businessReason: 'B', termMonths: 12 },
        { planId: NOTION, businessReason: 'C', termMonths: 11 },
      ],
      { weeklyLimit: 10 },
    );

    expect(result.refusals).toEqual([
      { position: 1, planId: FIGMA, reason: 'TERM_CONTRACT_ENDED', contractEndDate: '2026-05-31' },
      { position: 2, planId: MIRO, reason: 'K1_ANNUAL_CONTRACT_TOO_SHORT', contractEndDate: '2027-01-31' },
      { position: 3, planId: NOTION, reason: 'TERM_MONTHS_OUT_OF_RANGE', maxMonths: 9, provisioningType: 'K1' },
    ]);
  });

  it.each<{ error: Error; reason: TicketItemRefusal['reason'] }>([
    { error: new AccessRequestPlanNotFoundError(), reason: 'PLAN_NOT_FOUND' },
    { error: new AccessRequestApplicationRetiredError(), reason: 'APPLICATION_RETIRED' },
    { error: new AccessRequestNotPriceableError(), reason: 'NOT_PRICEABLE' },
    { error: new AccessRequestTermRefusedError('TERM_REQUIRED'), reason: 'TERM_REQUIRED' },
    { error: new AccessRequestTermRefusedError('TERM_NOT_ASKED'), reason: 'TERM_NOT_ASKED' },
    { error: new AccessRequestTermRefusedError('TERM_LONG_TERM_NOT_ALLOWED'), reason: 'TERM_LONG_TERM_NOT_ALLOWED' },
  ])('maps $reason cleanly', async ({ error, reason }) => {
    const { service } = build({ checkMap: { [FIGMA]: { ok: false, error } } });
    const result = await service.precheck(tx, actor, party, [{ planId: FIGMA, businessReason: 'x' }], {
      weeklyLimit: 10,
    });
    expect(result.refusals).toEqual([{ position: 1, planId: FIGMA, reason }]);
  });

  it('skips TRANSFER_GRACE items from GH-2 count while still enforcing GH-1 against exempt open requests', async () => {
    const { service } = build({
      checkMap: {
        [FIGMA]: okCheck(FIGMA, { grace: true }),
        [MIRO]: okCheck(MIRO),
      },
      openIncludingExempt: [{ requestId: OPEN_REQ, planId: FIGMA }],
      sentThisWeek: 10,
      weeklyLimit: 10,
    });
    const result = await service.precheck(
      tx,
      actor,
      party,
      [
        { planId: FIGMA, businessReason: 'Grace' },
        { planId: MIRO, businessReason: 'Over limit' },
      ],
      { weeklyLimit: 10 },
    );

    expect(result.refusals).toEqual([
      { position: 1, planId: FIGMA, reason: 'HAS_OPEN_REQUEST', openRequestId: OPEN_REQ },
      { position: 2, planId: MIRO, reason: 'OPEN_LIMIT_REACHED', resetsOn: '2026-06-08' },
    ]);
  });

  it('rethrows non-item errors outside the 6 item refusal classes', async () => {
    const { service } = build({ checkMap: { [FIGMA]: new AccessRequestNoDepartmentError() } });
    await expect(
      service.precheck(tx, actor, party, [{ planId: FIGMA, businessReason: 'x' }], { weeklyLimit: 10 }),
    ).rejects.toBeInstanceOf(AccessRequestNoDepartmentError);
  });

  it('keeps refusals sorted by position even when later reasons are added after earlier items', async () => {
    const { service } = build({
      checkMap: {
        [DEVICE_PLAN]: { ok: false, error: new AccessRequestPlanBoundToDeviceError() },
      },
      openNew: [{ requestId: OPEN_REQ, planId: FIGMA }],
      sentThisWeek: 9,
      weeklyLimit: 10,
    });
    const result = await service.precheck(
      tx,
      actor,
      party,
      [
        { planId: FIGMA, businessReason: 'Open req' },
        { planId: MIRO, businessReason: 'Valid #1' },
        { planId: DEVICE_PLAN, businessReason: 'Device' },
        { planId: NOTION, businessReason: 'Exceeds limit' },
      ],
      { weeklyLimit: 10 },
    );

    expect(result.refusals.map((refusal) => [refusal.position, refusal.reason])).toEqual([
      [1, 'HAS_OPEN_REQUEST'],
      [3, 'PLAN_BOUND_TO_DEVICE'],
      [4, 'OPEN_LIMIT_REACHED'],
    ]);
  });

  it('does not load exempt open requests when an item fails checkItemWithin (facts === null) and no item has graceHold', async () => {
    const { service, openNewRequestsOf } = build({
      checkMap: {
        [DEVICE_PLAN]: { ok: false, error: new AccessRequestPlanBoundToDeviceError() },
      },
    });

    const result = await service.precheck(
      tx,
      actor,
      party,
      [
        { planId: DEVICE_PLAN, businessReason: 'Device' },
        { planId: FIGMA, businessReason: 'Design' },
      ],
      { weeklyLimit: 10 },
    );

    expect(result.refusals).toEqual([{ position: 1, planId: DEVICE_PLAN, reason: 'PLAN_BOUND_TO_DEVICE' }]);
    expect(openNewRequestsOf).toHaveBeenCalledTimes(1);
    expect(openNewRequestsOf).toHaveBeenCalledWith(tx, [EMP]);
  });

  it('AC-12: refuses the second item of the same application (K1/K2) with DUPLICATE_APPLICATION_IN_TICKET', async () => {
    const { service } = build({
      checkMap: {
        [FIGMA]: okCheck(FIGMA, { applicationId: 'app-chatgpt' }),
        [MIRO]: okCheck(MIRO, { applicationId: 'app-chatgpt' }),
      },
    });

    const result = await service.precheck(
      tx,
      actor,
      party,
      [
        { planId: FIGMA, businessReason: 'Team' },
        { planId: MIRO, businessReason: 'Plus' },
      ],
      { weeklyLimit: 10 },
    );

    expect(result.refusals).toEqual([
      { position: 2, planId: MIRO, reason: 'DUPLICATE_APPLICATION_IN_TICKET', duplicateOfPosition: 1 },
    ]);
  });

  it('maps all four GH-4 item refusal errors in ticket precheck', async () => {
    const { service } = build({
      checkMap: {
        [FIGMA]: { ok: false, error: new AccessRequestHoldsOtherPlanError([]) },
        [MIRO]: { ok: false, error: new AccessRequestOtherPlanRequestOpenError(OPEN_REQ, NOTION) },
        [NOTION]: { ok: false, error: new AccessRequestSwitchSourceInvalidError('NOT_HELD') },
        [K1_ANNUAL]: { ok: false, error: new AccessRequestSwitchSourceBusyError('RENEWAL_OPEN', OPEN_REQ) },
      },
    });

    const result = await service.precheck(
      tx,
      actor,
      party,
      [
        { planId: FIGMA, businessReason: 'A' },
        { planId: MIRO, businessReason: 'B' },
        { planId: NOTION, businessReason: 'C' },
        { planId: K1_ANNUAL, businessReason: 'D' },
      ],
      { weeklyLimit: 10 },
    );

    expect(result.refusals).toEqual([
      { position: 1, planId: FIGMA, reason: 'HOLDS_OTHER_PLAN' },
      { position: 2, planId: MIRO, reason: 'OTHER_PLAN_REQUEST_OPEN', openRequestId: OPEN_REQ },
      { position: 3, planId: NOTION, reason: 'SWITCH_SOURCE_INVALID' },
      { position: 4, planId: K1_ANNUAL, reason: 'SWITCH_SOURCE_BUSY', openRequestId: OPEN_REQ },
    ]);
  });
});
