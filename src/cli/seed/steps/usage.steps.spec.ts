import { DemoApiError } from '../demo-api-client';
import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as F } from '../fixture/shared-demo-v5';
import { USAGE_STEPS } from './usage.steps';

interface ImportRow {
  id: string;
  sourceId: string;
  status: string;
  coverageFrom: string;
  coverageTo: string;
}
interface UploadFields {
  sourceId: string;
  coverageFrom: string;
  coverageTo: string;
  rosterImportId?: string;
}

function harness() {
  const rows: ImportRow[] = [];
  const uploads: UploadFields[] = [];
  const keys: string[] = [];
  const sources: Record<string, unknown>[] = [];
  const response = (
    _email: string,
    method: string,
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ): unknown => {
    if (method === 'GET' && path.startsWith('/audit-events')) return { items: [] };
    if (method === 'GET' && path.startsWith('/usage-imports?')) {
      const sourceId = new URL(`http://local${path}`).searchParams.get('sourceId');
      return {
        items: rows
          .filter((row) => row.sourceId === sourceId && row.status === 'COMPLETED')
          .map((row) => ({
            id: row.id,
            source: { id: row.sourceId, name: row.sourceId },
            status: row.status,
            coverage: { from: row.coverageFrom, to: row.coverageTo },
          })),
      };
    }
    if (method === 'GET' && path.startsWith('/usage-sources?')) return { items: [] };
    if (method === 'POST' && path === '/usage-sources') {
      sources.push(body as Record<string, unknown>);
      return { id: `source-${sources.length}` };
    }
    if (method === 'POST' && path.endsWith('/confirm')) {
      rows.find((row) => path === `/usage-imports/${row.id}/confirm`)!.status = 'COMPLETED';
      keys.push(headers?.['Idempotency-Key'] ?? '');
      return {};
    }
    throw new Error(`Unexpected usage test route ${method} ${path}`);
  };
  const call = jest.fn<Promise<unknown>, [string, string, string, unknown?, Record<string, string>?]>((...args) =>
    Promise.resolve(response(...args)),
  );
  const upload = jest.fn<Promise<unknown>, [string, string, unknown, UploadFields]>((_email, _path, _file, fields) => {
    uploads.push(fields);
    const row = { id: `import-${rows.length + 1}`, status: 'PREVIEW', ...fields };
    rows.push(row);
    return Promise.resolve({
      ...row,
      previewVersion: 1,
      summary: { invalid: 0, ambiguous: 0, trackingNoticeRequired: false },
    });
  });
  const ids = emptyIds();
  ids.applications.set('chatgpt', 'application');
  ids.usageSources.set('chatgpt', 'members');
  ids.usageSources.set('chatgpt-leaderboard', 'leaderboard');
  const ctx = {
    mode: 'apply',
    fixture: { ...F, usageSources: F.usageSources.filter((s) => s.application === 'chatgpt') },
    today: '2026-12-04',
    superAdminEmail: 'super@saoviet.example',
    demoPassword: 'test',
    ids,
    api: { call, upload, signIn: jest.fn().mockResolvedValue(undefined) },
  } as unknown as DemoRunContext;
  const run = () => USAGE_STEPS.find((step) => step.key === 'usage.imports')!.run(ctx);
  return { ctx, run, rows, uploads, keys, sources };
}

