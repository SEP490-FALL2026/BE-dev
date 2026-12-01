import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ORGANIZATION_V5 as V5 } from './shared-demo-v5/organization';
import { SHARED_DEMO_V4 as V4 } from './shared-demo-v4';

const MAPPING = readFileSync(join(__dirname, 'shared-demo-v5', 'V4-V5-MAPPING.md'), 'utf8');

describe('shared dataset v5: the v4 -> v5 mapping (SEED-TABLE §7, SPEC §3.1)', () => {
  it('keeps the same email for every v5 person who also exists in v4 (harnesses of v4 keep logging in)', () => {
    const v4ByCode = new Map(V4.people.map((p) => [p.code, p]));
    const renamed: Record<string, string> = {
      'NV-DEV1': 'NV-ENG1',
      'NV-DEV2': 'NV-ENG2',
      'NV-DEV3': 'NV-ENG3',
      'NV-DEV4': 'NV-ENG4',
      'NV-DEV5': 'NV-ENG5',
      'NV-ITA4': 'NV-ITA3',
    };
    for (const p of V5.people) {
      const old = Object.entries(renamed).find(([, v5]) => v5 === p.code)?.[0] ?? p.code;
      const before = v4ByCode.get(old);
      if (before) expect(p.email).toBe(before.email);
    }
  });

  it('writes every v4 person who is dropped in the mapping, and the v5 IT Admin rename', () => {
    expect(MAPPING).toContain('NV-ITA3');
    expect(MAPPING).toContain('sang.doan');
    expect(MAPPING).toContain('thanh.tran');
    expect(MAPPING).toContain('NV-ITA4');
    expect(MAPPING).toContain('tu.kim');
  });

  it('lists every v5 person code so the FE and the AI track can map them', () => {
    for (const p of V5.people) expect(MAPPING).toContain(p.code);
  });
});
