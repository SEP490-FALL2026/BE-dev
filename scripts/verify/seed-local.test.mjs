import { strict as assert } from 'node:assert';
import { EventEmitter } from 'node:events';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { main, createChildRunner, needsBuild } from '../dev/seed-local.mjs';

const roots = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});
const protocol = (state = 'INSTALLED', extra = '') =>
  `STATE\t${state}\nORGANIZATION\tDemo\nFIXTURE_ORGANIZATION\tyes\nENVIRONMENT\tLOCAL_TEST\nCOUNTS\tdepartments=9\taccounts=22\n${extra}`;
function world(options = {}) {
  const root = mkdtempSync(join(tmpdir(), 'slm-local-seed-'));
  roots.push(root);
  const configuration = {
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://owner@localhost/demo',
    PORT: '3111',
    SEED_SUPER_ADMIN_PASSWORD: 'a long operator test password',
    SEED_DEMO_ACCOUNT_PASSWORD: 'a long demo test password',
    SEED_READY_TIMEOUT_SECONDS: '.001',
    ...options.settings,
  };
  writeFileSync(
    join(root, '.env.seed.local'),
    Object.entries(configuration)
      .map(([key, value]) => `${key}=${value}`)
      .join('\n'),
  );
  const calls = [],
    output = [],
    delays = [];
  let environment;
  const runner = {
    run: async (command, args, input) => {
      calls.push({ command, args, input });
      if (args.includes('check')) return options.check || { code: 2, stdout: protocol() };
      return {
        code: options.fail?.(args) ? 1 : args.includes('apply') ? options.applyCode || 0 : 0,
        stdout: args.includes('apply') ? 'seed report' : '',
      };
    },
    start: (_command, args) => calls.push({ start: args }),
    close: async () => calls.push({ close: true }),
  };
  const dependencies = {
    root,
    parentEnvironment: options.parentEnvironment,
    runnerFactory: (_root, env) => {
      environment = env;
      return runner;
    },
    probe: async (_url, ready) => (ready ? options.ready !== false : options.portBusy === true),
    needsBuild: () => options.build === true,
    output: (line) => output.push(line),
    ask: async () => options.answer ?? '',
    delay: async (ms) => {
      delays.push(ms);
      calls.push({ delay: ms });
    },
  };
  return {
    calls,
    output,
    delays,
    configuration,
    env: () => environment,
    run: (argv = []) => main(argv, dependencies),
    root,
  };
}

for (const settings of [
  { NODE_ENV: 'test' },
  { NODE_ENV: 'production' },
  { NODE_ENV: '' },
  { DATABASE_URL: '' },
  { DATABASE_URL: 'postgresql://owner@remote/db' },
  { SEED_DEMO_ACCOUNT_PASSWORD: '' },
])
  test('guards refuse before spawning any process', async () => {
    const h = world({ settings });
    assert.equal(await h.run(), 3);
    assert.equal(h.calls.length, 0);
  });
test('busy API port refuses before build or check', async () => {
  const h = world({ portBusy: true, build: true });
  assert.equal(await h.run(), 3);
  assert.equal(h.calls.length, 0);
});
for (const answer of ['', 'wrong', 'c'])
  test(`confirmation handles ${JSON.stringify(answer)} for incomplete installation`, async () => {
    const h = world({ answer, check: { code: 2, stdout: protocol('INCOMPLETE') } });
    assert.equal(await h.run(), answer === '' ? 0 : 3);
    assert.equal(h.calls.filter((call) => call.args?.includes('reset')).length, 0);
  });
test('correct reset orders check/reset/deploy/start/apply/cleanup and hides passwords', async () => {
  const h = world();
  assert.equal(await h.run(['--confirm-reset', 'demo']), 0);
  assert.deepEqual(
    h.calls.map((call) =>
      call.args?.includes('check')
        ? 'check'
        : call.args?.includes('reset')
          ? 'reset'
          : call.args?.includes('deploy')
            ? 'deploy'
            : call.start?.[0] || (call.args?.includes('apply') ? 'apply' : 'close'),
    ),
    ['check', 'reset', 'deploy', 'dist/main', 'dist/worker', 'apply', 'close'],
  );
  assert(h.calls.find((call) => call.args?.includes('apply')).args.includes('--allow-bootstrap'));
  assert(
    !JSON.stringify(h.calls.map(({ input, ...rest }) => rest)).includes(h.configuration.SEED_SUPER_ADMIN_PASSWORD),
  );
  assert(!h.output.join('').includes(h.configuration.SEED_DEMO_ACCOUNT_PASSWORD));
});
test('continuation skips reset and preserves apply exit status', async () => {
  const h = world({ applyCode: 4 });
  assert.equal(await h.run(['--continue']), 4);
  assert(!h.calls.some((call) => call.args?.includes('reset')));
});
for (const state of ['EMPTY', 'NOT_MIGRATED'])
  test(`migrates ${state} without prompting or resetting`, async () => {
    const h = world({ check: { code: state === 'EMPTY' ? 0 : 3, stdout: protocol(state) } });
    assert.equal(await h.run(), 0);
    assert(!h.calls.some((call) => call.args?.includes('reset')));
  });
