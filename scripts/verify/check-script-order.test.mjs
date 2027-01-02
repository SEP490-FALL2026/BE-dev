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
const ciWorkflowRaw = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
const nightlyWorkflowRaw = readFileSync(new URL('../../.github/workflows/nightly.yml', import.meta.url), 'utf8');
const testDatabaseAction = readFileSync(
  new URL('../../.github/actions/test-database/action.yml', import.meta.url),
  'utf8',
);

const stripComments = (yaml) =>
  yaml
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      if (/^\s*#/.test(line)) return '';
      let quote = null;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (quote) {
          if (ch === quote && line[i - 1] !== '\\') quote = null;
        } else if (ch === "'" || ch === '"') {
          quote = ch;
        } else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
          return line.slice(0, i).trimEnd();
        }
      }
      return line;
    })
    .join('\n');

const ciWorkflow = stripComments(ciWorkflowRaw);
const nightlyWorkflow = stripComments(nightlyWorkflowRaw);

const parseJobs = (workflow) => {
  const jobsSection = workflow.match(/^jobs:\n([\s\S]*)$/m)?.[1] ?? '';
  return new Map(
    [...jobsSection.matchAll(/^  ([a-z][a-z0-9-]*):\n([\s\S]*?)(?=^  [a-z][a-z0-9-]*:|$(?![\s\S]))/gm)].map(
      ([, name, body]) => [name, body],
    ),
  );
};

const parseSteps = (jobBody) => {
  const match = jobBody.match(/^    steps:\n([\s\S]*)$/m);
  if (!match) return [];
  const rawSteps = match[1].split(/(?=^      - )/m).filter((chunk) => chunk.trim().length > 0);
  return rawSteps.map((raw) => {
    const name = raw.match(/^(?:      - |        )name:\s*(.+)$/m)?.[1]?.trim() ?? '';
    const ifs = [...raw.matchAll(/^        if:\s*(.+)$/gm)].map((m) => m[1].trim());
    const uses = raw.match(/^(?:      - |        )uses:\s*(.+)$/m)?.[1]?.trim() ?? null;
    const singleRun = raw.match(/^(?:      - |        )run:\s*(.+)$/m)?.[1]?.trim() ?? null;
    let runLines = [];
    if (singleRun === '|' || singleRun === '>-' || singleRun === '|-') {
      const block = raw.match(
        /^(?:      - |        )run:\s*[|>]-?\n([\s\S]*?)(?=^        [a-z_-]+:|$(?![\s\S]))/m,
      )?.[1];
      if (block) {
        runLines = block
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
      }
    } else if (singleRun) {
      runLines = [singleRun];
    }
    return { name, ifs, uses, runLines, raw };
  });
};

const stepIfsOf = (jobBody) => parseSteps(jobBody).flatMap((step) => step.ifs.map((expr) => [step.name, expr]));

const parseStrategy = (jobBody) => {
  const match = jobBody.match(/^    strategy:\n((?:(?:      .*|\s*)\n)*)/m);
  if (!match) return null;
  return `    strategy:\n${match[1]}`.trimEnd();
};

const parseTimeout = (jobBody) => {
  const match = jobBody.match(/^    timeout-minutes:\s*(\d+)\s*$/m);
  return match ? Number(match[1]) : null;
};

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

test('test:integration:timing runs in band without --passWithNoTests', () => {
  const script = packageJson.scripts['test:integration:timing'];
  assert.ok(script, 'test:integration:timing script must exist');
  assert.match(script, /--runInBand/);
  assert.doesNotMatch(script, /--passWithNoTests/);
});

