import { overdueReminderDue } from './stock-idle-task.policy';

describe('overdueReminderDue (budget-lite H5, Q-5)', () => {
  // The due day is Thursday 07/05/2026.
  it.each([
    ['2026-05-04', false],
    ['2026-05-07', false],
    ['2026-05-08', true],
    ['2026-05-09', false],
    ['2026-05-11', true],
    ['2026-05-12', false],
    ['2026-05-18', true],
  ])('%s reminds: %s', (today, due) => {
    expect(overdueReminderDue(today, '2026-05-07')).toBe(due);
  });
});
