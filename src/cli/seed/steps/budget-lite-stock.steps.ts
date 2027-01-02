import { addDays, as, listAll } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import { catalogAdmin } from './catalog.steps';
import { financePerson } from './finance-kit';

interface ReviewRow {
  subject: { kind: string; id: string; applicationName?: string | null; planName?: string | null };
  responsibleItAdmin: { employeeId: string; employeeCode: string } | null;
  vacantSeats: number;
  exceedsIdleRatio: boolean;
  ratioPercent: string | null;
}

interface TaskRow {
  id: string;
  subject: { id: string };
  month: string;
  state: string;
  overdue: boolean;
  assignee: { employeeCode: string } | null;
}

/** What this step wants: two tasks done, two open (one past its due day) and a subject with free seats under the threshold. */
const DONE_OUTCOMES = ['REASSIGN', 'REDUCE_AT_NEXT_ADJUSTMENT'] as const;
/** Two to be done, one left open, one left open past its due day, and one brought under the threshold. */
const SUBJECTS_NEEDED = 5;
const OVERDUE_DAYS_AGO = 10;
const OPEN_DAYS_AHEAD = 7;

/** The first day of the month `back` months before the one of `today`. */
function monthBefore(today: string, back: number): string {
  let first = `${today.slice(0, 7)}-01`;
  for (let step = 0; step < back; step += 1) first = `${addDays(first, -1).slice(0, 7)}-01`;

  return first;
}

const underThreshold = (row: ReviewRow) =>
  row.subject.kind === 'SUBSCRIPTION' && row.vacantSeats > 0 && !row.exceedsIdleRatio;

function isComplete(review: readonly ReviewRow[], tasks: readonly TaskRow[]): boolean {
  const open = tasks.filter((task) => task.state === 'OPEN');

  return (
    tasks.length - open.length >= DONE_OUTCOMES.length &&
    open.length >= 2 &&
    open.some((task) => task.overdue) &&
    review.some(underThreshold)
  );
}

type OpenStockIdleTask = NonNullable<DemoRunContext['accounts']['openStockIdleTask']>;

interface Run {
  ctx: DemoRunContext;
  tasks: () => Promise<TaskRow[]>;
  open: (row: ReviewRow, month: string, dueOn: string) => Promise<void>;
  record: (task: TaskRow, outcome: string) => Promise<void>;
}

async function openTaskOf(run: Run, subjectId: string): Promise<TaskRow | undefined> {
  return (await run.tasks()).find((task) => task.subject.id === subjectId && task.state === 'OPEN');
}

/** A task of the subject done with `outcome`: the open one, opened first when the subject has none at all. */
async function done(run: Run, row: ReviewRow, month: string, outcome: string): Promise<void> {
  const existing = (await run.tasks()).filter((task) => task.subject.id === row.subject.id);
  if (existing.some((task) => task.state === 'DONE')) return;
  if (existing.length === 0) await run.open(row, month, addDays(run.ctx.today, OPEN_DAYS_AHEAD));
  const task = await openTaskOf(run, row.subject.id);
  if (task) await run.record(task, outcome);
}

/** The task past its due day is one of the month before the reviewed one; an open task the hourly pass made for the subject is done first. */
async function overdue(run: Run, row: ReviewRow, month: string): Promise<void> {
  const current = await openTaskOf(run, row.subject.id);
  if (current?.overdue) return;
  if (current) await run.record(current, 'REASSIGN');
  await run.open(row, month, addDays(run.ctx.today, -OVERDUE_DAYS_AGO));
}

/** Free seats under the threshold: the vendor minimum of the subscription becomes what is bought, so its free seats are inside it. */
async function bringUnder(ctx: DemoRunContext, row: ReviewRow): Promise<void> {
  const admin = await as(ctx, catalogAdmin(ctx));
  const path = `/subscriptions/${row.subject.id}`;
  const { purchasedQuantity } = await ctx.api.call<{ purchasedQuantity: number | null }>(admin, 'GET', path);
  // A subscription with no number of seats has nothing to set: the check after the step reports it.
  if (purchasedQuantity === null) return;
  await ctx.api.call(admin, 'PATCH', path, { vendorMinimumSeats: purchasedQuantity });
}