test('CI path filters only list files that exist in the repository', () => {
  assert.ok(!ciWorkflow.includes("'.env.example'"), '.env.example was removed; its CI path filter is stale');
  const pushPaths = [...ciWorkflow.matchAll(/^      - '([^']+)'$/gm)].map((m) => m[1]);
  assert.ok(pushPaths.length > 0, 'push.paths must be present');
  for (const entry of pushPaths) {
    if (!entry.includes('*')) {
      assert.ok(existsSync(new URL(entry, root)), `push.paths entry ${entry} must exist in the repository`);
    }
  }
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
  const expectedStrategy = [
    '    strategy:',
    '      fail-fast: false',
    '      matrix:',
    '        shard: [1, 2, 3, 4]',
  ].join('\n');

  const expectedSeedDatesStrategy = [
    '    strategy:',
    '      fail-fast: false',
    '      matrix:',
    '        utc:',
    "          - '2027-01-02 05:00:00'",
    "          - '2027-01-08 05:00:00'",
    "          - '2027-01-31 05:00:00'",
  ].join('\n');

  for (const [label, workflow, artifactPrefix] of [
    ['ci.yml', ciWorkflow, 'test-timings-integration-'],
    ['nightly.yml', nightlyWorkflow, 'nightly-test-timings-integration-'],
  ]) {
    const jobs = parseJobs(workflow);
    const job = jobs.get('integration');
    assert.ok(job, `${label}: integration job must exist`);
    assert.equal(parseStrategy(job), expectedStrategy, `${label}: integration strategy block mismatch`);
    for (const [otherName, otherBody] of jobs) {
      if (otherName === 'integration') continue;
      if (label === 'nightly.yml' && otherName === 'seed-dates') {
        assert.equal(
          parseStrategy(otherBody),
          expectedSeedDatesStrategy,
          'nightly.yml: seed-dates strategy block mismatch',
        );
        continue;
      }
      assert.equal(parseStrategy(otherBody), null, `${label}: ${otherName} must not declare a strategy block`);
    }
    const denominator = Number(job.match(/--shard=\$\{\{ matrix\.shard \}\}\/(\d+)/)?.[1]);
    assert.equal(denominator, 4, `${label}: integration shard denominator must be 4`);
    assert.match(job, /--maxWorkers=4/, `${label}: integration must run with 4 workers`);
    assert.doesNotMatch(job, /--passWithNoTests/, `${label}: full integration shards must not pass with no tests`);
    assert.match(
      job,
      new RegExp(`name: ${artifactPrefix}\\$\\{\\{ matrix\\.shard \\}\\}`),
      `${label}: integration artifact name mismatch`,
    );
  }
  const ciJobs = parseJobs(ciWorkflow);
  assert.match(
    ciJobs.get('integration'),
    /if: needs\.select\.outputs\.run == 'true' && needs\.select\.outputs\.paths != 'NONE'/,
  );
  assert.match(ciJobs.get('http-contract'), /run: pnpm test:http --maxWorkers=4/);
  for (const configPath of ['../../test/config/jest.integration.cjs', '../../test/config/jest.http.cjs']) {
    const config = require(configPath);
    assert.equal(config.workerIdleMemoryLimit, '2048MB', `${configPath} must recycle 4-worker processes at 2048MB`);
  }
  assert.match(
    ciWorkflow,
    /needs: \[quality, http-contract, integration, integration-inband, integration-release-clock, e2e-smoke, flows\]/,
  );
});

