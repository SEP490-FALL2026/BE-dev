import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  demoMapRequestMismatches,
  parseDemoMapRequests,
  type DemoMapRequest,
} from '../../../test/support/demo-data-map';

const MAP_PATH = join(__dirname, 'fixture/shared-demo-v5/DEMO-DATA-MAP.md');

describe('demo-data-map parser and comparator (A5, VD-7A5b)', () => {
  it('VD-7A5b: parses every Request row from a markdown table into key, holder, plan and state', () => {
    const sample = [
      '| Nhóm | Ca demo | Người đăng nhập | Bản ghi bắt đầu (mã fixture) | Trạng thái sau seed | Ghi chú |',
      '| --- | --- | --- | --- | --- | --- |',
      '| MF-1 | H-011 | `NV-CEO` | `[W8-R21]` (`NV-ENGH · Claude Team (Premium)`) | `AWAITING_SPEND_DECISION` | Ghi chú |',
      '| MF-1 | H-033 | `NV-ITA1` | `[W8-R25]` (`NV-ENG2 · Google Antigravity Google AI Pro`) | `AWAITING_EXECUTION` | Ghi chú |',
      '| MF-4 | H-002 | `NV-FIN1` | `CC-ENG` kỳ Y+1 | `APPROVED` (5) | Không phải Request |',
    ].join('\n');

    expect(parseDemoMapRequests(sample)).toEqual<DemoMapRequest[]>([
      {
        key: '[W8-R21]',
        holder: 'NV-ENGH',
        plan: 'Claude Team (Premium)',
        state: 'AWAITING_SPEND_DECISION',
      },
      {
        key: '[W8-R25]',
        holder: 'NV-ENG2',
        plan: 'Google Antigravity Google AI Pro',
        state: 'AWAITING_EXECUTION',
      },
    ]);
  });

  it('VD-7A5b: reports exactly one mismatch naming R21 when DEMO-DATA-MAP lists R21 as ChatGPT Business', () => {
    const map = readFileSync(MAP_PATH, 'utf8');
    const actual = parseDemoMapRequests(map);
    expect(actual.length).toBeGreaterThanOrEqual(11);
    const brokenMap = map.replace(
      '`[W8-R21]` (`NV-ENGH · Claude Team (Premium)`)',
      '`[W8-R21]` (`NV-ENGH · ChatGPT Business`)',
    );
    const parsedBroken = parseDemoMapRequests(brokenMap);
    const mismatches = demoMapRequestMismatches(parsedBroken, actual);
    expect(mismatches).toHaveLength(1);
    expect(mismatches[0]).toContain('R21');
  });
});
