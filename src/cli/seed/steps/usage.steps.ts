import { DemoApiError } from '../demo-api-client';
import { yesChecklist } from './checklist-kit';
import { vendorFileOf } from './vendor-files';
import { dayOffset } from '../demo-dates';
import { as, listAll, summarize } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoGhostDecision, DemoUsageSource } from '../fixture/demo-fixture.types';

type Result = { status: StepOutcome['status']; label: string };

/** The IT Admin who declares the source of an application and imports its reports. */
const importerOf = (ctx: DemoRunContext, spec: DemoUsageSource) => as(ctx, spec.importer);

async function sources(ctx: DemoRunContext): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const spec of ctx.fixture.usageSources) {
    const label = spec.name;
    const admin = await importerOf(ctx, spec);
    const applicationId = ctx.ids.applications.get(spec.application);
    const found = (
      await listAll<{ id: string; name: string }>(ctx, admin, `/usage-sources?applicationId=${applicationId}`)
    ).find((row) => row.name === spec.name);
    if (found) {
      ctx.ids.usageSources.set(spec.key, found.id);
      results.push({ status: 'present', label });
    } else if (ctx.mode === 'plan') results.push({ status: 'planned', label });
    else {
      const file = vendorFileOf(ctx, spec);
      const created = await ctx.api.call<{ id: string }>(admin, 'POST', '/usage-sources', {
        applicationId,
        name: spec.name,
        identifierType: file.identifierType,
        reportShape: file.reportShape,
        template: file.template,
        timeZone: file.timeZone,
        activityDefinition: spec.activityDefinition,
        definitionStrictness: spec.profile === 'CHATGPT_LEADERBOARD' ? 'LOOSE' : 'STRICT',
        evidenceDirection: file.evidenceDirection,
        capabilities: file.capabilities,
      });
      ctx.ids.usageSources.set(spec.key, created.id);
      results.push({ status: 'done', label });
    }
  }

  return summarize(results);
}

interface ImportView {
  id: string;
  sourceId: string;
  status: string;
  previewVersion: number;
  summary: { invalid: number; ambiguous: number; trackingNoticeRequired: boolean };
}

/** Whether a report of the source was confirmed before: found through the Audit Trail of the confirmations, then the import itself. */
async function alreadyImported(ctx: DemoRunContext, admin: string, sourceId: string): Promise<boolean> {
  const events = await listAll<{ resourceId: string }>(
    ctx,
    ctx.superAdminEmail,
    '/audit-events?action=USAGE_IMPORT.CONFIRMED',
  );
  for (const event of events) {
    const view = await ctx.api
      .call<ImportView>(admin, 'GET', `/usage-imports/${event.resourceId}`)
      .catch((error: unknown) => {
        if (error instanceof DemoApiError && (error.status === 403 || error.status === 404)) return null;
        throw error;
      });
    if (view?.sourceId === sourceId) return true;
  }

  return false;
}

async function oneImport(ctx: DemoRunContext, spec: DemoUsageSource): Promise<Result> {
  const label = spec.name;
  const sourceId = ctx.ids.usageSources.get(spec.key);
  const admin = await importerOf(ctx, spec);
  if (!sourceId)
    return ctx.mode === 'plan'
      ? { status: 'planned', label }
      : { status: 'conflict', label: `${label}: chưa có nguồn` };
  if (await alreadyImported(ctx, admin, sourceId)) return { status: 'present', label };
  if (ctx.mode === 'plan') return { status: 'planned', label };

  return uploadReport(ctx, spec, { sourceId, admin, ordinal: 1 });
}

