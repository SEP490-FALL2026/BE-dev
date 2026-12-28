import { decideImportWorkspace, effectiveWorkspaceOf } from './import-workspace.policy';

const a = { id: 'a' };
const b = { id: 'b' };

describe('the workspace of a vendor usage import (I3)', () => {
  it('uses the only serving workspace or leaves the import global when none serve', () => {
    expect(decideImportWorkspace(undefined, [a])).toEqual({ ok: true, workspaceId: 'a' });
    expect(decideImportWorkspace(undefined, [])).toEqual({ ok: true, workspaceId: null });
    expect(effectiveWorkspaceOf(null, [a])).toBe('a');
  });

  it('VD-I3c requires a choice among multiple serving workspaces and verifies any explicit choice', () => {
    expect(decideImportWorkspace(undefined, [a, b])).toEqual({ ok: false, problem: 'WORKSPACE_REQUIRED' });
    expect(decideImportWorkspace('b', [a, b])).toEqual({ ok: true, workspaceId: 'b' });
    expect(decideImportWorkspace('c', [a, b])).toEqual({ ok: false, problem: 'WORKSPACE_MISMATCH' });
    expect(decideImportWorkspace('a', [])).toEqual({ ok: false, problem: 'WORKSPACE_MISMATCH' });
  });

  it('VD-I3d preserves explicit and ambiguous historical imports', () => {
    expect(effectiveWorkspaceOf('a', [b])).toBe('a');
    expect(effectiveWorkspaceOf(null, [a, b])).toBeNull();
  });
});