test('check failure permits reset only, and only after the passwords passed', async () => {
  const failed = world({ check: { code: 1, stdout: 'SECRETS\tok\n' } });
  assert.equal(await failed.run(['--confirm-reset', 'demo']), 0);
  assert(failed.calls.some((call) => call.args?.includes('reset')));
  const unverified = world({ check: { code: 1, stdout: '' } });
  assert.equal(await unverified.run(['--confirm-reset', 'demo']), 3);
  assert(!unverified.calls.some((call) => call.args?.includes('reset')));
  const continuation = world({ check: { code: 1, stdout: `SECRETS\tok\n${protocol()}` } });
  assert.equal(await continuation.run(['--continue']), 3);
});
for (const environment of ['SHARED', 'UNKNOWN'])
  for (const argv of [['--confirm-reset', 'demo'], ['--continue']])
    test(`an installation recorded as ${environment} refuses ${argv[0]} before any write`, async () => {
      const h = world({ check: { code: 2, stdout: protocol().replace('LOCAL_TEST', environment) } });
      assert.equal(await h.run(argv), 3);
      assert.deepEqual(
        h.calls.filter((call) => call.args && !call.args.includes('check')),
        [],
      );
    });
test('the chosen Super Admin email reaches check and apply, and stays out of the child environment', async () => {
  const h = world({ settings: { SEED_SUPER_ADMIN_EMAIL: 'owner@example.com' } });
  assert.equal(await h.run(['--continue']), 0);
  for (const mode of ['check', 'apply']) {
    const args = h.calls.find((call) => call.args?.includes(mode)).args;
    assert.equal(args[args.indexOf('--super-admin-email') + 1], 'owner@example.com');
  }
  assert.equal(h.env().SEED_SUPER_ADMIN_EMAIL, undefined);
  const plain = world();
  assert.equal(await plain.run(['--continue']), 0);
  assert(!plain.calls.some((call) => call.args?.includes('--super-admin-email')));
});
test('--fixture reaches apply only and a malformed id is refused', async () => {
  const h = world();
  assert.equal(await h.run(['--fixture', 'shared-demo-v5', '--continue']), 0);
  const apply = h.calls.find((call) => call.args?.includes('apply')).args;
  assert.equal(apply[apply.indexOf('--fixture') + 1], 'shared-demo-v5');
  assert(!h.calls.find((call) => call.args?.includes('check')).args.includes('--fixture'));
  const plain = world();
  assert.equal(await plain.run(['--continue']), 0);
  assert(!plain.calls.some((call) => call.args?.includes('--fixture')));
  const bad = world();
  assert.equal(await bad.run(['--fixture', '../x', '--continue']), 3);
  assert(!bad.calls.some((call) => call.args?.includes('apply')));
});
test('--reset confirms the database of .env.seed.local without a prompt, and only for ENVIRONMENT=LOCAL_TEST', async () => {
  const h = world({ settings: { ENVIRONMENT: 'LOCAL_TEST' }, answer: 'never asked' });
  assert.equal(await h.run(['--reset']), 0);
  assert(h.calls.some((call) => call.args?.includes('reset')));
  assert(h.calls.some((call) => call.args?.includes('apply')));
  for (const settings of [{}, { ENVIRONMENT: 'SHARED' }]) {
    const refused = world({ settings });
    assert.equal(await refused.run(['--reset']), 3);
    assert.equal(refused.calls.length, 0);
  }
  const both = world({ settings: { ENVIRONMENT: 'LOCAL_TEST' } });
  assert.equal(await both.run(['--reset', '--continue']), 3);
  assert.equal(both.calls.length, 0);
});
test('--reset still refuses an installation that is not a local test one, a busy API port and a remote database', async () => {
  const shared = world({
    settings: { ENVIRONMENT: 'LOCAL_TEST' },
    check: { code: 2, stdout: protocol().replace('LOCAL_TEST', 'SHARED') },
  });
  assert.equal(await shared.run(['--reset']), 3);
  assert(!shared.calls.some((call) => call.args?.includes('reset')));
  const busy = world({ settings: { ENVIRONMENT: 'LOCAL_TEST' }, portBusy: true });
  assert.equal(await busy.run(['--reset']), 3);
  assert.equal(busy.calls.length, 0);
  const remote = world({ settings: { ENVIRONMENT: 'LOCAL_TEST', DATABASE_URL: 'postgresql://owner@remote/db' } });
  assert.equal(await remote.run(['--reset']), 3);
  assert.equal(remote.calls.length, 0);
});
for (const NODE_ENV of ['test', 'production', ''])
  test(`--reset refuses NODE_ENV=${JSON.stringify(NODE_ENV)} before spawning any process`, async () => {
    const h = world({ settings: { ENVIRONMENT: 'LOCAL_TEST', NODE_ENV } });
    assert.equal(await h.run(['--reset']), 3);
    assert.equal(h.calls.length, 0);
  });
