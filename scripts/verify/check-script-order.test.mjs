import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { relative, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = new URL('../../', import.meta.url);
const releaseClock = require('../../test/config/release-clock-suites.cjs');

const packageJson = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const ciWorkflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
const testDatabaseAction = readFileSync(
  new URL('../../.github/actions/test-database/action.yml', import.meta.url),
  'utf8',
);

const steps = packageJson.scripts.check.split(' && ');

// ESLint type-checks against src/generated, which is git-ignored, so a clean
// checkout only passes lint after the Prisma client has been generated (R-01).
test('check generates the Prisma client before every step that reads it', () => {
  const generate = steps.indexOf('pnpm prisma:generate');
  assert.notEqual(generate, -1, 'check must run pnpm prisma:generate');
  for (const consumer of ['pnpm lint', 'pnpm typecheck', 'pnpm test', 'pnpm build']) {
    const index = steps.indexOf(consumer);
    assert.notEqual(index, -1, `check must run ${consumer}`);
    assert.ok(generate < index, `pnpm prisma:generate must run before ${consumer}`);
  }
});

test('CI path filters only list files that exist in the repository', () => {
  assert.ok(!ciWorkflow.includes("'.env.example'"), '.env.example was removed; its CI path filter is stale');
});

test('CI provisions and asserts an ordinary integration role before running the suite', () => {
  assert.match(ciWorkflow, /POSTGRES_USER: ci_bootstrap/);
  const jobs = [...ciWorkflow.matchAll(/^  ([a-z][a-z0-9-]*):\r?\n([\s\S]*?)(?=^  [a-z][a-z0-9-]*:|$(?![\s\S]))/gm)];
  const integrationJobs = jobs.filter(([, , body]) => body.includes('pnpm test:integration'));
  assert.deepEqual(
    integrationJobs.map(([, name]) => name),
    ['integration', 'integration-inband', 'integration-release-clock'],
  );
  for (const [, name, body] of integrationJobs) {
    const provision = body.indexOf('uses: ./.github/actions/test-database');
    const suite = body.indexOf('pnpm test:integration');
    assert.ok(provision >= 0 && provision < suite, `${name} must provision the role before its suites`);
  }
  assert.match(
    testDatabaseAction,
    /CREATE ROLE ci_integration LOGIN NOSUPERUSER CREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS/,
  );
  const provision = testDatabaseAction.indexOf('CREATE ROLE ci_integration');
  const assertion = testDatabaseAction.indexOf('Assert ordinary integration role');
  assert.ok(provision >= 0 && provision < assertion);
  const roleAssertion = testDatabaseAction.slice(assertion);
  for (const attribute of [
    'rolsuper',
    'rolcreatedb',
    'rolcreaterole',
    'rolreplication',
    'rolcanlogin',
    'rolbypassrls',
  ]) {
    assert.ok(roleAssertion.includes(attribute), `CI must assert ${attribute}`);
  }
  assert.match(
    ciWorkflow,
    /TEST_DATABASE_ADMIN_URL: postgresql:\/\/ci_integration:ci-integration-only@127\.0\.0\.1:5432\/postgres/,
  );
  assert.doesNotMatch(ciWorkflow, /TEST_DATABASE_ADMIN_URL:.*ci_bootstrap/);
});

test('CI shard matrix covers exactly the denominator of its Jest shard command', () => {
  const job = ciWorkflow.match(/^  integration:\r?\n([\s\S]*?)(?=^  [a-z][a-z0-9-]*:)/m)?.[1];
  assert.ok(job, 'integration job must exist');
  const shardList = job
    .match(/shard: \[([^\]]+)\]/)?.[1]
    .split(',')
    .map(Number);
  const denominator = Number(job.match(/--shard=\$\{\{ matrix\.shard \}\}\/(\d+)/)?.[1]);
  assert.ok(denominator > 0, 'Jest command must declare a positive shard denominator');
  assert.deepEqual(
    shardList,
    Array.from({ length: denominator }, (_, i) => i + 1),
  );
  assert.match(job, /fail-fast: false/);
  assert.match(job, /--passWithNoTests/);
  assert.match(job, /if: needs\.select\.outputs\.run == 'true' && needs\.select\.outputs\.paths != 'NONE'/);
  assert.match(job, /name: test-timings-integration-\$\{\{ matrix\.shard \}\}/);
  assert.match(
    ciWorkflow,
    /needs: \[quality, http-contract, integration, integration-inband, integration-release-clock, e2e-smoke, flows\]/,
  );
});

test('CI gates every test job on the selection and keeps the minute-saving choices of the Owner (OD-CI2, OD-CI3, OD-CI5)', () => {
  const jobs = new Map(
    [...ciWorkflow.matchAll(/^  ([a-z][a-z0-9-]*):\r?\n([\s\S]*?)(?=^  [a-z][a-z0-9-]*:|$(?![\s\S]))/gm)].map(
      ([, name, body]) => [name, body],
    ),
  );
  for (const name of [
    'quality',
    'http-contract',
    'integration',
    'integration-inband',
    'integration-release-clock',
    'e2e-smoke',
    'flows',
  ]) {
    const body = jobs.get(name);
    assert.ok(body, `${name} job must exist`);
    assert.match(body, /needs: select/, `${name} must wait for the selection`);
    assert.match(body, /needs\.select\.outputs\.run == 'true'/, `${name} must skip when the selection says so`);
  }
  assert.match(
    ciWorkflow,
    /group: \$\{\{ github\.event_name == 'pull_request' && format\('ci-pr-\{0\}', github\.ref\) \|\| format\('ci-run-\{0\}', github\.run_id\) \}\}/,
  );
  assert.match(ciWorkflow, /cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}/);
  assert.match(ciWorkflow, /pull_request:\r?\n\s+branches: \[dev\]/);
  assert.match(
    ciWorkflow,
    /BASE: \$\{\{ github\.event_name == 'pull_request' && github\.event\.pull_request\.base\.sha \|\| github\.event\.before \}\}/,
  );
  assert.match(ciWorkflow, /github\.ref == 'refs\/heads\/dev' && github\.event_name == 'push'/);
  assert.match(jobs.get('integration-inband'), /needs\.select\.outputs\.timing == 'TIMING'/);
});

