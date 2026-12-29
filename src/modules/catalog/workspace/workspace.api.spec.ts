import type { WorkspaceRepo } from './workspace.repo';
import type { WorkspaceViewService } from './workspace-view.service';
import type { WorkspaceRecord } from './workspace.types';
import { WorkspaceApi } from '../public/workspace.api';

describe('WorkspaceApi', () => {
  const khoa = { employeeId: 'khoa', role: 'OWNER' as const };
  const nam = { employeeId: 'nam', role: 'ADMIN' as const };
  const workspace = (id: string, overrides: Partial<WorkspaceRecord> = {}) =>
    ({ id, admins: [khoa, nam], responsibleItAdminEmployeeId: 'khoa', ...overrides }) as unknown as WorkspaceRecord;

  function setup(records: WorkspaceRecord[], subscriptionWorkspaces: Record<string, string | null> = {}) {
    const repo = {
      find: jest.fn((id: string) => Promise.resolve(records.find((record) => record.id === id) ?? null)),
      idOfSubscription: jest.fn((subId: string) => Promise.resolve(subscriptionWorkspaces[subId] ?? null)),
    } as unknown as WorkspaceRepo;
    const views = { workingAdminCount: jest.fn().mockResolvedValue(1) } as unknown as WorkspaceViewService;

    return new WorkspaceApi(repo, views);
  }

  it('counts the administrators who work, zero for a workspace that does not exist', async () => {
    const api = setup([workspace('ws-1')]);

    await expect(api.workingAdminCount('ws-1')).resolves.toBe(1);
    await expect(api.workingAdminCount('ws-9')).resolves.toBe(0);
  });

  it('names who answers for a workspace, none for a workspace nobody answers for or that does not exist', async () => {
    const api = setup([workspace('ws-1'), workspace('ws-2', { responsibleItAdminEmployeeId: null })]);

    await expect(api.responsibleOf('ws-1')).resolves.toBe('khoa');
    await expect(api.responsibleOf('ws-2')).resolves.toBeNull();
    await expect(api.responsibleOf('ws-9')).resolves.toBeNull();
  });

  it('returns the workspace id of a subscription or null when absent', async () => {
    const api = setup([], { 'sub-1': 'ws-1', 'sub-2': null });

    await expect(api.workspaceOfSubscription('sub-1')).resolves.toBe('ws-1');
    await expect(api.workspaceOfSubscription('sub-2')).resolves.toBeNull();
    await expect(api.workspaceOfSubscription('sub-9')).resolves.toBeNull();
  });
});
