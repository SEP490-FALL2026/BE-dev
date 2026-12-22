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

  function firstRunHarness(items: Array<{ id: string; group: string }>) {
    const posts: Array<{ path: string; body: unknown }> = [];
    const call = jest.fn<Promise<unknown>, [string, string, string, unknown?]>((_email, method, path, body) => {
      if (method === 'GET' && path.startsWith('/ghost-seat-recommendations')) return Promise.resolve({ items });
      if (method === 'POST' && path === '/ghost-seat-rule-runs') {
        posts.push({ path, body });
        return Promise.resolve({});
      }
      throw new Error(`Unexpected route ${method} ${path}`);
    });
    const ctx = {
      mode: 'apply',
      fixture: F,
      today: '2026-12-22',
      superAdminEmail: 'super@saoviet.example',
      demoPassword: 'test',
      ids: emptyIds(),
      api: { call, signIn: jest.fn().mockResolvedValue(undefined) },
    } as unknown as DemoRunContext;

    return { run: () => firstRunStep.run(ctx), posts };
  }

  it('VD-3: calls POST /ghost-seat-rule-runs and returns done when only G1 recommendations exist', async () => {
    const h = firstRunHarness([{ id: 'rec-g1-1', group: 'G1' }]);

    const outcome = await h.run();

    expect(outcome.status).toBe('done');
    expect(h.posts).toEqual([{ path: '/ghost-seat-rule-runs', body: {} }]);
  });

  it('VD-4: returns present without calling POST /ghost-seat-rule-runs when a G3 recommendation exists', async () => {
    const h = firstRunHarness([
      { id: 'rec-g1-1', group: 'G1' },
      { id: 'rec-g3-1', group: 'G3' },
    ]);

    const outcome = await h.run();

    expect(outcome.status).toBe('present');
    expect(h.posts).toEqual([]);
  });
});
