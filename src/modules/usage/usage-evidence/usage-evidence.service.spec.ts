import type { DevicesApi } from '../../devices/public/devices.api';
import type { AccountOwnershipService } from '../account-usage/account-ownership.service';
import type { UsageEvidenceRepo } from './usage-evidence.repo';
import type { ServingWorkspaceService } from './serving-workspace.service';
import { UsageEvidenceService } from './usage-evidence.service';

describe('UsageEvidenceService.evidenceFor (M72)', () => {
  it('M72: ignores auth-only days for MEMBER_LIST sources while keeping lastAuthOnlyDate for other sources', async () => {
    const baseSource = {
      coverageFrom: '2026-11-01',
      coverageTo: '2026-12-04',
      windows: [{ from: '2026-11-01', to: '2026-12-04', workspaceId: null }],
      strictness: 'LOOSE' as const,
      activityDefinition: 'Uses app',
      evidenceDirection: 'POSITIVE_ONLY' as const,
      capabilities: { memberList: true, lastActivity: false, eventDetail: false, maxHistoryDays: null },
    };
    const repo = {
      vendorSources: jest.fn().mockResolvedValue([
        { ...baseSource, id: 'src-members', name: 'Members', rowMeaning: 'MEMBER_LIST' as const },
        {
          ...baseSource,
          id: 'src-events',
          name: 'Events',
          rowMeaning: 'EVENT_LOG' as const,
          capabilities: { memberList: false, lastActivity: false, eventDetail: true, maxHistoryDays: null },
        },
      ]),
      vendorDays: jest.fn().mockResolvedValue([
        { sourceId: 'src-members', employeeId: 'emp-1', date: '2026-12-03', eventClass: 'AUTH_ONLY', method: 'EXACT' },
        { sourceId: 'src-events', employeeId: 'emp-1', date: '2026-12-03', eventClass: 'AUTH_ONLY', method: 'EXACT' },
      ]),
      mappingChanges: jest.fn().mockResolvedValue(new Map()),
      activeMappingMethods: jest.fn().mockResolvedValue(new Map()),
      unmatched: jest.fn().mockResolvedValue([]),
      collectorCoverage: jest.fn().mockResolvedValue(null),
    };
    const service = new UsageEvidenceService(
      repo as unknown as UsageEvidenceRepo,
      { registrationHolders: jest.fn().mockResolvedValue([]) } as unknown as DevicesApi,
      {
        factsOf: jest.fn().mockResolvedValue(new Map()),
        emailsOf: jest.fn().mockResolvedValue(new Map()),
      } as unknown as AccountOwnershipService,
      { ofApplication: jest.fn().mockResolvedValue([]) } as unknown as ServingWorkspaceService,
    );

    const evidence = await service.evidenceFor({ applicationId: 'app-1', employeeIds: ['emp-1'], asOf: '2026-12-04' });
    const members = evidence.sources.find((source) => source.sourceId === 'src-members')!.employees[0];
    const events = evidence.sources.find((source) => source.sourceId === 'src-events')!.employees[0];

    expect(members.appeared).toBe(true);
    expect(members.otherAccountDates).toEqual([]);
    expect(members.lastAuthOnlyDate).toBeNull();
    expect(events.appeared).toBe(true);
    expect(events.otherAccountDates).toEqual([]);
    expect(events.lastAuthOnlyDate).toBe('2026-12-03');
  });

  it('VD-N1t: preserves weakestMethod from activeMappingMethods when vendorDays is empty without marking appeared', async () => {
    const repo = {
      vendorSources: jest.fn().mockResolvedValue([
        {
          id: 'src-1',
          name: 'Events',
          rowMeaning: 'EVENT_LOG' as const,
          coverageFrom: '2026-03-15',
          coverageTo: '2026-09-14',
          windows: [{ from: '2026-03-15', to: '2026-09-14', workspaceId: null }],
          strictness: 'STRICT' as const,
          activityDefinition: 'Uses app',
          direction: 'POSITIVE_AND_NEGATIVE' as const,
          capMemberList: true,
          capLastActivity: true,
          capEventDetail: true,
        },
      ]),
      vendorDays: jest.fn().mockResolvedValue([]),
      mappingChanges: jest.fn().mockResolvedValue(new Map()),
      activeMappingMethods: jest.fn().mockResolvedValue(new Map([['emp-1', 'ALIAS_RULE']])),
      unmatched: jest.fn().mockResolvedValue([]),
      collectorCoverage: jest.fn().mockResolvedValue(null),
    };
    const service = new UsageEvidenceService(
      repo as unknown as UsageEvidenceRepo,
      { registrationHolders: jest.fn().mockResolvedValue([]) } as unknown as DevicesApi,
      {
        factsOf: jest.fn().mockResolvedValue(new Map()),
        emailsOf: jest.fn().mockResolvedValue(new Map()),
      } as unknown as AccountOwnershipService,
      { ofApplication: jest.fn().mockResolvedValue([]) } as unknown as ServingWorkspaceService,
    );

    const evidence = await service.evidenceFor({ applicationId: 'app-1', employeeIds: ['emp-1'], asOf: '2026-09-15' });
    const employee = evidence.sources[0].employees.find((item) => item.employeeId === 'emp-1');

    expect(employee).toMatchObject({
      employeeId: 'emp-1',
      appeared: false,
      activeDates: [],
      weakestMethod: 'ALIAS_RULE',
    });
  });
});