async function uploadReport(
  ctx: DemoRunContext,
  spec: DemoUsageSource,
  input: { sourceId: string; admin: string; ordinal: number; rosterImportId?: string },
): Promise<Result> {
  const label = `${spec.name} #${input.ordinal}`;
  const file = vendorFileOf(ctx, spec);
  const preview = await ctx.api.upload<ImportView>(
    input.admin,
    '/usage-imports',
    { name: file.fileName, content: file.content, type: 'text/csv' },
    {
      sourceId: input.sourceId,
      coverageFrom: dayOffset(ctx.today, -spec.windowFromDaysAgo),
      coverageTo: dayOffset(ctx.today, -spec.windowToDaysAgo),
      ...(input.rosterImportId ? { rosterImportId: input.rosterImportId } : {}),
    },
  );
  // A date the vendor writes as a word ("Never") is a row the preview shows as invalid and the import leaves out: the only invalid rows allowed are those.
  if (preview.summary.invalid > file.expectedInvalid || preview.summary.ambiguous > 0) {
    return { status: 'conflict', label: `${label}: bản xem trước có dòng không hợp lệ hoặc nhập nhằng` };
  }
  await ctx.api.call(
    input.admin,
    'POST',
    `/usage-imports/${preview.id}/confirm`,
    {
      previewVersion: preview.previewVersion,
      ...(preview.summary.trackingNoticeRequired ? { notice: spec.notice } : {}),
    },
    { 'Idempotency-Key': `${ctx.fixture.marker}-USAGE-IMPORT-${spec.key.toUpperCase()}-${input.ordinal}` },
  );

  return { status: 'done', label };
}

interface CompletedReport {
  id: string;
  coverage: { from: string; to: string };
}

async function completedReports(ctx: DemoRunContext, admin: string, sourceId: string): Promise<CompletedReport[]> {
  const rows = await listAll<CompletedReport>(ctx, admin, `/usage-imports?sourceId=${sourceId}&status=COMPLETED`);
  return rows.sort(
    (left, right) => left.coverage.to.localeCompare(right.coverage.to) || left.id.localeCompare(right.id),
  );
}

interface WindowBatch {
  sourceId: string;
  admin: string;
  today: string;
  completed: CompletedReport[];
  rosters: CompletedReport[];
}

async function importWindow(
  ctx: DemoRunContext,
  spec: DemoUsageSource,
  window: NonNullable<DemoUsageSource['imports']>[number],
  index: number,
  batch: WindowBatch,
): Promise<Result> {
  const label = `${spec.name} #${index + 1}`;
  const coverageFrom = dayOffset(batch.today, -window.fromDaysAgo);
  const coverageTo = dayOffset(batch.today, -window.toDaysAgo);
  if (batch.completed.some((row) => row.coverage.from === coverageFrom && row.coverage.to === coverageTo))
    return { status: 'present', label };
  if (ctx.mode === 'plan') return { status: 'planned', label };
  const roster = batch.rosters.find((row) => row.coverage.to === coverageTo);
  if (spec.rosterOf && !roster) return { status: 'conflict', label: `${label}: thiếu roster ${coverageTo}` };
  return uploadReport(
    { ...ctx, today: batch.today },
    { ...spec, windowFromDaysAgo: window.fromDaysAgo, windowToDaysAgo: window.toDaysAgo, rows: window.rows },
    {
      sourceId: batch.sourceId,
      admin: batch.admin,
      ordinal: index + 1,
      ...(roster ? { rosterImportId: roster.id } : {}),
    },
  );
}

async function importWindows(ctx: DemoRunContext, spec: DemoUsageSource): Promise<StepOutcome> {
  const windows = spec.imports ?? [];
  const sourceId = ctx.ids.usageSources.get(spec.key);
  if (!sourceId) return { status: ctx.mode === 'plan' ? 'planned' : 'conflict', detail: `${spec.name}: chưa có nguồn` };
  const admin = await importerOf(ctx, spec);
  const completed = await completedReports(ctx, admin, sourceId);
  const rosterSourceId = spec.rosterOf ? ctx.ids.usageSources.get(spec.rosterOf) : undefined;
  const rosters = rosterSourceId ? await completedReports(ctx, admin, rosterSourceId) : [];
  // A partial run resumed after midnight must use the original reports' anchor day.
  const first = rosters[0] ?? completed[0];
  const today = first ? dayOffset(first.coverage.to, windows[0].toDaysAgo) : ctx.today;
  const results: Result[] = [];
  for (const [index, window] of windows.entries()) {
    const result = await importWindow(ctx, spec, window, index, { sourceId, admin, today, completed, rosters });
    results.push(result);
    if (result.status === 'conflict') return summarize(results);
  }
  return summarize(results);
}

/**
 * Every recommendation raised, read as each IT Admin responsible for a subscription of the dataset: an IT Admin reads the table only for the
 * departments in their scope (`QĐ-111ax`), so one reader no longer sees them all. Deduplicated by id.
 */
