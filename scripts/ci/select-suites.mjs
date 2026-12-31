// D27-17 / D31-7: every change runs the full integration and flows suites unless every changed file is Markdown (*.md).
// usage: node scripts/ci/select-suites.mjs <base-sha> [head-sha]
// prints three lines: ALL|NONE, SERIAL|NO-SERIAL, TIMING|NO-TIMING.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** 'NONE' only when changed is non-empty and every path ends with .md; otherwise 'ALL'. */
export function selectSuites(changed) {
  if (changed.length === 0) return 'ALL';
  return changed.every((file) => file.endsWith('.md')) ? 'NONE' : 'ALL';
}

function changedFiles(base, head) {
  try {
    const out = execFileSync('git', ['diff', '--no-renames', '-z', '--name-only', `${base}...${head}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.split('\0').filter(Boolean);
  } catch {
    return null;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [base, head = 'HEAD'] = process.argv.slice(2);
  const unknown = !base || /^0+$/.test(base);
  const files = unknown ? null : changedFiles(base, head);
  const selected = files === null ? 'ALL' : selectSuites(files);
  console.log(selected);
  console.log(selected === 'ALL' ? 'SERIAL' : 'NO-SERIAL');
  console.log(selected === 'ALL' ? 'TIMING' : 'NO-TIMING');
}
