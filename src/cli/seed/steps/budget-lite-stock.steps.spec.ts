import type { DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { BUDGET_LITE_STOCK_STEPS } from './budget-lite-stock.steps';
import { catalogAdmin } from './catalog.steps';

const step = BUDGET_LITE_STOCK_STEPS[0];
const ADMIN = catalogAdmin({ fixture: F } as unknown as DemoRunContext);

interface Task {
  id: string;
  subject: { id: string };
  month: string;
  state: string;
  overdue: boolean;
}

const row = (id: string) => ({
  subject: { kind: 'SUBSCRIPTION', id },
  responsibleItAdmin: { employeeId: 'emp-admin', employeeCode: ADMIN },
  vacantSeats: 3,
  exceedsIdleRatio: true,
  ratioPercent: '30.00',
});

/** A context whose API keeps the review rows and the tasks; `existing` are the tasks the hourly pass made before the step ran. */
function contextWith(subjects: string[], existing: Task[] = [], mode: 'plan' | 'apply' = 'apply') {
  const review = subjects.map(row);
  const tasks = [...existing];
  const patches: { path: string; body: unknown }[] = [];
  const today = '2026-05-04';
  const call = jest.fn((...args: unknown[]): Promise<unknown> => {
    const [, method, path, body] = args as [string, string, string, unknown];
    const page = (items: unknown[]) => Promise.resolve({ items, pagination: { totalPages: 1 } });
    if (path.startsWith('/stock-reviews?')) return page(review);
    if (path.startsWith('/stock-idle-tasks?')) return page(tasks);
    if (method === 'POST') {
      const task = tasks.find((one) => path.includes(one.id));
      if (task) Object.assign(task, { state: 'DONE', overdue: false });

      return Promise.resolve({});
    }
    if (method === 'PATCH') {
      patches.push({ path, body });
      const found = review.find((one) => path.endsWith(one.subject.id));
      if (found) found.exceedsIdleRatio = false;

      return Promise.resolve({});
    }

    return Promise.resolve({ purchasedQuantity: 10 });
  });
  const openStockIdleTask = jest.fn((task: { subjectId: string; month: string; dueOn: string }) => {
    if (tasks.some((one) => one.subject.id === task.subjectId && one.state === 'OPEN')) return Promise.resolve(false);
    tasks.push({
      id: `task-${tasks.length + 1}`,
      subject: { id: task.subjectId },
      month: task.month,
      state: 'OPEN',
      overdue: task.dueOn < today,
    });

    return Promise.resolve(true);
  });
  const ctx = {
    fixture: F,
    today,
    mode,
    api: { call, signIn: jest.fn() },
    accounts: { openStockIdleTask },
    demoPassword: 'x',
  } as unknown as DemoRunContext;

  return { ctx, tasks, patches, openStockIdleTask };
}

const SUBJECTS = ['a', 'b', 'c', 'd', 'e'];
const states = (tasks: Task[]) => ({
  done: tasks.filter((task) => task.state === 'DONE').length,
  open: tasks.filter((task) => task.state === 'OPEN').length,
  overdue: tasks.filter((task) => task.overdue).length,
});

describe('the stock tasks of the demo dataset (budget-lite C-T4)', () => {
  it('leaves two tasks done, two open with one past its due day, and a subject under the threshold', async () => {
    const { ctx, tasks, patches, openStockIdleTask } = contextWith(SUBJECTS);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });

    expect(states(tasks)).toEqual({ done: 2, open: 2, overdue: 1 });
    expect(patches).toEqual([{ path: '/subscriptions/e', body: { vendorMinimumSeats: 10 } }]);
    // The reviewed month is April; the task past its due day is of March.
    expect(openStockIdleTask.mock.calls.map(([task]) => task.month)).toEqual([
      '2026-04-01',
      '2026-04-01',
      '2026-04-01',
      '2026-03-01',
    ]);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(tasks).toHaveLength(4);
  });

  it('takes the open tasks the hourly pass made already', async () => {
    const made = SUBJECTS.map((id) => ({
      id: `pass-${id}`,
      subject: { id },
      month: '2026-04-01',
      state: 'OPEN',
      overdue: false,
    }));
    const { ctx, tasks } = contextWith(SUBJECTS, made);

    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });

    expect(states(tasks)).toMatchObject({ done: 3, overdue: 1 });
  });

  it('writes nothing when planned, and says so when there are too few subjects', async () => {
    const planned = contextWith(SUBJECTS, [], 'plan');
    await expect(step.run(planned.ctx)).resolves.toMatchObject({ status: 'planned' });
    expect(planned.openStockIdleTask).not.toHaveBeenCalled();

    await expect(step.run(contextWith(['a']).ctx)).resolves.toMatchObject({ status: 'conflict' });
  });
});
