// Builds test/config/suite-seconds.json from downloaded integration timing artifacts.
// usage: node scripts/ci/update-suite-seconds.mjs <artifacts-dir> --shards <n>
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const defaultOutFile = path.join(root, 'test', 'config', 'suite-seconds.json');
const SHARD_DIR = /^test-timings-integration-([0-9]+)$/;
const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function listIntegrationSuites() {
  const jestBin = createRequire(path.join(root, 'package.json')).resolve('jest/bin/jest');
  const out = execFileSync(
    process.execPath,
    [jestBin, '--config', 'test/config/jest.integration.cjs', '--listTests', '--json'],
    { cwd: root, encoding: 'utf8', env: { ...process.env, TEST_SKIP_RELEASE_CLOCK: '1' } },
  );
  return JSON.parse(out).map((file) => path.relative(root, file).split(path.sep).join('/'));
}

export function updateSuiteSeconds({ dir, shards, outFile = defaultOutFile, repoSuites }) {
  if (!Number.isInteger(shards) || shards < 1) {
    throw new Error(`--shards must be a positive integer, got ${shards}`);
  }
  const found = new Map();
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const match = SHARD_DIR.exec(entry.name);
    if (!match) continue;
    const shardIndex = Number(match[1]);
    if (found.has(shardIndex)) {
      throw new Error(`duplicate shard artifact directory for shard ${shardIndex}: ${entry.name}`);
    }
    found.set(shardIndex, path.join(dir, entry.name, 'integration.json'));
  }
  const expected = Array.from({ length: shards }, (_, i) => i + 1);
  const actual = [...found.keys()].sort((a, b) => a - b);
  if (expected.length !== actual.length || expected.some((n, i) => actual[i] !== n)) {
    throw new Error(`expected shard artifacts [${expected.join(', ')}], got [${actual.join(', ')}]`);
  }

  const seen = new Map();
  let totalRows = 0;
  for (const shardIndex of expected) {
    const file = found.get(shardIndex);
    let data;
    try {
      data = JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
      throw new Error(`invalid JSON in ${file}: ${error.message}`);
    }
    if (!data || data.runner !== 'integration' || !Array.isArray(data.rows)) {
      throw new Error(`invalid integration timing report in ${file}`);
    }
    if (
      data.failedTests !== undefined &&
      (typeof data.failedTests !== 'number' || !Number.isFinite(data.failedTests) || data.failedTests !== 0)
    ) {
      throw new Error(`timing report has failed tests (failedTests=${data.failedTests}) in ${file}`);
    }
    for (const row of data.rows) {
      totalRows += 1;
      if (!row || typeof row.file !== 'string' || row.file.length === 0) {
        throw new Error(`invalid row file in ${file}`);
      }
      if (
        row.failed !== undefined &&
        (typeof row.failed !== 'number' || !Number.isFinite(row.failed) || row.failed !== 0)
      ) {
        throw new Error(`timing row has failed tests (failed=${row.failed}) for ${row.file} in ${file}`);
      }
      if (typeof row.seconds !== 'number' || !Number.isFinite(row.seconds) || row.seconds < 0) {
        throw new Error(`invalid seconds (${row.seconds}) for ${row.file} in ${file}`);
      }
      if (seen.has(row.file)) {
        throw new Error(`duplicate file ${row.file} across shards ${seen.get(row.file).shard} and ${shardIndex}`);
      }
      seen.set(row.file, { shard: shardIndex, seconds: row.seconds });
    }
  }
  if (totalRows === 0) {
    throw new Error('no timing rows found across integration shards');
  }

  const suites = repoSuites ?? listIntegrationSuites();
  const repoSet = new Set(suites);
  const sorted = [...seen.keys()].filter((file) => repoSet.has(file)).sort(byCodeUnit);
  const output = {};
  for (const file of sorted) {
    output[file] = Math.round(seen.get(file).seconds * 10) / 10;
  }
  const unmeasured = suites.filter((file) => !seen.has(file)).sort(byCodeUnit);
  writeFileSync(outFile, `${JSON.stringify(output, null, 2)}\n`);
  return { count: sorted.length, unmeasured };
}

function parseArgs(argv) {
  let dir;
  let shardsRaw;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--shards') {
      shardsRaw = argv[i + 1];
      i += 1;
    } else if (!dir) {
      dir = argv[i];
    } else {
      throw new Error(`unexpected argument: ${argv[i]}`);
    }
  }
  if (!dir || shardsRaw === undefined || !/^[1-9][0-9]*$/.test(shardsRaw)) {
    throw new Error('usage: node scripts/ci/update-suite-seconds.mjs <artifacts-dir> --shards <n>');
  }
  return { dir, shards: Number(shardsRaw) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { dir, shards } = parseArgs(process.argv.slice(2));
  const { count, unmeasured } = updateSuiteSeconds({ dir, shards });
  console.log(`Updated ${defaultOutFile}: ${count} suite(s).`);
  if (unmeasured.length === 0) {
    console.log('Unmeasured suites: 0');
  } else {
    console.log(`Unmeasured suites (${unmeasured.length}):\n${unmeasured.map((f) => `  - ${f}`).join('\n')}`);
  }
}
