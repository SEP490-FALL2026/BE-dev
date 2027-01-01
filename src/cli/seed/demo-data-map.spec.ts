import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  demoMapLotKeyMismatches,
  demoMapRequestMismatches,
  parseDemoMapLotKeys,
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

  it('VD-7A5b: reports a mismatch when DEMO-DATA-MAP has a wrong holder or wrong state (A8, U11, U12)', () => {
    const map = readFileSync(MAP_PATH, 'utf8');
    const actual = parseDemoMapRequests(map);

    const wrongHolder = parseDemoMapRequests(
      map.replace('`[W8-R21]` (`NV-ENGH · Claude Team (Premium)`)', '`[W8-R21]` (`NV-ENG1 · Claude Team (Premium)`)'),
    );
    const holderMismatches = demoMapRequestMismatches(wrongHolder, actual);
    expect(holderMismatches).toHaveLength(1);
    expect(holderMismatches[0]).toContain('R21');
    expect(holderMismatches[0]).toContain('holder');

    const wrongState = parseDemoMapRequests(
      map.replace(
        '`[W8-R21]` (`NV-ENGH · Claude Team (Premium)`) | `AWAITING_SPEND_DECISION`',
        '`[W8-R21]` (`NV-ENGH · Claude Team (Premium)`) | `PENDING`',
      ),
    );
    const stateMismatches = demoMapRequestMismatches(wrongState, actual);
    expect(stateMismatches).toHaveLength(1);
    expect(stateMismatches[0]).toContain('R21');
    expect(stateMismatches[0]).toContain('state');
  });

  it('VD-7A5: parses the K4 stock row and flags claiming ASSIGNED keys under m365-office-stock (A3)', () => {
    const map = readFileSync(MAP_PATH, 'utf8');
    const declared = parseDemoMapLotKeys(map);
    const actual = [
      { plan: 'Office Home & Business 2024', status: 'IN_STORE', count: 8 },
      { plan: 'Visio Standard 2024', status: 'ASSIGNED', count: 2 },
    ];
    expect(demoMapLotKeyMismatches(declared, actual)).toEqual([]);

    const wrongRow =
      '| MF-1 / Kho | Kho dùng chung | `NV-ITA1` | Lô `m365-office-stock` | `ASSIGNED` (2), `IN_STORE` (≥ 8) | Ghi chú |';
    const broken = demoMapLotKeyMismatches(parseDemoMapLotKeys(wrongRow), actual);
    expect(broken.some((msg) => msg.includes('Office Home & Business 2024 ASSIGNED'))).toBe(true);
  });
});