test('CI and nightly never hide failures, run the exact command per job, and scope TEST_SKIP_RELEASE_CLOCK properly', () => {
  for (const [label, workflow] of [
    ['ci.yml', ciWorkflow],
    ['nightly.yml', nightlyWorkflow],
  ]) {
    assert.doesNotMatch(workflow, /continue-on-error/, `${label} must not use continue-on-error`);
    const jobs = parseJobs(workflow);
    assert.match(
      jobs.get('integration'),
      /TEST_SKIP_RELEASE_CLOCK: '1'/,
      `${label}: integration must set TEST_SKIP_RELEASE_CLOCK`,
    );
    assert.match(
      jobs.get('integration-inband'),
      /TEST_SKIP_RELEASE_CLOCK: '1'/,
      `${label}: integration-inband must set TEST_SKIP_RELEASE_CLOCK`,
    );
    assert.doesNotMatch(
      jobs.get('integration-release-clock'),
      /TEST_SKIP_RELEASE_CLOCK/,
      `${label}: integration-release-clock must not set TEST_SKIP_RELEASE_CLOCK`,
    );
  }

  const expectedRuns = [
    ['ci.yml', ciWorkflow, 'http-contract', [['pnpm test:http --maxWorkers=4']]],
    [
      'ci.yml',
      ciWorkflow,
      'integration',
      [['pnpm build'], ['pnpm test:integration --maxWorkers=4 --shard=${{ matrix.shard }}/4']],
    ],
    [
      'ci.yml',
      ciWorkflow,
      'integration-inband',
      [['pnpm build'], ['pnpm test:integration:timing'], ['pnpm test:integration:serial']],
    ],
    ['ci.yml', ciWorkflow, 'integration-release-clock', [['pnpm build'], ['pnpm test:integration:release-clock']]],
    ['ci.yml', ciWorkflow, 'e2e-smoke', [['pnpm test:e2e']]],
    ['ci.yml', ciWorkflow, 'flows', [['pnpm test:flows']]],
    [
      'nightly.yml',
      nightlyWorkflow,
      'integration',
      [['pnpm build'], ['pnpm test:integration --maxWorkers=4 --shard=${{ matrix.shard }}/4']],
    ],
    [
      'nightly.yml',
      nightlyWorkflow,
      'integration-inband',
      [['pnpm build'], ['pnpm test:integration:timing'], ['pnpm test:integration:serial'], ['pnpm test:e2e']],
    ],
    [
      'nightly.yml',
      nightlyWorkflow,
      'integration-release-clock',
      [['pnpm build'], ['pnpm test:integration:release-clock']],
    ],
    ['nightly.yml', nightlyWorkflow, 'flows', [['pnpm test:flows']]],
    ['nightly.yml', nightlyWorkflow, 'mutation', [['pnpm test:mutation']]],
    [
      'nightly.yml',
      nightlyWorkflow,
      'seed-dates',
      [
        ['pnpm build'],
        [
          'pnpm test:integration --maxWorkers=2 --runTestsByPath test/integration/installation/seed.integration-spec.ts test/integration/installation/seed-rerun.integration-spec.ts test/integration/installation/seed-history.integration-spec.ts',
        ],
      ],
    ],
  ];
  for (const [label, workflow, jobName, expected] of expectedRuns) {
    const body = parseJobs(workflow).get(jobName);
    assert.ok(body, `${label}: job ${jobName} must exist`);
    const actual = parseSteps(body)
      .filter((s) => s.runLines.length > 0)
      .map((s) => s.runLines);
    assert.deepEqual(actual, expected, `${label}: ${jobName} run commands mismatch`);
  }

  const qualityRuns = parseSteps(parseJobs(ciWorkflow).get('quality'))
    .filter((s) => s.runLines.length > 0)
    .map((s) => [s.name, s.runLines]);
  assert.deepEqual(qualityRuns, [
    ['Run local quality gate', ['pnpm check']],
    ['Verify targeted mutation anchors', ['node --test scripts/verify/targeted-mutation.test.mjs']],
    [
      'Check Prisma schema against committed migrations',
      [
        'docker exec -i -e PGPASSWORD "${{ job.services.postgres.id }}" psql -X -h 127.0.0.1 -U ci_integration -d postgres -v ON_ERROR_STOP=1 -c \'CREATE DATABASE slm_ci_migration_drift;\'',
        'pnpm exec prisma migrate deploy',
        'pnpm exec prisma migrate diff --from-config-datasource --to-schema prisma --exit-code',
      ],
    ],
    ['Validate Compose configuration', ['docker compose config --quiet']],
    [
      'Validate production Compose configuration',
      [
        ': > .env.app',
        'printf \'POSTGRES_PASSWORD=ci-placeholder-bootstrap\\nDATABASE_DEPLOY_PASSWORD=ci-placeholder-deploy\\nDATABASE_RUNTIME_PASSWORD=ci-placeholder-runtime\\nREDIS_PASSWORD=ci-placeholder-redis\\n\' > "$RUNNER_TEMP/prod.env"',
        'docker compose --env-file "$RUNNER_TEMP/prod.env" -f docker-compose.prod.yml --profile deploy --profile admin config --quiet',
        'grep -v RUNTIME "$RUNNER_TEMP/prod.env" > "$RUNNER_TEMP/prod-missing.env"',
        'if docker compose --env-file "$RUNNER_TEMP/prod-missing.env" -f docker-compose.prod.yml config --quiet 2>/dev/null; then',
        "echo 'docker-compose.prod.yml accepted a missing DATABASE_RUNTIME_PASSWORD' >&2",
        'exit 1',
        'fi',
        'grep -v \'^REDIS_PASSWORD=\' "$RUNNER_TEMP/prod.env" > "$RUNNER_TEMP/prod-missing-redis.env"',
        'if docker compose --env-file "$RUNNER_TEMP/prod-missing-redis.env" -f docker-compose.prod.yml config --quiet 2>/dev/null; then',
        "echo 'docker-compose.prod.yml accepted a missing REDIS_PASSWORD' >&2",
        'exit 1',
        'fi',
        'rm .env.app',
      ],
    ],
    ['Verify OpenAPI export', ['pnpm openapi:export', 'git diff --exit-code -- openapi.json']],
    ['Audit production dependencies', ['pnpm audit --prod --audit-level high']],
  ]);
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

test('CI event-by-job matrix, triggers, select outputs/SKIP_DEPLOY_DEV, step ifs, checkout refs, nightly job ifs, and release clock', () => {
  const ciJobs = parseJobs(ciWorkflow);
  const nightlyJobs = parseJobs(nightlyWorkflow);

  // (h) on: of ci.yml
  const onBlock = ciWorkflow.match(/^on:\n([\s\S]*?)(?=^[a-z_]+:)/m)?.[1];
  assert.ok(onBlock, 'ci.yml on: block must exist');
  const triggers = [...onBlock.matchAll(/^  ([a-z_]+):/gm)].map((m) => m[1]);
  assert.deepEqual(triggers, ['pull_request', 'push', 'workflow_dispatch']);

  const prBlock = onBlock.match(/^  pull_request:\n([\s\S]*?)(?=^  [a-z_]+:)/m)?.[1]?.trim();
  assert.equal(prBlock, 'branches: [dev]', 'pull_request must only specify branches: [dev] without path/type filters');

  const pushBlock = onBlock.match(/^  push:\n([\s\S]*?)(?=^  [a-z_]+:)/m)?.[1];
  assert.ok(pushBlock, 'push trigger block must exist');
  assert.match(pushBlock, /^    branches: \[main, dev\]$/m, 'push must target [main, dev]');
  assert.match(pushBlock, /'nest-cli\.json'/, 'push paths must include nest-cli.json');
  assert.match(pushBlock, /'Caddyfile'/, 'push paths must include Caddyfile');
  assert.match(pushBlock, /'eslint-suppressions\.json'/, 'push paths must include eslint-suppressions.json');
  assert.doesNotMatch(pushBlock, /\*watched/, 'push paths must not reference removed &watched anchor');

  const dispatchBlock = onBlock.match(/^  workflow_dispatch:(.*)$/m)?.[1]?.trim();
  assert.equal(dispatchBlock, '', 'workflow_dispatch in ci.yml must remain plain');

  // (b) four outputs of select and exact SKIP_DEPLOY_DEV line
  const selectJob = ciJobs.get('select');
  assert.ok(selectJob, 'select job must exist');
  const outputsBlock = selectJob.match(/^    outputs:\n([\s\S]*?)(?=^    [a-z_-]+:)/m)?.[1];
  assert.ok(outputsBlock, 'select outputs block must exist');
  const selectOutputs = Object.fromEntries(
    [...outputsBlock.matchAll(/^      ([a-z0-9_-]+):\s*(.+)$/gm)].map(([, k, v]) => [k, v.trim()]),
  );
  assert.deepEqual(selectOutputs, {
    paths: '${{ steps.select.outputs.paths }}',
    serial: '${{ steps.select.outputs.serial }}',
    timing: '${{ steps.select.outputs.timing }}',
    run: '${{ steps.select.outputs.run }}',
  });
  const skipLines = [...selectJob.matchAll(/^\s+SKIP_DEPLOY_DEV:\s*(.+)$/gm)].map((m) => m[1].trim());
  assert.deepEqual(skipLines, [
    "${{ github.repository == 'WDP301-FA26-GR8/BE' && github.ref == 'refs/heads/dev' && github.event_name == 'push' }}",
  ]);
  assert.match(selectJob, /fetch-depth: 0/);
  assert.match(selectJob, /node scripts\/ci\/select-suites\.mjs "\$BASE" "\$GITHUB_SHA"/);
  assert.match(selectJob, /PATHS=ALL\n\s+SERIAL=SERIAL\n\s+TIMING=TIMING/);
  assert.match(selectJob, /PATHS="\$\(sed -n 1p/);
  assert.match(selectJob, /SERIAL="\$\(sed -n 2p/);
  assert.match(selectJob, /TIMING="\$\(sed -n 3p/);

  // (a) exact step-level if: list for every job in both workflows
  const expectedCiStepIfs = {
    select: [],
    quality: [['Keep test timings', 'always()']],
    'http-contract': [['Keep test timings', 'always()']],
    integration: [['Keep test timings', 'always()']],
    'integration-inband': [
      ['Run integration tests that bound wall-clock time (in band)', "needs.select.outputs.timing == 'TIMING'"],
      ['Run integration tests that share the cluster (in band)', "needs.select.outputs.serial == 'SERIAL'"],
      ['Keep test timings', 'always()'],
    ],
    'integration-release-clock': [
      ['Restore the runner clock', 'always()'],
      ['Keep test timings', 'always()'],
    ],
    'e2e-smoke': [['Keep test timings', 'always()']],
    flows: [['Keep test timings', 'always()']],
    deploy: [],
  };
  assert.deepEqual([...ciJobs.keys()], Object.keys(expectedCiStepIfs));
  for (const [name, expected] of Object.entries(expectedCiStepIfs)) {
    assert.deepEqual(stepIfsOf(ciJobs.get(name)), expected, `ci.yml ${name}: step if list mismatch`);
  }

  const expectedNightlyStepIfs = {
    integration: [['Keep test timings', 'always()']],
    'integration-inband': [['Keep test timings', 'always()']],
    'integration-release-clock': [
      ['Restore the runner clock', 'always()'],
      ['Keep test timings', 'always()'],
    ],
    flows: [['Keep test timings', 'always()']],
    mutation: [],
    'seed-dates': [
      ['Restore the runner clock', 'always()'],
      ['Keep test timings', 'always()'],
    ],
  };
  assert.deepEqual([...nightlyJobs.keys()], Object.keys(expectedNightlyStepIfs));
  for (const [name, expected] of Object.entries(expectedNightlyStepIfs)) {
    assert.deepEqual(stepIfsOf(nightlyJobs.get(name)), expected, `nightly.yml ${name}: step if list mismatch`);
  }

  // (e) checkout step: ci.yml must NOT have ref:, nightly.yml MUST have ref: ${{ inputs.ref || 'dev' }}
  for (const [name, body] of ciJobs) {
    if (name === 'deploy') continue;
    const checkouts = parseSteps(body).filter((s) => s.uses === 'actions/checkout@v4');
    assert.equal(checkouts.length, 1, `ci.yml ${name}: expected exactly one checkout step`);
    assert.doesNotMatch(checkouts[0].raw, /^\s+ref:/m, `ci.yml ${name}: checkout must not override ref`);
  }
  for (const [name, body] of nightlyJobs) {
    const checkouts = parseSteps(body).filter((s) => s.uses === 'actions/checkout@v4');
    assert.equal(checkouts.length, 1, `nightly.yml ${name}: expected exactly one checkout step`);
    assert.match(
      checkouts[0].raw,
      /^\s+ref:\s*\$\{\{ inputs\.ref \|\| 'dev' \}\}$/m,
      `nightly.yml ${name}: checkout must pin ref to inputs.ref || 'dev'`,
    );
  }

  // (f) job-level if: of ci.yml and nightly.yml (every existing nightly job checks !inputs.seed_dates_only; seed-dates has no if)
  const ifLineOf = (jobs, name) =>
    jobs
      .get(name)
      ?.match(/^    if: (.+)$/m)?.[1]
      ?.trim();
  const expectedCiJobIf = {
    select: undefined,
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
  for (const [name, expected] of Object.entries(expectedCiJobIf)) {
    assert.equal(ifLineOf(ciJobs, name), expected, `ci.yml ${name} job if mismatch`);
  }
  const nightlyOnBlock = nightlyWorkflow.match(/^on:\n([\s\S]*?)(?=^[a-z_]+:)/m)?.[1] ?? '';
  assert.match(
    nightlyOnBlock,
    /seed_dates_only:\n\s+description:[^\n]+\n\s+required: false\n\s+default: false\n\s+type: boolean/,
    'nightly.yml must declare seed_dates_only boolean workflow_dispatch input defaulting to false',
  );
  const expectedNightlyJobIf = {
    integration: '${{ !inputs.seed_dates_only }}',
    'integration-inband': '${{ !inputs.seed_dates_only }}',
    'integration-release-clock': '${{ !inputs.seed_dates_only }}',
    flows: '${{ !inputs.seed_dates_only }}',
    mutation: '${{ !inputs.seed_dates_only }}',
    'seed-dates': undefined,
  };
  assert.deepEqual([...nightlyJobs.keys()], Object.keys(expectedNightlyJobIf));
  for (const [name, expected] of Object.entries(expectedNightlyJobIf)) {
    assert.equal(ifLineOf(nightlyJobs, name), expected, `nightly.yml ${name} job if mismatch`);
  }

  // (g) integration-release-clock keeps 2026-12-26 05:00:00; flows uses real clock (no test-clock); seed-dates uses matrix.utc
  for (const [label, jobs] of [
    ['ci.yml', ciJobs],
    ['nightly.yml', nightlyJobs],
  ]) {
    const releaseSteps = parseSteps(jobs.get('integration-release-clock'));
    const setIdx = releaseSteps.findIndex((s) => s.uses === './.github/actions/test-clock' && /^\s+utc:/m.test(s.raw));
    const runIdx = releaseSteps.findIndex((s) => s.runLines.includes('pnpm test:integration:release-clock'));
    const restoreIdx = releaseSteps.findIndex(
      (s) => s.uses === './.github/actions/test-clock' && !/^\s+utc:/m.test(s.raw),
    );
    assert.ok(
      setIdx >= 0 && runIdx > setIdx && restoreIdx > runIdx,
      `${label} integration-release-clock: clock step order mismatch`,
    );
    assert.match(
      releaseSteps[setIdx].raw,
      /^\s+utc:\s*'2026-12-26 05:00:00'$/m,
      `${label} integration-release-clock: release clock must be '2026-12-26 05:00:00'`,
    );
    assert.match(
      releaseSteps[setIdx].raw,
      /^\s+postgres:\s*\$\{\{ job\.services\.postgres\.id \}\}$/m,
      `${label} integration-release-clock: release clock must target postgres service`,
    );
    assert.deepEqual(
      releaseSteps[restoreIdx].ifs,
      ['always()'],
      `${label} integration-release-clock: clock restore must run always()`,
    );

    const flowSteps = parseSteps(jobs.get('flows'));
    assert.equal(
      flowSteps.filter((s) => s.uses === './.github/actions/test-clock').length,
      0,
      `${label} flows: must run on real clock without ./.github/actions/test-clock`,
    );
  }

  const seedDatesJob = nightlyJobs.get('seed-dates');
  assert.ok(seedDatesJob, 'nightly.yml: seed-dates job must exist');
  assert.doesNotMatch(seedDatesJob, /^\s+needs:/m, 'nightly.yml seed-dates: must not declare needs');
  assert.equal(parseTimeout(seedDatesJob), 40, 'nightly.yml seed-dates: timeout-minutes must be 40');
  assert.doesNotMatch(seedDatesJob, /TEST_SKIP_RELEASE_CLOCK/, 'nightly.yml seed-dates: must not skip release clock');
  assert.match(
    seedDatesJob,
    /name: nightly-test-timings-seed-dates-\$\{\{ strategy\.job-index \}\}/,
    'nightly.yml seed-dates: artifact name must include strategy.job-index',
  );
  const seedDatesSteps = parseSteps(seedDatesJob);
  const sdSetIdx = seedDatesSteps.findIndex(
    (s) => s.uses === './.github/actions/test-clock' && /^\s+utc:/m.test(s.raw),
  );
  const sdRunIdx = seedDatesSteps.findIndex((s) =>
    s.runLines.includes(
      'pnpm test:integration --maxWorkers=2 --runTestsByPath test/integration/installation/seed.integration-spec.ts test/integration/installation/seed-rerun.integration-spec.ts test/integration/installation/seed-history.integration-spec.ts',
    ),
  );
  const sdRestoreIdx = seedDatesSteps.findIndex(
    (s) => s.uses === './.github/actions/test-clock' && !/^\s+utc:/m.test(s.raw),
  );
  assert.ok(sdSetIdx >= 0 && sdRunIdx > sdSetIdx && sdRestoreIdx > sdRunIdx, 'nightly.yml seed-dates: step order');
  assert.match(
    seedDatesSteps[sdSetIdx].raw,
    /^\s+utc:\s*\$\{\{ matrix\.utc \}\}$/m,
    'nightly.yml seed-dates: clock utc must come from matrix.utc',
  );
  assert.match(
    seedDatesSteps[sdSetIdx].raw,
    /^\s+postgres:\s*\$\{\{ job\.services\.postgres\.id \}\}$/m,
    'nightly.yml seed-dates: clock must target postgres service',
  );
  assert.deepEqual(seedDatesSteps[sdRestoreIdx].ifs, ['always()'], 'nightly.yml seed-dates: restore must run always()');

  const flowsJob = ciJobs.get('flows');
  assert.doesNotMatch(flowsJob, /inputs\.ref/, 'flows job in ci.yml must not reference inputs.ref');
  assert.match(flowsJob, /name: test-timings-flows/);

  // B4 timeout-minutes floors and exact parity between test/README.md table and both workflows
  const minTimeouts = {
    quality: 28,
    'http-contract': 11,
    integration: 35,
    'integration-inband': 15,
    'integration-release-clock': 6,
    flows: 9,
  };
  for (const [jobName, floor] of Object.entries(minTimeouts)) {
    const ciTimeout = parseTimeout(ciJobs.get(jobName));
    assert.ok(ciTimeout !== null && ciTimeout >= floor, `ci.yml ${jobName}: timeout-minutes (${ciTimeout}) < ${floor}`);
    if (nightlyJobs.has(jobName)) {
      const nightlyFloor = jobName === 'integration-inband' ? 18 : floor;
      const nightlyTimeout = parseTimeout(nightlyJobs.get(jobName));
      assert.ok(
        nightlyTimeout !== null && nightlyTimeout >= nightlyFloor,
        `nightly.yml ${jobName}: timeout-minutes (${nightlyTimeout}) < ${nightlyFloor}`,
      );
    }
  }

  const testReadme = readFileSync(new URL('../../test/README.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const readmeTableRows = [
    ...testReadme.matchAll(/^\|\s*`([a-z0-9-]+)`[^|]*\|[^|]*\|\s*`(\d+)`(?:\s*\(`(\d+)`\s*nightly\))?\s*\|$/gm),
  ];
  assert.equal(readmeTableRows.length, 7, 'test/README.md timeout-minutes table must list all 7 ci.yml test jobs');
  for (const [, jobName, ciMinRaw, nightlyMinRaw] of readmeTableRows) {
    const ciExpected = Number(ciMinRaw);
    const nightlyExpected = nightlyMinRaw ? Number(nightlyMinRaw) : ciExpected;
    assert.equal(
      parseTimeout(ciJobs.get(jobName)),
      ciExpected,
      `ci.yml ${jobName} timeout-minutes must match test/README.md (${ciExpected})`,
    );
    if (nightlyJobs.has(jobName)) {
      assert.equal(
        parseTimeout(nightlyJobs.get(jobName)),
        nightlyExpected,
        `nightly.yml ${jobName} timeout-minutes must match test/README.md (${nightlyExpected})`,
      );
    }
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
