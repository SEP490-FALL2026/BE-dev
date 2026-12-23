import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ORGANIZATION_V5 as V5 } from './shared-demo-v5/organization';

const MAPPING = readFileSync(join(__dirname, 'shared-demo-v5', 'V4-V5-MAPPING.md'), 'utf8');

describe('shared dataset v5: the v4 -> v5 mapping (SEED-TABLE §7, SPEC §3.1)', () => {
  it('keeps the same email for every v5 person who also exists in v4 (SEED-TABLE §7, so the harnesses written for v4 keep logging in)', () => {
    // The codes of v4 and the local part of their email, as SEED-TABLE §7 lists them; v4 itself is gone.
    const kept: Record<string, string> = {
      'NV-CEO': 'an.nguyen',
      'NV-FINH': 'ngoc.phan',
      'NV-FIN1': 'phuc.trinh',
      'NV-FIN2': 'thao.duong',
      'NV-ENGH': 'cuong.le',
      'NV-ENG1': 'dung.pham',
      'NV-ENG2': 'em.hoang',
      'NV-ENG3': 'giang.vu',
      'NV-ENG4': 'phi.luong',
      'NV-ENG5': 'tuan.pham',
      'NV-DESH': 'khanh.bui',
      'NV-DES1': 'lan.do',
      'NV-DES2': 'manh.ngo',
      'NV-DES3': 'hoa.truong',
      'NV-ITA1': 'quan.ly',
      'NV-ITA2': 'rang.mai',
      'NV-ITA3': 'tu.kim',
      'NV-ITOH': 'thanh.tran',
    };
    for (const [code, email] of Object.entries(kept)) {
      expect(V5.people.find((person) => person.code === code)?.email).toBe(email);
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