async function raisedForAll<T extends { id: string }>(ctx: DemoRunContext): Promise<T[]> {
  const readers = [...new Set(ctx.fixture.subscriptions.map((subscription) => subscription.responsible))];
  const byId = new Map<string, T>();
  for (const reader of readers) {
    for (const item of await listAll<T>(ctx, await as(ctx, reader), '/ghost-seat-recommendations'))
      byId.set(item.id, item);
  }

  return [...byId.values()];
}

async function imports(ctx: DemoRunContext): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const spec of ctx.fixture.usageSources) {
    if (spec.imports) {
      const result = await importWindows(ctx, spec);
      results.push({ status: result.status, label: result.detail ?? spec.name });
    } else results.push(await oneImport(ctx, spec));
  }

  return summarize(results);
}

interface RuleRunRow {
  ruleSet: string;
  periodKey: string;
  status: string;
}

const RULE_RUN_BUSY_MAX_ATTEMPTS = 8;

const isCompletedManualUsageRun = (run: RuleRunRow): boolean =>
  run.ruleSet === 'G3_G4' && run.status === 'COMPLETED' && run.periodKey.startsWith('MANUAL-');

const isRuleRunBusy = (error: unknown): boolean =>
  error instanceof DemoApiError && error.status === 409 && error.code === 'GHOST_SEAT.RULE_RUN_BUSY';

async function triggerRuleRun(ctx: DemoRunContext, admin: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await ctx.api.call(admin, 'POST', '/ghost-seat-rule-runs', {});
      return;
    } catch (error) {
      if (!isRuleRunBusy(error) || attempt >= RULE_RUN_BUSY_MAX_ATTEMPTS) throw error;
      await sleep(ROUTING_POLL_MS);
    }
  }
}

/**
 * The first run of the rules on the data just loaded: scheduled passes may run before all usage reports are imported, so a completed
 * manual `G3_G4` run (`MANUAL-…` period key from `POST /ghost-seat-rule-runs`) is the proof the rules ran on full data; a rerun sees it
 * and does not run them again.
 */
async function firstRun(ctx: DemoRunContext): Promise<StepOutcome> {
  const admin = await as(ctx, ctx.fixture.subscriptions[0].responsible);
  const runs = await listAll<RuleRunRow>(ctx, admin, '/ghost-seat-rule-runs');
  if (runs.some(isCompletedManualUsageRun)) {
    return { status: 'present', detail: 'đã có lượt chạy tay G3/G4 hoàn tất' };
  }
  if (ctx.mode === 'plan') return { status: 'planned', detail: 'chạy luật G1–G4' };
  await triggerRuleRun(ctx, admin);

  return { status: 'done', detail: 'đã chạy luật G1/G2 và G3/G4' };
}

interface QueueItem {
  id: string;
  holder?: { employeeCode: string } | null;
  application?: { applicationName: string } | null;
  state: string;
  /** The last decision of the head on it, when it came back to the queue after one (a seat kept is put back for review later). */
  previousDecision?: { choice: string } | null;
}

/**
 * The rule run asked for by hand already routes what it raised (`routeNow`). This wait is only a fallback for a recommendation still unrouted:
 * the follow-up job of the heads' queues first runs 6 minutes after the API starts, then hourly, so the wait is bounded a little above.
 */
const ROUTING_WAIT_MS = 9 * 60 * 1000;
const ROUTING_POLL_MS = 15_000;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Where a recommendation of a holder stands: waiting in the queue of their head, or somewhere else (decided, paused, closed), or still
 * unrouted. The rule run asked for by hand routes what it raised, so the seed normally finds it waiting; one still unrouted is put in front of
 * the head by the follow-up job of the queues, and the seed waits for that pass. A rerun finds it already routed or decided and does not wait.
 */
async function standingOf(
  ctx: DemoRunContext,
  head: string,
  wanted: (item: QueueItem) => boolean,
): Promise<{ waiting?: QueueItem; others: QueueItem[] }> {
  const waiting = (await listAll<QueueItem>(ctx, head, '/ghost-seat-queue')).find(
    (item) => wanted(item) && item.state === 'AWAITING_DECISION',
  );
  const raised = (await raisedForAll<QueueItem>(ctx)).filter(wanted);

  return { waiting, others: raised };
}

