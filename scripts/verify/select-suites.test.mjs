import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { selectSuites } from '../ci/select-suites.mjs';

const cliPath = fileURLToPath(new URL('../ci/select-suites.mjs', import.meta.url));

function runCli(args, cwd) {
  return execFileSync(process.execPath, [cliPath, ...args], { cwd, encoding: 'utf8' });
}

function withTempGitRepo(run) {
  const dir = mkdtempSync(join(tmpdir(), 'slm-select-suites-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  try {
    git('init', '-b', 'main');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test User');
    mkdirSync(join(dir, 'src'), { recursive: true });
    mkdirSync(join(dir, 'docs'), { recursive: true });
    writeFileSync(join(dir, 'src', 'x.ts'), 'export const x = 1;\n');
    git('add', '.');
    git('commit', '-m', 'init');
    const base = git('rev-parse', 'HEAD');
    return run({ dir, git, base });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// SPEC B4 / D27-17: the 6 scenarios of affected-modules.test.mjs now return ALL except docs-only (.md).
test('1. a module change runs ALL', () => {
  assert.equal(selectSuites(['src/modules/finance/public/finance.api.ts']), 'ALL');
});

test('2. a change to an integration spec or _serial runs ALL', () => {
  assert.equal(selectSuites(['test/integration/audit/audit.integration-spec.ts']), 'ALL');
  assert.equal(selectSuites(['test/integration/_serial/x.integration-spec.ts']), 'ALL');
});

test('3. core, infrastructure, prisma, harness or dependency changes run ALL', () => {
  for (const file of [
    'src/core/business-date.ts',
    'src/infrastructure/database/transaction-runner.ts',
    'prisma/migrations/x/migration.sql',
    'test/support/http-test-app.ts',
    'test/config/jest.integration.cjs',
    'pnpm-lock.yaml',
  ]) {
    assert.equal(selectSuites([file]), 'ALL', file);
  }
});

test('4. CI actions, the alias emitter, the Nest build config and the CLI sources run ALL', () => {
  for (const file of [
    '.github/actions/test-database/action.yml',
    '.github/actions/setup/action.yml',
    '.github/workflows/nightly.yml',
    'scripts/build/emit-cli-aliases.mjs',
    'nest-cli.json',
    'src/cli/commands.ts',
    'src/cli.ts',
  ]) {
    assert.equal(selectSuites([file]), 'ALL', file);
  }
});

test('5. one such file among ordinary module changes runs ALL', () => {
  assert.equal(
    selectSuites(['src/modules/finance/public/finance.api.ts', 'scripts/build/emit-cli-aliases.mjs']),
    'ALL',
  );
});

test('6. markdown documentation alone anywhere in the repo runs NONE', () => {
  assert.equal(selectSuites(['docs/rules/module-structure.md', 'README.md', 'src/modules/finance/README.md']), 'NONE');
});

test('empty changed list runs ALL', () => {
  assert.equal(selectSuites([]), 'ALL');
});

test('non-markdown files under docs/ and openapi.json are not documentation and run ALL', () => {
  assert.equal(selectSuites(['docs/reviews/redesign/w5-ai-2026-11-29/contract-v2/sample.json']), 'ALL');
  assert.equal(selectSuites(['openapi.json']), 'ALL');
  assert.equal(selectSuites(['README.md', 'openapi.json']), 'ALL');
});

test('markdown fixtures under src/cli/seed/fixture/ are test inputs and run ALL', () => {
  assert.equal(selectSuites(['src/cli/seed/fixture/shared-demo-v5/DEMO-DATA-MAP.md']), 'ALL');
  assert.equal(selectSuites(['src/cli/seed/fixture/shared-demo-v5/README.md']), 'ALL');
  assert.equal(selectSuites(['docs/x.md', 'src/cli/seed/fixture/shared-demo-v5/DEMO-DATA-MAP.md']), 'ALL');
  assert.equal(selectSuites(['docs/x.md']), 'NONE');
  assert.equal(selectSuites(['src/modules/finance/README.md']), 'NONE');
});

test('CLI prints three lines: ALL/SERIAL/TIMING for unknown base, rename to .md, and NONE/NO-SERIAL/NO-TIMING for .md only', () => {
  withTempGitRepo(({ dir, git, base }) => {
    assert.equal(runCli(['0000000000000000000000000000000000000000', base], dir), 'ALL\nSERIAL\nTIMING\n');
    assert.equal(runCli(['deadbeefdeadbeefdeadbeefdeadbeefdeadbeef', base], dir), 'ALL\nSERIAL\nTIMING\n');

    writeFileSync(join(dir, 'docs', 'note.md'), '# note\n');
    git('add', 'docs/note.md');
    git('commit', '-m', 'docs only');
    const docsHead = git('rev-parse', 'HEAD');
    assert.equal(runCli([base, docsHead], dir), 'NONE\nNO-SERIAL\nNO-TIMING\n');

    // Moving src/x.ts -> docs/x.md must NOT be misclassified as docs-only (requires --no-renames -z).
    git('mv', 'src/x.ts', 'docs/x.md');
    git('commit', '-m', 'rename ts to md');
    const renameHead = git('rev-parse', 'HEAD');
    assert.equal(runCli([docsHead, renameHead], dir), 'ALL\nSERIAL\nTIMING\n');

    // Markdown under src/cli/seed/fixture/ is a test fixture, not documentation (D01-2).
    mkdirSync(join(dir, 'src', 'cli', 'seed', 'fixture', 'shared-demo-v5'), { recursive: true });
    writeFileSync(join(dir, 'src', 'cli', 'seed', 'fixture', 'shared-demo-v5', 'DEMO-DATA-MAP.md'), '# map\n');
    git('add', 'src/cli/seed/fixture/shared-demo-v5/DEMO-DATA-MAP.md');
    git('commit', '-m', 'seed fixture markdown');
    const fixtureHead = git('rev-parse', 'HEAD');
    assert.equal(runCli([renameHead, fixtureHead], dir), 'ALL\nSERIAL\nTIMING\n');
  });
});