describe('ChatGPT usage seed imports', () => {
  it('imports four Members and four Leaderboard reports, pairing roster IDs by coverageTo', async () => {
    const h = harness();
    expect((await h.run()).status).toBe('done');
    expect(h.uploads).toHaveLength(8);
    expect(h.keys).toEqual(
      ['CHATGPT', 'CHATGPT-LEADERBOARD'].flatMap((key) =>
        [1, 2, 3, 4].map((n) => `${F.marker}-USAGE-IMPORT-${key}-${n}`),
      ),
    );
    const members = h.rows.filter((row) => row.sourceId === 'members');
    expect(members.every((row) => row.coverageFrom === row.coverageTo)).toBe(true);
    for (const report of h.uploads.filter((row) => row.sourceId === 'leaderboard')) {
      expect(report.rosterImportId).toBe(members.find((row) => row.coverageTo === report.coverageTo)?.id);
    }
  });

  it('is present the next day with all eight completed reports and makes no new upload', async () => {
    const h = harness();
    await h.run();
    h.ctx.today = '2026-12-05';
    expect((await h.run()).status).toBe('present');
    expect(h.uploads).toHaveLength(8);
  });

  it('resumes missing Leaderboard windows on the original roster dates after midnight', async () => {
    const h = harness();
    await h.run();
    h.rows.splice(6);
    h.uploads.splice(0);
    h.ctx.today = '2026-12-05';
    expect((await h.run()).status).toBe('done');
    expect(h.uploads).toHaveLength(2);
    for (const report of h.uploads) {
      const roster = h.rows.find((row) => row.id === report.rosterImportId)!;
      expect(roster.sourceId).toBe('members');
      expect(roster.coverageTo).toBe(report.coverageTo);
    }
  });

  it('refuses a missing roster before uploading the Leaderboard', async () => {
    const h = harness();
    h.ctx.fixture.usageSources = h.ctx.fixture.usageSources.filter((source) => source.rosterOf);
    expect((await h.run()).status).toBe('conflict');
    expect(h.uploads).toHaveLength(0);
  });

  it('declares only the Leaderboard as LOOSE', async () => {
    const h = harness();
    await USAGE_STEPS.find((step) => step.key === 'usage.sources')!.run(h.ctx);
    expect(h.sources.map((source) => source.definitionStrictness)).toEqual(['STRICT', 'LOOSE']);
  });

  it('repairs missing windows even when four completed rows repeat only the first window', async () => {
    const h = harness();
    await h.run();
    const firstMembers = h.rows[0];
    const firstBoard = h.rows[4];
    h.rows.splice(
      0,
      h.rows.length,
      ...[firstMembers, firstBoard].flatMap((row) =>
        [1, 2, 3, 4].map((n) => ({ ...row, id: `${row.id}-duplicate-${n}` })),
      ),
    );
    h.uploads.splice(0);
    expect((await h.run()).status).toBe('done');
    expect(h.uploads).toHaveLength(6);
  });
});