test('--reset does not reset when the check failed (exit 1): the database name is typed with --confirm-reset instead (M-1)', async () => {
  const failed = world({ settings: { ENVIRONMENT: 'LOCAL_TEST' }, check: { code: 1, stdout: 'SECRETS\tok\n' } });
  assert.equal(await failed.run(['--reset']), 3);
  assert(!failed.calls.some((call) => call.args?.includes('reset')));
  assert(!failed.calls.some((call) => call.args?.includes('deploy')));
  assert(failed.output.some((line) => line.includes('--confirm-reset')));
  // The typed name still works for the same failed check (a broken schema is exactly when a reset is the way out).
  const typed = world({ check: { code: 1, stdout: 'SECRETS\tok\n' } });
  assert.equal(await typed.run(['--confirm-reset', 'demo']), 0);
  assert(typed.calls.some((call) => call.args?.includes('reset')));
});
test('--reset names the database and waits 3 seconds before the reset; a typed confirmation does not wait (M-2)', async () => {
  const h = world({ settings: { ENVIRONMENT: 'LOCAL_TEST' } });
  assert.equal(await h.run(['--reset']), 0);
  const order = h.calls.map((call) =>
    call.delay !== undefined ? `delay:${call.delay}` : call.args?.includes('reset') ? 'reset' : '',
  );
  assert(order.indexOf('delay:3000') >= 0 && order.indexOf('delay:3000') < order.indexOf('reset'));
  assert(h.output.some((line) => line.includes('demo') && line.includes('3')));
  const typed = world();
  assert.equal(await typed.run(['--confirm-reset', 'demo']), 0);
  assert(!typed.delays.includes(3000));
});
test('--reset prints no password', async () => {
  const h = world({ settings: { ENVIRONMENT: 'LOCAL_TEST' } });
  await h.run(['--reset']);
  assert(!h.output.join(' ').includes(h.configuration.SEED_DEMO_ACCOUNT_PASSWORD));
  assert(!h.output.join(' ').includes(h.configuration.SEED_SUPER_ADMIN_PASSWORD));
});
test('the pnpm separator is accepted before the options', async () => {
  const h = world();
  assert.equal(await h.run(['--', '--continue']), 0);
});
test('a failed child names its step', async () => {
  const h = world({ fail: (args) => args.includes('deploy') });
  assert.equal(await h.run(['--continue']), 1);
  assert(h.output.includes('prisma migrate deploy failed (exit 1).'));
  assert(!h.calls.some((call) => call.args?.includes('apply')));
});
test('another organization rejects continuation', async () => {
  const h = world({ check: { code: 2, stdout: protocol().replace('yes', 'no') } });
  assert.equal(await h.run(['--continue']), 3);
});
test('weak-password check never resets and removes inherited Prisma consent from children', async () => {
  const key = 'PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION';
  const h = world({
    parentEnvironment: { [key]: 'simulated inherited value' },
    check: { code: 3, stdout: 'REFUSED\tSECRETS\tTOO_SHORT\n' },
  });
  assert.equal(await h.run(['--confirm-reset', 'demo']), 3);
  assert(!h.calls.some((call) => call.args?.includes('reset')));
  assert(h.output.includes('REFUSED\tSECRETS\tTOO_SHORT'));
  assert.equal(h.env()[key], undefined);
  assert.equal(h.env().SEED_SUPER_ADMIN_PASSWORD, undefined);
  assert.equal(h.env().SEED_DEMO_ACCOUNT_PASSWORD, undefined);
  assert.equal(h.env().DATABASE_URL, h.configuration.DATABASE_URL);
  assert.equal(h.env().DOTENV_CONFIG_PATH, join(h.root, '.env.seed.local'));
});
test('stale build runs first and readiness timeout stops both children', async () => {
  const h = world({ build: true, ready: false });
  assert.equal(await h.run(['--continue']), 1);
  assert.equal(h.calls[0].command, 'pnpm');
  assert.equal(h.calls.at(-1).close, true);
  assert(!h.calls.some((call) => call.args?.includes('apply')));
});
test('build freshness compares dist against source/prisma', () => {
  const h = world();
  assert(needsBuild(h.root));
  mkdirSync(join(h.root, 'dist'));
  mkdirSync(join(h.root, 'src'));
  writeFileSync(join(h.root, 'src/a.ts'), '');
  writeFileSync(join(h.root, 'dist/cli.js'), '');
  utimesSync(join(h.root, 'dist/cli.js'), new Date(0), new Date(0));
  assert(needsBuild(h.root));
});
test('SIGINT stops registered children and prevents further spawning', async () => {
  const child = new EventEmitter();
  child.stdin = { on() {}, end() {} };
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  let killed = 0;
  const previous = process.exitCode;
  const runner = createChildRunner(
    '.',
    {},
    () => child,
    () => {
      killed++;
      child.emit('close', 0);
    },
  );
  try {
    runner.start('fake-node', []);
    process.emit('SIGINT');
    assert(runner.aborted);
    assert.equal(killed, 1);
    assert.throws(() => runner.start('fake-node', []));
  } finally {
    await runner.close();
    process.exitCode = previous;
  }
});
