import type { TermKind } from '../../../core/term-limit';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  AccessRequestHoldsOtherPlanError,
  AccessRequestOtherPlanRequestOpenError,
  AccessRequestSwitchSourceBusyError,
  AccessRequestSwitchSourceInvalidError,
} from '../access-request/access-request.errors';
import type { Assessment } from '../access-request/request-facts.service';
import type { AccessRequestService, ItemCheck, TicketPartyCheck } from '../request-intake/access-request.service';
import type { RequestLimitsRepo } from '../request-limits/request-limits.repo';
import { RequestLimitsService } from '../request-limits/request-limits.service';
import { RequestTicketPrecheckService } from './request-ticket-precheck.service';

const EMP = '00000000-0000-4000-8000-0000000000e1';
const ORG = '00000000-0000-4000-8000-0000000000o1';
const DEP = '00000000-0000-4000-8000-0000000000d1';
const CC = '00000000-0000-4000-8000-0000000000c1';
const TEAM = '00000000-0000-4000-8000-000000000001';
const PLUS = '00000000-0000-4000-8000-000000000002';
const P3 = '00000000-0000-4000-8000-000000000003';
const P4 = '00000000-0000-4000-8000-000000000004';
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

function okCheck(planId: string, applicationId: string): ItemCheck {
  const assessed = {
    unit: party.facts.unit,
    policy: { version: 2, branch: 'PAID_IN_CATALOG', chain: ['NEED', 'SPEND_APPROVAL'], slaWorkingDays: 2 },
    pricing: { status: 'PRICED' },
    routing: { decision: { outcome: 'ASSIGNED', row: 1, role: 'MANAGER', assigneeEmployeeId: 'h1' } },
    term: { start: '2026-06-01', months: 6, end: '2026-11-30', cutAt: null, startedMonths: 6 },
    target: { provisioningType: 'K2' as TermKind, applicationId },
    heldAccess: null,
    graceHold: null,
    termRefusal: null,
    contractEndDate: null,
  } as unknown as Assessment;
  return { ok: true, facts: { body: { planId, businessReason: 'Need', termMonths: 6 }, assessed } };
}

function build(checkMap: Record<string, ItemCheck>) {
  const checkItemWithin = jest.fn(
    (_tx: DbTx, _a: AuthenticatedPrincipal, _p: TicketPartyCheck, item: { planId: string }) =>
      Promise.resolve(checkMap[item.planId] ?? okCheck(item.planId, `app-${item.planId}`)),
  );
  const limits = new RequestLimitsService(
    {
      openNewRequestsOf: jest.fn().mockResolvedValue(new Map([[EMP, []]])),
      sentNewRequestsOf: jest.fn().mockResolvedValue(new Map([[EMP, 0]])),
    } as unknown as RequestLimitsRepo,
    {} as unknown as OperatingParametersApi,
    {
      getOrganization: jest.fn().mockResolvedValue({ id: ORG, timeZone: 'Asia/Ho_Chi_Minh' }),
    } as unknown as OrganizationReadApi,
  );
  return new RequestTicketPrecheckService({ checkItemWithin } as unknown as AccessRequestService, limits);
}

describe('RequestTicketPrecheckService — plan-switch (T4)', () => {
  it('AC-12: refuses the second item of the same application (K1/K2) with DUPLICATE_APPLICATION_IN_TICKET', async () => {
    const service = build({
      [TEAM]: okCheck(TEAM, 'app-chatgpt'),
      [PLUS]: okCheck(PLUS, 'app-chatgpt'),
    });

    const result = await service.precheck(
      tx,
      actor,
      party,
      [
        { planId: TEAM, businessReason: 'Team' },
        { planId: PLUS, businessReason: 'Plus' },
      ],
      { weeklyLimit: 10 },
    );

    expect(result.refusals).toEqual([
      { position: 2, planId: PLUS, reason: 'DUPLICATE_APPLICATION_IN_TICKET', duplicateOfPosition: 1 },
    ]);
  });

  it('maps all four GH-4 item refusal errors in ticket precheck', async () => {
    const service = build({
      [TEAM]: { ok: false, error: new AccessRequestHoldsOtherPlanError([]) },
      [PLUS]: { ok: false, error: new AccessRequestOtherPlanRequestOpenError(OPEN_REQ, P3) },
      [P3]: { ok: false, error: new AccessRequestSwitchSourceInvalidError('NOT_HELD') },
      [P4]: { ok: false, error: new AccessRequestSwitchSourceBusyError('RENEWAL_OPEN', OPEN_REQ) },
    });

    const result = await service.precheck(
      tx,
      actor,
      party,
      [
        { planId: TEAM, businessReason: 'A' },
        { planId: PLUS, businessReason: 'B' },
        { planId: P3, businessReason: 'C' },
        { planId: P4, businessReason: 'D' },
      ],
      { weeklyLimit: 10 },
    );

    expect(result.refusals).toEqual([
      { position: 1, planId: TEAM, reason: 'HOLDS_OTHER_PLAN' },
      { position: 2, planId: PLUS, reason: 'OTHER_PLAN_REQUEST_OPEN', openRequestId: OPEN_REQ },
      { position: 3, planId: P3, reason: 'SWITCH_SOURCE_INVALID', details: { reason: 'NOT_HELD' } },
      { position: 4, planId: P4, reason: 'SWITCH_SOURCE_BUSY', openRequestId: OPEN_REQ },
    ]);
  });
});