async function awaitRouting(ctx: DemoRunContext, head: string, wanted: (item: QueueItem) => boolean) {
  const until = Date.now() + ROUTING_WAIT_MS;
  let standing = await standingOf(ctx, head, wanted);
  while (!standing.waiting && standing.others.some((item) => item.state === 'OPEN') && Date.now() < until) {
    await sleep(ROUTING_POLL_MS);
    standing = await standingOf(ctx, head, wanted);
  }

  return standing;
}

/** The head decides the recommendations the fixture lists; the others stay waiting for the demo. */
async function decisions(ctx: DemoRunContext): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const spec of ctx.fixture.ghostDecisions) {
    const label = `${spec.holder} ${spec.choice}`;
    const application = ctx.fixture.applications.find((candidate) => candidate.key === spec.application);
    const head = ctx.fixture.departments.find(
      (department) => department.code === ctx.fixture.people.find((p) => p.code === spec.holder)?.department,
    )?.head;
    if (!application || !head) {
      results.push({ status: 'conflict', label: `${label}: không xác định được ứng dụng hoặc trưởng phòng` });
      continue;
    }
    const email = await as(ctx, head);
    const wanted = (item: QueueItem) =>
      item.holder?.employeeCode === spec.holder && item.application?.applicationName === application.name;
    const standing =
      ctx.mode === 'apply' ? await awaitRouting(ctx, email, wanted) : await standingOf(ctx, email, wanted);
    const outcome = await decideOne(ctx, email, spec, standing);
    results.push({ status: outcome, label });
  }

  return summarize(results);
}

async function decideOne(
  ctx: DemoRunContext,
  email: string,
  spec: DemoGhostDecision,
  standing: { waiting?: QueueItem; others: QueueItem[] },
): Promise<StepOutcome['status']> {
  if (!standing.waiting) {
    if (standing.others.length === 0) return 'conflict';
    // Still unrouted in a plan, or decided and gone from the queue of the head.
    return standing.others.some((item) => item.state === 'OPEN') && ctx.mode === 'plan' ? 'planned' : 'present';
  }
  // Decided by the dataset already, and the seat came back to the queue by the rules' own follow-up (a seat kept is raised again, a
  // recommendation kept is put back): the decision of the fixture is in the history of the head, nothing to do again (D-Z2-7).
  if (standing.waiting.previousDecision?.choice === spec.choice) return 'present';
  const ofHolder = new Set(standing.others.map((item) => item.id));
  // The history of decisions is read by the Super Admin (the head reads only the queue).
  const history = await listAll<{ recommendationId: string; choice: string }>(
    ctx,
    ctx.superAdminEmail,
    '/ghost-seat-decisions',
  );
  if (history.some((decision) => decision.choice === spec.choice && ofHolder.has(decision.recommendationId))) {
    return 'present';
  }
  if (ctx.mode === 'plan') return 'planned';
  await ctx.api.call(email, 'POST', '/ghost-seat-decisions', {
    items: [{ recommendationId: standing.waiting.id }],
    choice: spec.choice,
    reason: spec.reason,
    ...(spec.choice === 'EXEMPT' ? { exemptUntil: dayOffset(ctx.today, spec.exemptDays ?? 90) } : {}),
    checklist: await yesChecklist(ctx, email, '5.4'),
  });

  return 'done';
}

export const USAGE_STEPS: readonly DemoStep[] = [
  {
    key: 'usage.sources',
    title: 'Nguồn usage của nhà cung cấp (IT Admin phụ trách ứng dụng)',
    needs: ['catalog.baseline-close'],
    run: sources,
  },
  {
    key: 'usage.imports',
    title: 'Nhập báo cáo usage theo mẫu CSV, khớp danh tính (IT Admin)',
    needs: ['usage.sources'],
    run: imports,
  },
  {
    key: 'rules.first-run',
    title: 'Chạy luật G1–G4 trên dữ liệu vừa nạp (IT Admin)',
    needs: ['usage.imports', 'personnel.events', 'collector.demo-account-history'],
    run: firstRun,
  },
  {
    key: 'ghost.decisions',
    title: 'Trưởng phòng Thiết kế quyết một phần khuyến nghị: Giữ, Thu hồi, Miễn trừ, tự quyết',
    needs: ['rules.first-run', 'org.heads'],
    run: decisions,
  },
];