/** The outcome of a task is its assignee's to record, so the seed signs in as whoever the task is given to. */
async function recordAs(ctx: DemoRunContext, task: TaskRow, outcome: string): Promise<void> {
  const assignee = await as(ctx, task.assignee?.employeeCode ?? '');
  await ctx.api.call(assignee, 'POST', `/stock-idle-tasks/${task.id}/outcome`, {
    outcome,
    note: `[${ctx.fixture.marker}-STOCK] Đã rà soát seat trống của thuê bao.`,
  });
}

function runOf(ctx: DemoRunContext, tasks: Run['tasks'], openStockIdleTask: OpenStockIdleTask): Run {
  return {
    ctx,
    tasks,
    open: async (row, month, dueOn) => {
      await openStockIdleTask({
        subjectKind: 'SUBSCRIPTION',
        subjectId: row.subject.id,
        month,
        ratioPercent: row.ratioPercent ?? '0.00',
        assigneeEmployeeId: row.responsibleItAdmin?.employeeId ?? '',
        dueOn,
      });
    },
    record: (task, outcome) => recordAs(ctx, task, outcome),
  };
}

function subjectLabel(row: ReviewRow): string {
  const label = [row.subject.applicationName, row.subject.planName].filter(Boolean).join(' ').trim();
  return label || row.subject.id;
}

async function stockTasks(ctx: DemoRunContext): Promise<StepOutcome> {
  const finance = await as(ctx, financePerson(ctx));
  const reviewed = monthBefore(ctx.today, 1);
  const priorMonth = monthBefore(ctx.today, 2);
  const readReview = (month: string) =>
    listAll<ReviewRow>(
      ctx,
      finance,
      `/stock-reviews?year=${Number(month.slice(0, 4))}&month=${Number(month.slice(5, 7))}`,
    );
  const tasks = () => listAll<TaskRow>(ctx, finance, '/stock-idle-tasks');
  const review = await readReview(reviewed);
  if (isComplete(review, await tasks())) return { status: 'present', detail: 'việc kho đã đủ trạng thái' };

  const over = review.filter(
    (row) => row.subject.kind === 'SUBSCRIPTION' && row.exceedsIdleRatio && row.responsibleItAdmin !== null,
  );
  if (over.length < SUBJECTS_NEEDED)
    return { status: 'conflict', detail: `cần ${SUBJECTS_NEEDED} thuê bao vượt 10 %, có ${over.length}` };
  const [first, second, waiting, late, under] = over;
  const priorReview = await readReview(priorMonth);
  const lateInPrior = priorReview.find(
    (row) => row.subject.kind === 'SUBSCRIPTION' && row.subject.id === late.subject.id,
  );
  if (!lateInPrior?.exceedsIdleRatio) {
    return {
      status: 'conflict',
      detail: `${subjectLabel(lateInPrior ?? late)} không vượt 10 % ở tháng ${priorMonth.slice(0, 7)}`,
    };
  }
  if (ctx.mode === 'plan') return { status: 'planned' };
  const openStockIdleTask = ctx.accounts.openStockIdleTask;
  if (!openStockIdleTask) return { status: 'conflict', detail: 'lệnh seed không mở được việc kho' };

  const run = runOf(ctx, tasks, openStockIdleTask);
  await done(run, first, reviewed, DONE_OUTCOMES[0]);
  await done(run, second, reviewed, DONE_OUTCOMES[1]);
  if (!(await openTaskOf(run, waiting.subject.id)))
    await run.open(waiting, reviewed, addDays(ctx.today, OPEN_DAYS_AHEAD));
  await overdue(run, lateInPrior, priorMonth);
  if (!review.some(underThreshold)) await bringUnder(ctx, under);
  // What was written is read back: a write the API took without effect is said, never reported as done.
  if (!isComplete(await readReview(reviewed), await tasks()))
    return { status: 'conflict', detail: 'việc kho hoặc thuê bao dưới ngưỡng chưa đủ sau khi ghi' };

  return { status: 'done', detail: '2 việc kho xong, 2 việc mở (1 quá hạn), 1 thuê bao có seat trống dưới ngưỡng' };
}

/** Budget-lite H4, H5: the stock review of the month that ended and the stock tasks in each state. Registered by the join step. */
export const BUDGET_LITE_STOCK_STEPS: readonly DemoStep[] = [
  {
    key: 'demo.budget-lite-stock',
    title: 'Rà soát kho tháng vừa hết và việc kho cho IT Admin: 2 xong, 2 đang mở (1 quá hạn)',
    needs: ['budget.year'],
    run: stockTasks,
  },
];