test('CI event-by-job matrix, pull_request has no path filter, select sets TIMING on both branches, and flows checks out the PR/branch SHA', () => {
  const jobs = new Map(
    [...ciWorkflow.matchAll(/^  ([a-z][a-z0-9-]*):\r?\n([\s\S]*?)(?=^  [a-z][a-z0-9-]*:|$(?![\s\S]))/gm)].map(
      ([, name, body]) => [name, body],
    ),
  );
  const prBlock = ciWorkflow.match(/^  pull_request:\r?\n([\s\S]*?)(?=^  [a-z_]+:)/m)?.[1];
  assert.ok(prBlock, 'pull_request trigger block must exist');
  assert.doesNotMatch(prBlock, /^\s+paths:/m, 'pull_request must not filter by paths');

  const pushBlock = ciWorkflow.match(/^  push:\r?\n([\s\S]*?)(?=^  [a-z_]+:)/m)?.[1];
  assert.ok(pushBlock, 'push trigger block must exist');
  assert.match(pushBlock, /'nest-cli\.json'/, 'push paths must include nest-cli.json');
  assert.doesNotMatch(pushBlock, /\*watched/, 'push paths must not reference removed &watched anchor');

  const selectJob = jobs.get('select');
  assert.match(selectJob, /node scripts\/ci\/select-suites\.mjs "\$BASE" "\$GITHUB_SHA"/);
  assert.match(selectJob, /PATHS=ALL\r?\n\s+SERIAL=SERIAL\r?\n\s+TIMING=TIMING/);
  assert.match(selectJob, /PATHS="\$\(sed -n 1p/);
  assert.match(selectJob, /SERIAL="\$\(sed -n 2p/);
  assert.match(selectJob, /TIMING="\$\(sed -n 3p/);

  const flowsJob = jobs.get('flows');
  assert.ok(flowsJob, 'flows job must exist');
  assert.doesNotMatch(flowsJob, /inputs\.ref/, 'flows job in ci.yml must not reference inputs.ref');
  const flowsCheckout = flowsJob.match(
    /- name: Check out[\s\S]*?uses: actions\/checkout@v4(?:\r?\n[\s\S]*?)?(?=\r?\n\s+- name:)/,
  )?.[0];
  assert.ok(flowsCheckout, 'flows checkout step must exist');
  assert.doesNotMatch(flowsCheckout, /^\s+ref:/m, 'flows checkout step must not override ref');
  assert.match(flowsJob, /name: test-timings-flows/);
  assert.match(flowsJob, /timeout-minutes: 20/);

  const ifLineOf = (name) =>
    jobs
      .get(name)
      ?.match(/^    if: (.+)$/m)?.[1]
      ?.trim();
  const expectedIf = {
    quality: "needs.select.outputs.run == 'true'",
    'http-contract': "needs.select.outputs.run == 'true'",
    'e2e-smoke': "needs.select.outputs.run == 'true'",
    integration: "needs.select.outputs.run == 'true' && needs.select.outputs.paths != 'NONE'",
    'integration-inband':
      "needs.select.outputs.run == 'true' && (needs.select.outputs.timing == 'TIMING' || needs.select.outputs.serial == 'SERIAL')",
    'integration-release-clock':
      "needs.select.outputs.run == 'true' && (needs.select.outputs.paths != 'NONE' || needs.select.outputs.serial == 'SERIAL')",
    flows: "needs.select.outputs.run == 'true' && needs.select.outputs.paths != 'NONE'",
    deploy: "github.ref == 'refs/heads/main' && github.event_name == 'push'",
  };
  for (const [name, expected] of Object.entries(expectedIf)) {
    assert.equal(ifLineOf(name), expected, `${name} if condition mismatch`);
  }
});

test('Jest excludes exactly the release-clock suites when requested', () => {
  const jest = require.resolve('jest/bin/jest');
  const listTests = (config, skip) => {
    const files = JSON.parse(
      execFileSync(
        process.execPath,
        [jest, '--config', `test/config/${config}`, '--listTests', '--runInBand', '--json'],
        {
          cwd: root,
          encoding: 'utf8',
          env: { ...process.env, TEST_SKIP_RELEASE_CLOCK: skip },
        },
      ),
    );
    return files.map((file) => relative(fileURLToPath(root), file).split(sep).join('/')).sort();
  };

  for (const [config, suites] of [
    ['jest.integration.cjs', releaseClock.parallel],
    ['jest.integration-serial.cjs', releaseClock.serial],
    ['jest.integration-timing.cjs', []],
  ]) {
    const all = listTests(config, '');
    for (const suite of suites) {
      assert.ok(existsSync(new URL(suite, root)), `${suite} must exist`);
      assert.ok(all.includes(suite), `${config} must discover ${suite} by default`);
    }
    assert.deepEqual(
      listTests(config, '1'),
      all.filter((file) => !suites.includes(file)),
    );
  }
});
