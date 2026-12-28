export type ImportWorkspaceDecision =
  { ok: true; workspaceId: string | null } | { ok: false; problem: 'WORKSPACE_REQUIRED' | 'WORKSPACE_MISMATCH' };

export function effectiveWorkspaceOf(workspaceId: string | null, serving: readonly { id: string }[]): string | null {
  return workspaceId ?? (serving.length === 1 ? serving[0].id : null);
}

export function decideImportWorkspace(
  given: string | undefined,
  serving: readonly { id: string }[],
): ImportWorkspaceDecision {
  if (given === undefined) {
    return serving.length > 1
      ? { ok: false, problem: 'WORKSPACE_REQUIRED' }
      : { ok: true, workspaceId: effectiveWorkspaceOf(null, serving) };
  }
  return serving.some(({ id }) => id === given)
    ? { ok: true, workspaceId: given }
    : { ok: false, problem: 'WORKSPACE_MISMATCH' };
}
