import type { EvidenceSource, EvidenceWindow } from '../../../usage/public/usage-evidence.types';
import { evidenceGateOf, verdictOfSources } from '../usage-gates.policy';
import { sourcesForWorkspace } from './evidence-workspace.policy';

const today = '2026-12-20';
const a = { from: '2026-12-10', to: today, workspaceId: 'a' };
const b = { from: '2026-11-01', to: '2026-12-10', workspaceId: 'b' };
const legacy = { from: '2026-12-16', to: today, workspaceId: null };
const vendor = (windows: EvidenceWindow[]): EvidenceSource => ({
  kind: 'VENDOR',
  rowMeaning: 'LAST_ACTIVITY',
  sourceId: 'source',
  name: 'Report',
  coverage: { from: '2026-11-01', to: today },
  windows,
  ageDays: 0,
  stale: false,
  strictness: 'STRICT',
  activityDefinition: 'Activity',
  canConcludeAbsence: true,
  detectableGroups: ['G3', 'G4'],
  employees: [
    {
      employeeId: 'employee',
      activeDates: [today],
      otherAccountDates: [],
      appeared: true,
      lastAuthOnlyDate: null,
      weakestMethod: null,
      mappingChangedOn: null,
    },
  ],
});

it('uses only the seat workspace for coverage and freshness while retaining positive days', () => {
  const source = vendor([a, b, legacy]);
  const [scoped] = sourcesForWorkspace([source], { workspaceId: 'b' }, ['a', 'b'], today);
  expect(scoped).toMatchObject({ windows: [b], coverage: { from: b.from, to: b.to }, ageDays: 10, stale: true });
  expect(scoped.employees).toBe(source.employees);
});

it.each([
  [null, [], true],
  ['a', ['a'], true],
  ['b', ['a'], false],
  ['a', ['a', 'b'], false],
  [null, ['a', 'b'], false],
] as const)('handles a historical unscoped window for %s with serving workspaces %j', (workspaceId, ids, matches) => {
  const [source] = sourcesForWorkspace([vendor([legacy])], { workspaceId }, ids, today);
  expect(source.windows).toEqual(matches ? [legacy] : []);
  expect(source.canConcludeAbsence).toBe(matches);
  if (!matches) {
    expect(source).toMatchObject({ coverage: null, ageDays: null, stale: true });
    expect(
      evidenceGateOf(verdictOfSources([source]), { employeeId: 'employee', appeared: true, unmatched: [] }),
    ).toMatchObject({ gate: 'STALE_SOURCE', detail: { reason: 'no report covers the workspace of this seat' } });
  }
});
