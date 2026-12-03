import { addDays, as, listAll } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import { catalogAdmin } from './catalog.steps';
import { financePerson } from './finance-kit';

interface ReviewRow {
  subject: { kind: string; id: string };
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

interface Run {
  ctx: DemoRunContext;
  admin: string;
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
async function bringUnder(run: Run, row: ReviewRow): Promise<void> {
  const subscription = await run.ctx.api.call<{ purchasedQuantity: number }>(
    run.admin,
    'GET',
    `/subscriptions/${row.subject.id}`,
  );
  await run.ctx.api.call(run.admin, 'PATCH', `/subscriptions/${row.subject.id}`, {
    vendorMinimumSeats: subscription.purchasedQuantity,
  });
}

async function stockTasks(ctx: DemoRunContext): Promise<StepOutcome> {
  const finance = await as(ctx, financePerson(ctx));
  const reviewed = monthBefore(ctx.today, 1);
  const review = await listAll<ReviewRow>(
    ctx,
    finance,
    `/stock-reviews?year=${Number(reviewed.slice(0, 4))}&month=${Number(reviewed.slice(5, 7))}`,
  );
  const tasks = () => listAll<TaskRow>(ctx, finance, '/stock-idle-tasks');
  if (isComplete(review, await tasks())) return { status: 'present', detail: 'việc kho đã đủ trạng thái' };

  // Only the subscriptions of the IT Admin the seed signs in as: the outcome of a task is recorded by its assignee.
  const adminCode = catalogAdmin(ctx);
  const own = review.filter(
    (row) =>
      row.subject.kind === 'SUBSCRIPTION' && row.exceedsIdleRatio && row.responsibleItAdmin?.employeeCode === adminCode,
  );
  if (own.length < SUBJECTS_NEEDED)
    return {
      status: 'conflict',
      detail: `cần ${SUBJECTS_NEEDED} thuê bao vượt 10 % của ${adminCode}, có ${own.length}`,
    };
  if (ctx.mode === 'plan') return { status: 'planned' };
  const openStockIdleTask = ctx.accounts.openStockIdleTask;
  if (!openStockIdleTask) return { status: 'conflict', detail: 'lệnh seed không mở được việc kho' };

  const admin = await as(ctx, adminCode);
  const run: Run = {
    ctx,
    admin,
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
    record: async (task, outcome) => {
      await ctx.api.call(admin, 'POST', `/stock-idle-tasks/${task.id}/outcome`, {
        outcome,
        note: `[${ctx.fixture.marker}-STOCK] Đã rà soát seat trống của thuê bao.`,
      });
    },
  };
  const [first, second, waiting, late, under] = own;
  await done(run, first, reviewed, DONE_OUTCOMES[0]);
  await done(run, second, reviewed, DONE_OUTCOMES[1]);
  if (!(await openTaskOf(run, waiting.subject.id)))
    await run.open(waiting, reviewed, addDays(ctx.today, OPEN_DAYS_AHEAD));
  await overdue(run, late, monthBefore(ctx.today, 2));
  if (!review.some(underThreshold)) await bringUnder(run, under);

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