describe('rules.first-run', () => {
  const firstRunStep = USAGE_STEPS.find((step) => step.key === 'rules.first-run')!;

  function firstRunHarness(options: {
    runs?: Array<{ id?: string; ruleSet: string; periodKey: string; status: string }>;
    recommendations?: Array<{ id: string; group: string }>;
    onPost?: (attempt: number) => unknown;
    mode?: DemoRunContext['mode'];
  }) {
    const posts: Array<{ path: string; body: unknown }> = [];
    const call = jest.fn<Promise<unknown>, [string, string, string, unknown?]>((_email, method, path, body) => {
      if (method === 'GET' && path.startsWith('/ghost-seat-rule-runs')) {
        return Promise.resolve({ items: options.runs ?? [] });
      }
      if (method === 'GET' && path.startsWith('/ghost-seat-recommendations')) {
        return Promise.resolve({ items: options.recommendations ?? [] });
      }
      if (method === 'POST' && path === '/ghost-seat-rule-runs') {
        posts.push({ path, body });
        if (options.onPost) {
          return Promise.resolve().then(() => options.onPost!(posts.length));
        }
        return Promise.resolve({});
      }
      throw new Error(`Unexpected route ${method} ${path}`);
    });
    const ctx = {
      mode: options.mode ?? 'apply',
      fixture: F,
      today: '2026-12-22',
      superAdminEmail: 'super@saoviet.example',
      demoPassword: 'test',
      ids: emptyIds(),
      api: { call, signIn: jest.fn().mockResolvedValue(undefined) },
    } as unknown as DemoRunContext;

    return { run: () => firstRunStep.run(ctx), posts };
  }

  it('VD-3: calls POST /ghost-seat-rule-runs once and returns done when only a scheduled G3_G4 COMPLETED run and G3 recommendations exist', async () => {
    const h = firstRunHarness({
      runs: [{ ruleSet: 'G3_G4', periodKey: '2026-12-22', status: 'COMPLETED' }],
      recommendations: [{ id: 'rec-g3-1', group: 'G3' }],
    });

    const outcome = await h.run();

    expect(outcome.status).toBe('done');
    expect(h.posts).toEqual([{ path: '/ghost-seat-rule-runs', body: {} }]);
  });

  it('VD-4: returns present without calling POST /ghost-seat-rule-runs when a MANUAL G3_G4 COMPLETED run exists', async () => {
    const h = firstRunHarness({
      runs: [{ ruleSet: 'G3_G4', periodKey: 'MANUAL-2026-12-22T00:00:00.000Z', status: 'COMPLETED' }],
    });

    const outcome = await h.run();

    expect(outcome.status).toBe('present');
    expect(h.posts).toEqual([]);
  });

  it('finds the MANUAL G3_G4 COMPLETED run among scheduled and G1_G2 runs', async () => {
    const h = firstRunHarness({
      runs: [
        { ruleSet: 'G3_G4', periodKey: '2026-12-22', status: 'COMPLETED' },
        { ruleSet: 'G3_G4', periodKey: 'MANUAL-2026-12-22T00:00:00.000Z', status: 'COMPLETED' },
        { ruleSet: 'G1_G2', periodKey: 'MANUAL-2026-12-22T00:00:00.000Z', status: 'COMPLETED' },
      ],
    });

    const outcome = await h.run();

    expect(outcome.status).toBe('present');
    expect(h.posts).toEqual([]);
  });

  it('writes nothing in plan mode when no manual run exists', async () => {
    const h = firstRunHarness({ mode: 'plan' });

    const outcome = await h.run();

    expect(outcome.status).toBe('planned');
    expect(h.posts).toEqual([]);
  });

  it('VD-4b: calls POST /ghost-seat-rule-runs and returns done when the MANUAL G3_G4 run is FAILED', async () => {
    const h = firstRunHarness({
      runs: [{ ruleSet: 'G3_G4', periodKey: 'MANUAL-2026-12-22T00:00:00.000Z', status: 'FAILED' }],
    });

    const outcome = await h.run();

    expect(outcome.status).toBe('done');
    expect(h.posts).toEqual([{ path: '/ghost-seat-rule-runs', body: {} }]);
  });

  it('VD-4c: calls POST /ghost-seat-rule-runs and returns done when only a MANUAL G1_G2 COMPLETED run exists', async () => {
    const h = firstRunHarness({
      runs: [{ ruleSet: 'G1_G2', periodKey: 'MANUAL-2026-12-22T00:00:00.000Z', status: 'COMPLETED' }],
    });

    const outcome = await h.run();

    expect(outcome.status).toBe('done');
    expect(h.posts).toEqual([{ path: '/ghost-seat-rule-runs', body: {} }]);
  });

  it('VD-7: retries after 409 GHOST_SEAT.RULE_RUN_BUSY and returns done on the second call', async () => {
    jest.useFakeTimers();
    try {
      const h = firstRunHarness({
        runs: [],
        onPost: (attempt) => {
          if (attempt === 1) throw new DemoApiError('POST', '/ghost-seat-rule-runs', 409, 'GHOST_SEAT.RULE_RUN_BUSY');
          return {};
        },
      });

      const pending = h.run();
      await jest.advanceTimersByTimeAsync(14_999);
      expect(h.posts).toHaveLength(1);
      await jest.advanceTimersByTimeAsync(1);
      const outcome = await pending;

      expect(outcome.status).toBe('done');
      expect(h.posts).toHaveLength(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it.each([
    [409, 'GHOST_SEAT.OTHER_CONFLICT'],
    [500, 'INTERNAL_SERVER_ERROR'],
  ])('throws at once, without a second POST, on %i %s', async (status, code) => {
    const h = firstRunHarness({
      onPost: () => {
        throw new DemoApiError('POST', '/ghost-seat-rule-runs', status, code);
      },
    });

    await expect(h.run()).rejects.toThrow(code);
    expect(h.posts).toHaveLength(1);
  });

  it('VD-7b: throws after 8 attempts when every POST returns 409 GHOST_SEAT.RULE_RUN_BUSY', async () => {
    jest.useFakeTimers();
    try {
      const h = firstRunHarness({
        runs: [],
        onPost: () => {
          throw new DemoApiError('POST', '/ghost-seat-rule-runs', 409, 'GHOST_SEAT.RULE_RUN_BUSY');
        },
      });

      const assertion = expect(h.run()).rejects.toThrow('GHOST_SEAT.RULE_RUN_BUSY');
      await jest.advanceTimersByTimeAsync(7 * 15_000);
      await assertion;

      expect(h.posts).toHaveLength(8);
    } finally {
      jest.useRealTimers();
    }
  });
});
