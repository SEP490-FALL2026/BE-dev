import { seedCalendarHarness } from '../../support/seed-calendar-harness';

const h = seedCalendarHarness('2027-01-28T03:00:00Z');

beforeAll(h.start, 300000);
afterAll(h.close);

it('VD-L1 applies on a fresh database on day 28 without partial invoice periods', async () => {
  const outcome = await h.run('apply');

  expect(h.refusalOf(outcome)).toBe('not refused');
  const report = 'refused' in outcome ? null : outcome.report;
  expect(report?.steps.filter(({ detail }) => detail?.startsWith('partial'))).toEqual([]);
  expect(report?.steps.find(({ key }) => key === 'demo.invoice-period-tasks')).toMatchObject({ status: 'done' });
}, 600000);
