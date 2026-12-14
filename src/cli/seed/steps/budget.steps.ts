import { dayOffset } from '../demo-dates';
import { as, listAll, summarize, tag, yearOf } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoBudget } from '../fixture/demo-fixture.types';
import { yesChecklist } from './checklist-kit';
import { proposalFile, versionFile } from './budget-files';
import {
  DEFAULT_RESERVE_PERCENT,
  baseFor,
  lastClosedMonth,
  nextYearProposedAmount,
  tightBaseFor,
  tightPlanFor,
} from './budget-targets';
import { subscriptionPrimaryPlan } from './catalog.steps';
import { uploadBudgetFile } from './file-kit';
import { financePerson, money } from './finance-kit';

type Result = { status: StepOutcome['status']; label: string };

interface Row {
  id: string;
  costCenter: { id: string };
  state: string;
  number?: number;
}

type Move = { done: boolean; action: string | null };

interface YearPlanEntry {
  department: string;
  amount: string;
  base: string;
  note?: string;
  reserve?: { percent: number; reason: string };
  /** Target state for the department's year budget. */
  stage: 'APPROVED' | 'PROPOSAL_SUBMITTED' | 'DRAFT' | 'SENT' | 'CHANGES_REQUESTED';
  doneDetail: string;
  labelSuffix?: string;
}

const headOf = (ctx: DemoRunContext, department: string): string =>
  ctx.fixture.departments.find((candidate) => candidate.code === department)?.head ?? '';

/** The latest version of a Cost Center in a year (the list runs by number within a Cost Center), or none. */
async function latestVersion(ctx: DemoRunContext, finance: string, costCenterId: string, year: number) {
  const versions = (await listAll<Row>(ctx, finance, `/budget-versions?year=${year}`)).filter(
    (row) => row.costCenter.id === costCenterId,
  );

  return [...versions].sort((a, b) => (b.number ?? 0) - (a.number ?? 0))[0];
}

async function act(ctx: DemoRunContext, action: string, write: () => Promise<unknown>): Promise<Move> {
  if (ctx.mode === 'apply') await write();

  return { done: false, action };
}

/** The proposal the head of a department sent for the year, if any. */
async function proposalOf(ctx: DemoRunContext, department: string, costCenterId: string, year: number) {
  const headEmail = await as(ctx, headOf(ctx, department));
  const proposals = (await listAll<Row>(ctx, headEmail, `/budget-proposals?year=${year}`)).filter(
    (row) => row.costCenter.id === costCenterId,
  );

  return { proposal: proposals[0], headEmail };
}

/** Sends one department budget proposal (`BM-10`) after uploading its workbook. */
async function propose(
  ctx: DemoRunContext,
  plan: { department: string; amount: string; note?: string },
  to: { headEmail: string; year: number },
) {
  const file = await uploadBudgetFile(
    ctx,
    to.headEmail,
    '/budget-proposals/attachments',
    await proposalFile(ctx, to.headEmail, plan, to.year),
  );

  return ctx.api.call(to.headEmail, 'POST', '/budget-proposals', {
    year: to.year,
    requestedAmount: money(plan.amount),
    ...(plan.note ? { note: plan.note } : {}),
    attachmentIds: [file],
    formAttachmentId: file,
  });
}

/** Finance sends a draft version to the spending approver; a version is sent with at least one file of its own. */
async function sendVersion(ctx: DemoRunContext, finance: string, versionId: string, label: string): Promise<unknown> {
  const files = await listAll<{ id: string }>(ctx, finance, `/budget-versions/${versionId}/attachments`);
  if (files.length === 0) {
    const file = await versionFile(ctx, finance, versionId, `phien-ban-${label}.xlsx`);
    await uploadBudgetFile(ctx, finance, `/budget-versions/${versionId}/attachments`, file);
  }

  return ctx.api.call(finance, 'POST', `/budget-versions/${versionId}/submission`);
}

/** The spending approver approves a sent version with the checklist of step 4.7 all Yes. */
async function approve(ctx: DemoRunContext, versionId: string) {
  const approver = await as(ctx, ctx.fixture.approvalRoles.SPENDING_APPROVER);

  return ctx.api.call(approver, 'POST', `/budget-versions/${versionId}/decision`, {
    decision: 'APPROVE',
    checklist: await yesChecklist(ctx, approver, '4.7'),
  });
}

