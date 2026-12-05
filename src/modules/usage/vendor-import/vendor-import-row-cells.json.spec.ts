import { usageImportRowCellsJson } from './vendor-import-row-cells.json';
import type { RowCells } from './vendor-import.types';

describe('usageImportRowCellsJson', () => {
  it('preserves the beginning of an activity window alongside a legacy dated row', () => {
    const cells: RowCells = {
      days: [
        { date: '2026-12-01', eventClass: 'AUTH_ONLY', basis: 'ACTIVE_DATE' },
        { date: '2026-12-03', eventClass: 'VALUE', basis: 'ACTIVE_IN_WINDOW', windowFrom: '2026-12-01' },
      ],
    };

    expect(usageImportRowCellsJson.decode(usageImportRowCellsJson.encode(cells))).toEqual(cells);
  });
});
