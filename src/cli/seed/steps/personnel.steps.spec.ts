import type { DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 } from '../fixture/shared-demo-v5';
import { eventSpec, nonWorkingDatesAhead, openTransferRevocations } from './personnel.steps';

/** The last working day of a departure with notice counts over the days the system knows nobody works (AC-Y2-11). */
describe('the last working day of a departure with notice', () => {
  // 2026-12-02 is a Wednesday: three working days on are Thursday 3, Friday 4 and Monday 7.
  const ctx = {
    fixture: SHARED_DEMO_V5,
    today: '2026-12-02',
    superAdminEmail: 'sa@example.test',
  } as unknown as DemoRunContext;
  const leaving = { kind: 'OFFBOARDING', employee: 'NV-ITA3', lastDayInWorkingDays: 3 } as const;
  const lastDayOf = (nonWorking: ReadonlySet<string>) =>
    eventSpec(ctx, leaving, 'employee-id', nonWorking).body.lastWorkingDay;

  it('is the third working day over the weekend when no holiday is declared', () => {
    expect(lastDayOf(new Set())).toBe('2026-12-07');
  });

  it('moves by exactly one working day when a holiday is declared inside the span', () => {
    expect(lastDayOf(new Set(['2026-12-03']))).toBe('2026-12-08');
  });

  it('is not moved by a holiday after the last day', () => {
    expect(lastDayOf(new Set(['2026-12-10']))).toBe('2026-12-07');
  });

  it('reads the holidays of the next 60 days through the list of the system, every page', async () => {
    const calls: string[] = [];
    const api = {
      call: jest.fn((_email: string, _method: string, path: string) => {
        calls.push(path);
        return Promise.resolve({
          items: [{ date: '2026-12-03', reason: 'x' }],
          pagination: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 },
        });
      }),
    };

    const dates = await nonWorkingDatesAhead({ ...ctx, api } as unknown as DemoRunContext);

    expect([...dates]).toEqual(['2026-12-03']);
    expect(calls[0]).toContain('/non-working-dates?from=2026-12-02&to=2027-01-31');
  });

  it('gives a sudden departure its record for today whatever the holidays are', () => {
    const body = eventSpec(ctx, { kind: 'OFFBOARDING', employee: 'NV-ENG4' }, 'id', new Set(['2026-12-02'])).body;

    expect(body).toMatchObject({ lastWorkingDay: '2026-12-02', accessBlockMode: 'BLOCK_NOW' });
  });
});

describe('openTransferRevocations (SPEC §14.4)', () => {
  it('opens revocations only for effective-today transfers with >= 1 seat, skips 0-seat ITO2, and completes ENG9', async () => {
    const calls: Array<[string, string, string]> = [];
    let eng9Opened = false;
    const api = {
      call: jest.fn((email: string, method: string, path: string) => {
        calls.push([email, method, path]);
        if (method === 'GET' && path.startsWith('/department-transfers?employeeId=')) {
          const empId = path.split('=')[1].split('&')[0];
          return Promise.resolve({
            items: [{ id: `tr-${empId}` }],
            pagination: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 },
          });
        }
        if (method === 'GET' && path === '/department-transfers/tr-id-ito1') {
          return Promise.resolve({
            id: 'tr-id-ito1',
            phase: 'REVOKING',
            oldRights: [{ assignmentId: 'a-1', state: 'HELD', revocation: null }],
          });
        }
        if (method === 'GET' && path === '/department-transfers/tr-id-eng8') {
          return Promise.resolve({
            id: 'tr-id-eng8',
            phase: 'REVOKING',
            oldRights: [{ assignmentId: 'a-2', state: 'REVOKING', revocation: { taskId: 't-2', status: 'QUEUED' } }],
          });
        }
        if (method === 'GET' && path === '/department-transfers/tr-id-eng9') {
          return Promise.resolve({
            id: 'tr-id-eng9',
            phase: 'REVOKING',
            oldRights: [
              {
                assignmentId: 'a-3',
                state: eng9Opened ? 'REVOKING' : 'HELD',
                revocation: eng9Opened ? { taskId: 't-3', status: 'QUEUED' } : null,
              },
            ],
          });
        }
        if (method === 'POST' && path === '/department-transfers/tr-id-eng9/revocations') {
          eng9Opened = true;
          return Promise.resolve({ created: 1, reasonAdded: 0 });
        }
        if (method === 'POST' && path === '/documents') {
          return Promise.resolve({
            document: { id: 'doc-1' },
            upload: { url: 'https://upload.example.test/doc-1', headers: {} },
          });
        }
        return Promise.resolve({});
      }),
      signIn: jest.fn().mockResolvedValue(undefined),
      putFile: jest.fn().mockResolvedValue(undefined),
    };
    const fakeCtx = {
      fixture: SHARED_DEMO_V5,
      mode: 'apply',
      today: '2026-12-15',
      superAdminEmail: 'sa@saoviet.example',
      demoPassword: 'pw',
      ids: {
        employees: new Map([
          ['NV-ITO1', 'id-ito1'],
          ['NV-ITO2', 'id-ito2'],
          ['NV-ENG8', 'id-eng8'],
          ['NV-ENG9', 'id-eng9'],
        ]),
      },
      api,
      uploadBytes: jest.fn().mockResolvedValue(undefined),
    } as unknown as DemoRunContext;

    const outcome = await openTransferRevocations(fakeCtx);

    expect(outcome.status).toBe('done');
    // ITO2 (0 seats) is never queried or opened.
    expect(calls.some(([, , path]) => path.includes('id-ito2'))).toBe(false);
    // ITO1 opened by ENG IT Admin (quan.ly), ENG8 already had QUEUED task (present), ENG9 opened & completed by FIN IT Admin (rang.mai).
    expect(calls).toContainEqual(['quan.ly@saoviet.example', 'POST', '/department-transfers/tr-id-ito1/revocations']);
    expect(calls.some(([, m, p]) => m === 'POST' && p === '/department-transfers/tr-id-eng8/revocations')).toBe(false);
    expect(calls).toContainEqual(['rang.mai@saoviet.example', 'POST', '/department-transfers/tr-id-eng9/revocations']);
    expect(calls).toContainEqual(['rang.mai@saoviet.example', 'POST', '/provisioning-tasks/t-3/claim']);
    expect(calls).toContainEqual(['rang.mai@saoviet.example', 'POST', '/provisioning-tasks/t-3/revocation-completion']);
  });
});