/** The spending approver returns a sent version so Finance revises it (`CHANGES_REQUESTED`). */
async function returnVersion(ctx: DemoRunContext, versionId: string, label: string) {
  const approver = await as(ctx, ctx.fixture.approvalRoles.SPENDING_APPROVER);

  return ctx.api.call(approver, 'POST', `/budget-versions/${versionId}/decision`, {
    decision: 'RETURN',
    reason: `${tag(ctx, label)} Đề nghị bổ sung chi tiết phân bổ dự phòng 10% trước khi phê duyệt.`,
    checklist: await yesChecklist(ctx, approver, '4.7'),
  });
}

/** Finance issues an approved version with the code of its mail (budget-review-v2 R5): it is the current budget from this moment. */
async function issue(ctx: DemoRunContext, versionId: string) {
  if (!ctx.accounts.readConfirmationCode) {
    throw new Error('DemoAccountsPort.readConfirmationCode is required to issue a budget version.');
  }
  const finance = await as(ctx, financePerson(ctx));
  const versionIds = [versionId];
  const challenge = await ctx.api.call<{ challengeId: string; statement: { version: string } }>(
    finance,
    'POST',
    '/budget-version-issuances/confirmation-challenges',
    { versionIds },
  );

  return ctx.api.call(finance, 'POST', '/budget-version-issuances', {
    versionIds,
    challengeId: challenge.challengeId,
    code: await ctx.accounts.readConfirmationCode(challenge.challengeId),
    statementVersion: challenge.statement.version,
    statementAccepted: true,
  });
}

/**
 * A department with no head sends no `BM-10`: once the cycle is locked Finance builds its version from the baseline (the deadline job writes
 * `BASELINE_NO_HEAD`; the API gives `BASELINE_NO_PROPOSAL`, the same version in every other way, D-14).
 */
async function baselineTurn(ctx: DemoRunContext, finance: string, plan: YearPlanEntry, year: number): Promise<Move> {
  const costCenterId = ctx.ids.costCenters.get(plan.department) ?? '';
  const version = await latestVersion(ctx, finance, costCenterId, year);
  if (version)
    return versionTurn(ctx, { finance, label: `${plan.department}-${year}`, plan, year }, version, plan.stage);

  return act(ctx, 'Finance lập phiên bản từ baseline', () =>
    ctx.api.call(finance, 'POST', '/budget-versions', {
      source: 'BASELINE',
      costCenterId,
      year,
      base: money(plan.base),
    }),
  );
}

/** Creates proposal and draft version while the cycle is open, stopping as soon as a version (or target proposal) exists. */
async function prepareTurn(ctx: DemoRunContext, finance: string, plan: YearPlanEntry, year: number): Promise<Move> {
  const costCenterId = ctx.ids.costCenters.get(plan.department) ?? '';
  const version = await latestVersion(ctx, finance, costCenterId, year);
  if (version) return { done: true, action: null };
  const { proposal, headEmail } = await proposalOf(ctx, plan.department, costCenterId, year);
  if (!proposal) return act(ctx, 'trưởng phòng gửi BM-10', () => propose(ctx, plan, { headEmail, year }));
  if (plan.stage === 'PROPOSAL_SUBMITTED') return { done: true, action: null };
  if (proposal.state !== 'SUBMITTED') return { done: false, action: null };

  // The reserve is typed as an amount (budget-lite H1): the share the plan fixes (tight or lit), else the fixture's own, else the seed's.
  const share = plan.reserve ?? ctx.fixture.budgets.find((entry) => entry.department === plan.department)?.reserve;
  const reserve = Math.round((Number(plan.base) * (share?.percent ?? DEFAULT_RESERVE_PERCENT)) / 100);

  return act(ctx, 'Finance lập phiên bản', () =>
    ctx.api.call(finance, 'POST', '/budget-versions', {
      proposalId: proposal.id,
      base: money(plan.base),
      reserve: money(String(reserve)),
      ...(share ? { reserveReason: `${tag(ctx, 'RESERVE')} ${share.reason}` } : {}),
    }),
  );
}

async function changesRequestedTurn(
  ctx: DemoRunContext,
  by: { finance: string; label: string },
  version: Row,
): Promise<Move> {
  if (version.state === 'DRAFT') {
    return act(ctx, 'Finance gửi phiên bản', () => sendVersion(ctx, by.finance, version.id, by.label));
  }
  if (version.state === 'SENT') {
    return act(ctx, 'Người duyệt chi trả về phiên bản', () => returnVersion(ctx, version.id, by.label));
  }
  return { done: version.state === 'CHANGES_REQUESTED', action: null };
}

