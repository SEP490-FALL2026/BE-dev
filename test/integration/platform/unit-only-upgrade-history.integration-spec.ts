import { CLI_COLD_START_MS, cliWorkingDirectory, runCli, stopCliProcesses } from '../../support/cli-process';
import {
  DisposableDatabase,
  dropDisposableDatabase,
  provisionDisposableDatabase,
} from '../../support/disposable-database';
import { DEPLOY_TIMEOUT_MS, deployMigrations, schemaDrift } from '../../support/migration-history';

/** T7 keeps the current fresh-install migration contract; historical rehearsal cases were approved for removal. */
interface Preflight {
  status: 'READY' | 'BLOCKED';
  history: 'NOT_INSTALLED' | 'BEFORE_UNIT_ONLY' | 'UNIT_ONLY_APPLIED' | 'UNIT_ONLY_FAILED' | 'CONVERGED';
  blockers: Array<Record<string, string | number> & { code: string }>;
  corrections: Array<{ assignmentId: string; recordedOn: string; fromDepartment: string; toDepartment: string }>;
  companyCostCentersRemoved: Array<{ code: string; status: string }>;
}

describe('cost attribution to Units: every migration history converges (integration, P28-01, B-FORWARD)', () => {
  const preflight = async (database: DisposableDatabase): Promise<{ code: number | null; report: Preflight }> => {
    const result = await runCli('preflight', ['--json'], {
      cwd: cliWorkingDirectory('slm-preflight'),
      environment: { NODE_ENV: 'production', DATABASE_URL: database.url },
    });
    if (result.code !== 0 && result.code !== 2) throw new Error(`preflight ${result.code}: ${result.stderr}`);

    return { code: result.code, report: JSON.parse(result.stdout) as Preflight };
  };

  afterAll(() => {
    stopCliProcesses();
  });

  it(
    'a fresh database deploys every migration, has no drift and reports a converged history',
    async () => {
      const database = await provisionDisposableDatabase();
      try {
        expect((await deployMigrations(database)).code).toBe(0);
        expect((await schemaDrift(database)).code).toBe(0);
        const { code, report } = await preflight(database);
        expect(code).toBe(0);
        expect(report).toMatchObject({ status: 'READY', history: 'CONVERGED', blockers: [], corrections: [] });
      } finally {
        await dropDisposableDatabase(database);
      }
    },
    DEPLOY_TIMEOUT_MS + CLI_COLD_START_MS,
  );
});
