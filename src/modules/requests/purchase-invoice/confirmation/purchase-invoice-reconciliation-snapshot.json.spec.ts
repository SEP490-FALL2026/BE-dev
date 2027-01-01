import { RECONCILIATION_FIELDS } from '../../public/requests-invoice-reconciliation.types';
import { reconciliationSnapshotJson } from './purchase-invoice-reconciliation-snapshot.json';

describe('stored invoice reconciliation', () => {
  it('keeps invoices created before the snapshot migration readable', () => {
    expect(reconciliationSnapshotJson.decode(null)).toBeNull();
  });

  it('rejects incomplete snapshots', () => {
    expect(() => reconciliationSnapshotJson.decode({ rows: [], flags: [] })).toThrow();
  });

  it('round-trips all rows, file evidence, flags and fileSource, defaulting legacy missing fileSource to null', () => {
    const snapshot = {
      rows: RECONCILIATION_FIELDS.map((field) => ({
        field,
        entered: 'entered',
        approved: null,
        file: 'from PDF',
        mismatch: false,
        fileMismatch: true,
      })),
      flags: ['OVER_APPROVED' as const],
      fileSource: 'MODEL' as const,
      fileWarnings: ['CREDIT_NOTE' as const],
    };
    expect(reconciliationSnapshotJson.decode(reconciliationSnapshotJson.encode(snapshot))).toEqual(snapshot);

    const legacy = { rows: snapshot.rows, flags: snapshot.flags };
    expect(reconciliationSnapshotJson.decode(legacy)?.fileSource).toBeNull();
    expect(reconciliationSnapshotJson.decode(legacy)?.fileWarnings).toEqual([]);
  });
});