/** The next move of a version that exists, towards `stage`. */
async function versionTurn(
  ctx: DemoRunContext,
  by: { finance: string; label: string; plan: YearPlanEntry; year: number },
  version: Row,
  stage: YearPlanEntry['stage'],
): Promise<Move> {
  if (stage === 'DRAFT') return { done: version.state === 'DRAFT', action: null };
  if (stage === 'CHANGES_REQUESTED') return changesRequestedTurn(ctx, by, version);
  if (version.state === 'DRAFT') {
    return act(ctx, 'Finance gửi phiên bản', () => sendVersion(ctx, by.finance, version.id, by.label));
  }
  if (version.state === 'SENT') {
    return stage === 'SENT'
      ? { done: true, action: null }
      : act(ctx, 'Người duyệt chi duyệt phiên bản', () => approve(ctx, version.id));
  }
  // A move of its own, so that a run that stopped between the decision and the issuing still gets there.
  if (version.state === 'APPROVED_AWAITING_ISSUE' && stage === 'APPROVED') {
    return act(ctx, 'Finance ban hành phiên bản', () => issue(ctx, version.id));
  }
  const reached = stage === 'PROPOSAL_SUBMITTED' || version.state === 'APPROVED';

  return { done: reached, action: null };
}

/** Advances an entry once phase 1/2 have handled proposal, draft creation, and locked-window version submission. */
async function turn(ctx: DemoRunContext, finance: string, plan: YearPlanEntry, year: number): Promise<Move> {
  const costCenterId = ctx.ids.costCenters.get(plan.department) ?? '';
  const version = await latestVersion(ctx, finance, costCenterId, year);
  const label = `${plan.department}-${year}`;
  if (version) return versionTurn(ctx, { finance, label, plan, year }, version, plan.stage);

  return prepareTurn(ctx, finance, plan, year);
}

async function walk(
  ctx: DemoRunContext,
  next: () => Promise<Move>,
  done: string,
): Promise<{ status: StepOutcome['status']; detail: string }> {
  let moved = false;
  for (let turns = 0; turns < 8; turns++) {
    const move = await next();
    if (move.done) return { status: moved ? 'done' : 'present', detail: done };
    if (move.action === null) return { status: 'conflict', detail: 'chuỗi ngân sách đã đi hướng khác' };
    if (ctx.mode === 'plan') return { status: 'planned', detail: `bước kế tiếp: ${move.action}` };
    moved = true;
  }

  return { status: 'conflict', detail: 'chuỗi ngân sách không tới được trạng thái cần' };
}

async function collectDrafts(
  ctx: DemoRunContext,
  finance: string,
  entries: readonly YearPlanEntry[],
  year: number,
): Promise<{ entry: YearPlanEntry; versionId: string }[]> {
  const versions = await listAll<Row>(ctx, finance, `/budget-versions?year=${year}`);
  const drafts: { entry: YearPlanEntry; versionId: string }[] = [];
  for (const entry of entries) {
    if (STOPS_AT_DRAFT.has(entry.stage)) continue;
    const ccId = ctx.ids.costCenters.get(entry.department) ?? '';
    const latest = versions
      .filter((row) => row.costCenter.id === ccId)
      .sort((a, b) => (b.number ?? 0) - (a.number ?? 0))[0];
    if (latest?.state === 'DRAFT') drafts.push({ entry, versionId: latest.id });
  }

  return drafts;
}

/**
 * Sends the drafts of the year to the spending approver, which only a locked cycle takes (`QĐ-111z`). The dataset is made on the day its cycles are open, so the
 * seed moves the submission deadline of the cycle to the day before and leaves it there: the cycle stays locked with the versions it holds, as the day after
 * the deadline would have made it. A cycle already locked is left as it is.
 */
async function submitDraftsInLockedCycle(
  ctx: DemoRunContext,
  finance: string,
  drafts: readonly { entry: YearPlanEntry; versionId: string }[],
  year: number,
): Promise<Set<string>> {
  if (drafts.length === 0 || ctx.mode !== 'apply') return new Set();
  const cycle = await ctx.api.call<{ status?: string } | undefined>(finance, 'GET', `/budget-cycles/${year}`);
  if (cycle?.status !== 'LOCKED') await ctx.accounts.lockBudgetCycle(year, dayOffset(ctx.today, -1));
  for (const draft of drafts) {
    await sendVersion(ctx, finance, draft.versionId, `${draft.entry.department}-${year}`);
  }

  return new Set(drafts.map((draft) => draft.entry.department));
}

