import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { RuleSeat } from '../../../licensing/public/licensing-ghost-seat.types';
import type { EvidenceSource } from '../../../usage/public/usage-evidence.types';
import { verdictOfSources } from '../usage-gates.policy';
import { UsageRulesSeatService } from '../usage-rules-seat.service';
import type { UsageApplicationContext, UsageRunContext } from '../usage-rules.types';

describe('UsageRulesSeatService retention windows and source switching (N1)', () => {
  it('VD-N1u & VD-N1v: ignores pre-cutoff windows in consideredFrom and reads heldSinceBeforeCutoff across all seat sources', async () => {
    const today = '2026-09-22';
    const usableOn = '2025-01-10';
    const staleOldSource: EvidenceSource = {
      kind: 'VENDOR',
      rowMeaning: 'LAST_ACTIVITY',
      name: 'Old vendor',
      sourceId: 'old-v',
      coverage: { from: '2026-01-01', to: '2026-02-28' },
      windows: [{ from: '2026-01-01', to: '2026-02-28', workspaceId: null, coveredBeforeCutoffTo: '2026-02-28' }],
      ageDays: 206,
      stale: true,
      strictness: 'STRICT',
      activityDefinition: 'Uses app',
      canConcludeAbsence: true,
      detectableGroups: ['G3', 'G4'],
      employees: [],
    };
    const freshSource: EvidenceSource = {
      kind: 'VENDOR',
      rowMeaning: 'LAST_ACTIVITY',
      name: 'New vendor',
      sourceId: 'new-v',
      coverage: { from: '2026-07-10', to: '2026-09-21' },
      windows: [
        { from: '2025-11-01', to: '2026-02-28', workspaceId: null, coveredBeforeCutoffTo: '2026-02-28' },
        { from: '2026-07-10', to: '2026-09-21', workspaceId: null, coveredBeforeCutoffTo: null },
      ],
      ageDays: 1,
      stale: false,
      strictness: 'STRICT',
      activityDefinition: 'Uses app',
      canConcludeAbsence: true,
      detectableGroups: ['G3', 'G4'],
      employees: [],
    };
    const app: UsageApplicationContext = {
      applicationId: 'application',
      evidence: {
        applicationId: 'application',
        asOf: today,
        servingWorkspaceIds: [],
        sources: [staleOldSource, freshSource],
        unmatchedIdentities: [],
      },
      verdict: verdictOfSources([staleOldSource, freshSource]),
      thresholds: { monitor: 30, review: 60, action: 90, origin: 'DEFAULT' },
      usableOn: new Map([['chain', usableOn]]),
      leaves: new Map(),
      price: () => Promise.resolve(null),
    };
    const run = {
      organizationId: 'organization',
      today,
      now: new Date(`${today}T08:00:00Z`),
      handingOver: new Set(),
      graceDays: 14,
      exemptions: new Map(),
      existing: new Map(),
      previous: new Map(),
      transfers: new Map(),
      tally: { run: { id: 'run' }, skip: jest.fn(), created: jest.fn(), closed: jest.fn(), updated: jest.fn() },
    } as unknown as UsageRunContext;
    const seat = {
      kind: 'PERSONAL',
      provisioningType: 'K2',
      applicationId: 'application',
      planId: 'plan-1',
      subscriptionId: 'sub-1',
      chainRootId: 'chain',
      assignmentId: 'assignment',
      employeeId: 'employee',
      owningDepartmentId: 'dept-1',
      expectedEndDate: null,
      isMachineAccount: false,
      liveRevocation: null,
    } as unknown as RuleSeat;
    const createdInputs: Array<{
      group: string;
      tier: string;
      usage: { lastActiveDate: string | null; confidence: string };
      evidence: { confidence: { reasons: string[] } };
    }> = [];
    const create = jest.fn(
      (
        _tx: DbTx,
        input: {
          group: string;
          tier: string;
          usage: { lastActiveDate: string | null; confidence: string };
          evidence: { confidence: { reasons: string[] } };
        },
      ) => {
        createdInputs.push(input);
        return Promise.resolve();
      },
    );
    const service = new UsageRulesSeatService(
      { run: (step: (tx: DbTx) => Promise<unknown>) => step({} as DbTx) } as never,
      {} as never,
      { create } as never,
      { saveSeatState: jest.fn().mockResolvedValue(undefined) } as never,
      {} as never,
      {
        getPurchaseFacts: jest.fn().mockResolvedValue([{ commitmentTermMonths: 12 }]),
        earliestReducibleOn: jest.fn().mockResolvedValue('2026-12-31'),
      } as never,
      { lockUsageEvidence: jest.fn().mockResolvedValue(undefined) } as never,
      {
        evidenceFor: jest.fn().mockResolvedValue({
          ...app.evidence,
          sources: [
            staleOldSource,
            {
              ...freshSource,
              windows: [
                { from: '2025-11-01', to: '2026-02-28', workspaceId: null, coveredBeforeCutoffTo: null },
                { from: '2026-07-10', to: '2026-09-21', workspaceId: null, coveredBeforeCutoffTo: null },
              ],
            },
          ],
        }),
        activeMappingMethods: jest.fn().mockResolvedValue(new Map()),
      } as never,
    );

    await service.assess(run, app, seat);

    expect(createdInputs).toHaveLength(1);
    const created = createdInputs[0];
    expect(created.group).toBe('G4');
    expect(created.tier).toBe('REVIEW');
    expect(created.usage.lastActiveDate).toBeNull();
    expect(created.evidence.confidence.reasons).not.toContain('The sources cover less than 80% of the days judged.');
  });
});
