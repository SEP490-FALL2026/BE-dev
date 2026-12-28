import type { GrantedSeatOfRequest } from '../../src/modules/licensing/public/licensing-open-grants.types';
import {
  YearStartCommitmentsBatchService,
  type YearStartPassContext,
} from '../../src/modules/requests/year-start-commitments/year-start-commitments-batch.service';
import type { YearStartCandidate } from '../../src/modules/requests/year-start-commitments/year-start-commitments.repo';

const tx = { tx: true };
const PASS: YearStartPassContext = { organizationId: 'org-1', year: 2027, now: new Date(), today: '2027-01-05' };
/** 1 000 000 VND a month, the plan of every request unless a test says otherwise. */
const vnd = (monthly: bigint) => ({
  kind: 'RECURRING',
  unitPrice: { amountMinor: monthly, currency: 'VND' },
  monthlyPriceMinor: monthly,
  billingCycle: 'MONTHLY',
});
const VND_PRICE = vnd(1_000_000n);

const candidate = (patch: Partial<YearStartCandidate> & { id: string }): YearStartCandidate => ({
  type: 'GRANT',
  state: 'COMPLETED',
  planId: 'plan-1',
  departmentId: 'dep-request',
  expectedEndDate: null,
  termMonths: null,
  budgetYear: 2026,
  nextYearAmountMinor: null,
  amountCurrency: 'VND',
  unitPriceMinor: null,
  billingCycle: null,
  ...patch,
});
const heldSeat = (patch: Partial<GrantedSeatOfRequest> & { requestId: string }): GrantedSeatOfRequest => ({
  rootAssignmentId: `root-${patch.requestId}`,
  rootValidFrom: '2026-11-01',
  laterAssignmentIds: [],
  assignmentId: `root-${patch.requestId}`,
  employeeId: 'e-1',
  planId: 'plan-1',
  owningDepartmentId: 'dep-request',
  expectedEndDate: null,
  validUntil: null,
  ...patch,
});

/** The batch over stand-ins (requests, seats along the chains, price, Cost Centers); nothing is converted (`QĐ-111an`). */
function setup(input: {
  candidates: YearStartCandidate[];
  seats?: GrantedSeatOfRequest[];
  renewals?: { requestId: string; assignmentId: string }[];
  renewalsThatBegan?: Map<string, { requestId: string; previousExpectedEndDate: string }>;
  price?: object | null;
  /** The seats nobody holds yet, by request, and what the approval kept of each person of a group, by request and person. */
  unclaimed?: Map<string, { expectedEndDate: string | null; employeeId: string | null }[]>;
  kept?: Map<string, Map<string, bigint>>;
}) {
  const repo = {
    lockBatch: jest.fn().mockResolvedValue(input.candidates),
    unclaimedSeats: jest.fn().mockResolvedValue(input.unclaimed ?? new Map()),
    keptNextYearOfLines: jest.fn().mockResolvedValue(input.kept ?? new Map()),
    foreignKeptNextYearOfLines: jest.fn().mockResolvedValue([]),
    renewalSuccessors: jest.fn().mockResolvedValue(input.renewals ?? []),
    renewalsThatBegan: jest.fn().mockResolvedValue(input.renewalsThatBegan ?? new Map()),
    confirmedInvoiceIdsByRequests: jest.fn().mockResolvedValue(new Map()),
  };
  const budgets = {
    listRequestsHoldingYear: jest.fn().mockResolvedValue(new Set()),
    yearStartFlagsOf: jest.fn().mockResolvedValue(new Map()),
    holdYearStart: jest.fn((_tx: unknown, hold: { items: { requestId: string; costCenterId: string }[] }) =>
      Promise.resolve({
        created: hold.items.map((item) => ({ ...item, commitmentId: `c-${item.requestId}`, attachedVersionId: null })),
        alreadyHeld: [],
        refused: [],
      }),
    ),
  };
  const catalog = {
    getPlanRevocationInfo: jest.fn().mockResolvedValue([{ planId: 'plan-1', provisioningType: 'K2' }]),
    findPlanSeatTargets: jest.fn().mockResolvedValue([]),
    getPlanPrice: jest.fn().mockResolvedValue(input.price === undefined ? VND_PRICE : input.price),
  };
  const grants = { listHeldSeatsOfRequests: jest.fn().mockResolvedValue(input.seats ?? []) };
  const organization = {
    getUnitCostCenterIds: jest.fn((ids: string[]) => Promise.resolve(new Map(ids.map((id) => [id, `cc-${id}`])))),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new YearStartCommitmentsBatchService(
    repo as never,
    budgets as never,
    catalog as never,
    grants as never,
    organization as never,
    audit as never,
    { confirmedCrossCheckRequests: jest.fn().mockResolvedValue(new Set()) } as never,
    noSettledNextYear,
  );
  const held = () => (budgets.holdYearStart.mock.calls[0]?.[1] as { items: object[] } | undefined)?.items ?? [];
  const skipped = () =>
    audit.record.mock.calls.map(
      (call: unknown[]) => (call[1] as { after: { requestId: string; reason: string } }).after,
    );

  return { service, repo, budgets, catalog, grants, organization, held, skipped };
}

/** What the approval of a request for a group kept of the year for each person: `{ person: amount }`. */
const keptBy = (requestId: string, amounts: Record<string, bigint>) =>
  new Map([[requestId, new Map(Object.entries(amounts))]]);

export { tx, PASS, vnd, VND_PRICE, candidate, heldSeat, setup, keptBy };
import type { SettledNextYearService } from '../../src/modules/requests/late-grant/settled-next-year.service';

export const noSettledNextYear = {
  settledOf: () => Promise.resolve({ of: () => null }),
  recordHolds: () => Promise.resolve(),
  heldOf: () => Promise.resolve(new Map()),
} as unknown as SettledNextYearService;
