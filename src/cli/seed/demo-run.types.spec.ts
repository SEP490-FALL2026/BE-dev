import { emptyIds, type DemoRunContext } from './demo-run.types';

it('keeps seed lookup maps independent when contexts are created', () => {
  const first = emptyIds();
  const second = emptyIds();
  first.applications.set('chatgpt', 'app');
  expect(second.applications.size).toBe(0);
});

it('keeps publisher app-user identity separate from employee identity', () => {
  const ids: DemoRunContext['ids'] = emptyIds();
  ids.employees.set('NV-ITA1', 'employee-id');
  ids.appUsers.set('NV-ITA1', 'app-user-id');
  expect(ids.appUsers.get('NV-ITA1')).toBe('app-user-id');
  expect(ids.employees.get('NV-ITA1')).toBe('employee-id');
});