/** The result of a department that sends no `BM-10`: its version comes from the baseline, which only a locked cycle allows. */
async function headlessResult(
  ctx: DemoRunContext,
  finance: string,
  entry: YearPlanEntry,
  year: number,
): Promise<Result> {
  if (ctx.mode === 'apply') {
    const cycle = await ctx.api.call<{ status?: string } | undefined>(finance, 'GET', `/budget-cycles/${year}`);
    if (cycle?.status !== 'LOCKED') await ctx.accounts.lockBudgetCycle(year, dayOffset(ctx.today, -1));
  }
  const baseline = await walk(ctx, () => baselineTurn(ctx, finance, entry, year), entry.doneDetail);

  return { status: baseline.status, label: `${entry.department} ${year}: ${baseline.detail} (từ baseline)` };
}

const STOPS_AT_PROPOSAL: ReadonlySet<YearPlanEntry['stage']> = new Set(['PROPOSAL_SUBMITTED']);
const STOPS_AT_DRAFT: ReadonlySet<YearPlanEntry['stage']> = new Set(['PROPOSAL_SUBMITTED', 'DRAFT']);

async function runYearPlans(ctx: DemoRunContext, year: number, entries: readonly YearPlanEntry[]): Promise<Result[]> {
  const finance = await as(ctx, financePerson(ctx));
  const prepared = new Map<string, { status: StepOutcome['status']; detail: string }>();
  const headless = (entry: YearPlanEntry): boolean => headOf(ctx, entry.department) === '';
  for (const entry of entries.filter((candidate) => !headless(candidate))) {
    prepared.set(entry.department, await walk(ctx, () => prepareTurn(ctx, finance, entry, year), entry.doneDetail));
  }
  const drafts = await collectDrafts(ctx, finance, entries, year);
  const draftsSent = await submitDraftsInLockedCycle(ctx, finance, drafts, year);
  const results: Result[] = [];
  for (const entry of entries) {
    if (headless(entry)) {
      results.push(await headlessResult(ctx, finance, entry, year));
      continue;
    }
    const first = prepared.get(entry.department)!;
    const outcome =
      first.status === 'planned' || first.status === 'conflict' || STOPS_AT_PROPOSAL.has(entry.stage)
        ? first
        : await walk(ctx, () => turn(ctx, finance, entry, year), entry.doneDetail);
    const movedBefore = first.status === 'done' || draftsSent.has(entry.department);
    const status = outcome.status === 'present' && movedBefore ? 'done' : outcome.status;
    results.push({ status, label: `${entry.department} ${year}: ${outcome.detail}${entry.labelSuffix ?? ''}` });
  }

  return results;
}

/**
 * The base of a department of the year: counted from the day of the seed for the four that carry a light,
 * or the fixture amount for the others.
 */
export function yearPlanOf(
  ctx: DemoRunContext,
  plan: DemoBudget,
): { base: string; label: string; reservePercent?: number } {
  const tightPlan = tightPlanFor(ctx.fixture, plan.department, ctx.today);
  if (plan.tight && !tightPlan)
    throw new Error(`No base gives every Request of ${plan.department} the outcome it names`);
  if (tightPlan) {
    return {
      base: String(tightPlan.base),
      reservePercent: tightPlan.reservePercent,
      label: ` (chặt: dự phòng ${tightPlan.reservePercent}%)`,
    };
  }
  const choice = baseFor(ctx.fixture, plan.department, ctx.today);
  if (!choice) {
    const tight = tightBaseFor(ctx.fixture, plan.department, ctx.today);

    return { base: tight === null ? plan.base : String(tight), label: '' };
  }
  const label = choice.reachable
    ? ` (đèn ${choice.wanted})`
    : ` (đèn ${choice.wanted} chưa đạt được ở ngày này, ra ${choice.light})`;

  return { base: String(choice.base), label };
}

/** The approved budget of the year of every department with a Cost Center and a head, each through its whole chain. */
async function currentYear(ctx: DemoRunContext): Promise<StepOutcome> {
  const year = yearOf(ctx).year;
  const entries: YearPlanEntry[] = ctx.fixture.budgets.map((plan) => {
    const { base, label, reservePercent } = yearPlanOf(ctx, plan);
    const choice = baseFor(ctx.fixture, plan.department, ctx.today);
    const fixed = plan.reserve && choice ? plan.reserve : undefined;
    return {
      ...plan,
      base,
      amount: base,
      reserve:
        reservePercent === undefined
          ? fixed
          : { percent: reservePercent, reason: 'Phòng chặt ngân sách có chủ ý để các Request thử đủ ba kết quả.' },
      stage: 'APPROVED',
      doneDetail: 'ngân sách năm hiện hành đã được duyệt',
      labelSuffix: label,
    };
  });

  const outcome = summarize(await runYearPlans(ctx, year, entries));
  if (ctx.mode === 'apply' && outcome.status !== 'conflict' && ctx.accounts.markClosedSeatMonths) {
    const closedMonth = lastClosedMonth(ctx.today);
    if (closedMonth >= 1) {
      const k2Plans = new Set(
        ctx.fixture.applications.flatMap((app) =>
          app.plans.filter((plan) => plan.provisioningType === 'K2').map((plan) => plan.key),
        ),
      );
      const k2SubscriptionIds = ctx.fixture.subscriptions
        .filter((sub) => k2Plans.has(subscriptionPrimaryPlan(sub)))
        .flatMap((sub) => {
          const id = ctx.ids.subscriptions?.get(sub.key);

          return id ? [id] : [];
        });
      if (k2SubscriptionIds.length > 0) {
        await ctx.accounts.markClosedSeatMonths(year, closedMonth, k2SubscriptionIds);
      }
    }
  }

  return outcome;
}

/**
 * The budget of the next year, left where the demo carries on from (Owner 02/12/2026, Y4): the cycle is open, the heads of ENG, DES and FIN have sent `BM-10` and
 * wait for Finance, no version is made. The seed then locks the cycle (deadline moved to the day before, as `QĐ-111z` makes a cycle locked from the day after its
 * deadline) so Finance can build the versions and send them to the spending approver the same day; the deadline of the day itself would keep the cycle open until
 * tomorrow. ITO has no head and sends none: Finance builds its version from the baseline, which only a locked cycle allows.
 */
async function nextYear(ctx: DemoRunContext): Promise<StepOutcome> {
  const year = yearOf(ctx).year + 1;
  const entries: YearPlanEntry[] = ctx.fixture.nextYear.map((plan) => {
    // Every department computes Y+1 from its baseline seats + reserve buffer (default 10%), never hardcoded (VD-2).
    const amount = plan.fromBaselineSeats
      ? String(nextYearProposedAmount(ctx.fixture, plan.department, plan.reserveBufferPercent ?? 10))
      : plan.requestedAmount;

    return { ...plan, amount, base: plan.fromBaselineSeats ? amount : plan.base, doneDetail: plan.stage };
  });
  const results = await runYearPlans(ctx, year, entries);
  const outcome = summarize(results);
  if (ctx.mode === 'apply' && outcome.status !== 'conflict') {
    const finance = await as(ctx, financePerson(ctx));
    const cycle = await ctx.api.call<{ status?: string } | undefined>(finance, 'GET', `/budget-cycles/${year}`);
    if (cycle?.status !== 'LOCKED') {
      await ctx.accounts.lockBudgetCycle(year, dayOffset(ctx.today, -1));

      return { status: 'done', detail: `${outcome.detail ?? ''}; kỳ ${year} đã khóa` };
    }
  }

  return outcome;
}

export function budgetSteps(): DemoStep[] {
  return [
    {
      key: 'budget.year',
      title:
        'Ngân sách năm hiện hành của mọi phòng có Cost Center và trưởng phòng (BM-10 → Finance → Người duyệt chi → Finance ban hành)',
      needs: [
        'budget.cycles',
        'finance.cost-centers',
        'catalog.plans',
        'catalog.baseline-close',
        'org.heads',
        'org.approval-roles',
      ],
      run: currentYear,
    },
    {
      key: 'budget.next-year',
      title:
        'Ngân sách năm sau: trưởng phòng đã nộp BM-10 chờ Finance (không phiên bản), rồi seed khóa kỳ để Finance lập phiên bản ngay trong ngày',
      needs: ['budget.cycles', 'finance.cost-centers', 'catalog.plans', 'org.heads', 'org.approval-roles'],
      run: nextYear,
    },
  ];
}
