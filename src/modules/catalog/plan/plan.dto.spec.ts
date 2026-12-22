import { declarePlanBodySchema, listPlansQuerySchema, planSchema, updatePlanBodySchema } from './plan.dto';

const APP_ID = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';

const BASE_OUTPUT_PLAN = {
  id: APP_ID,
  applicationId: APP_ID,
  applicationName: 'Figma',
  applicationLogoUrl: null,
  name: 'Legacy K3 plan',
  provisioningType: 'K3',
  tier: null,
  keyBinding: null,
  pricingModel: null,
  controlLevel: 'FULL',
  sharingPolicy: null,
  hasAdminConsole: false,
  referencePrice: null,
  referenceCommitmentMonths: null,
  seatTracking: 'NOT_APPLICABLE',
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
  revocationNote: null,
};

describe('plan.dto provisioningType input vs output (W6-15)', () => {
  it('VD-27 rejects dataLossOnRemoval in plan creation and updates', () => {
    const input = { applicationId: APP_ID, name: 'Plan', provisioningType: 'K2', tier: 'Team' };
    expect(declarePlanBodySchema.safeParse(input).success).toBe(true);
    expect(declarePlanBodySchema.safeParse({ ...input, dataLossOnRemoval: true }).success).toBe(false);
    expect(updatePlanBodySchema.safeParse({ dataLossOnRemoval: true }).success).toBe(false);
  });

  it('refuses K3 on declare, update, and list query inputs', () => {
    expect(
      declarePlanBodySchema.safeParse({
        applicationId: APP_ID,
        name: 'Legacy',
        provisioningType: 'K3',
      }).success,
    ).toBe(false);
    expect(updatePlanBodySchema.safeParse({ provisioningType: 'K3' }).success).toBe(false);
    expect(listPlansQuerySchema.safeParse({ provisioningType: 'K3' }).success).toBe(false);
  });

  it.each(['K1', 'K2', 'K4', 'K5'] as const)('accepts %s on declare, update, and list query inputs', (kind) => {
    expect(
      declarePlanBodySchema.safeParse({
        applicationId: APP_ID,
        name: `Plan ${kind}`,
        provisioningType: kind,
        ...(kind === 'K2' ? { tier: 'Team' } : {}),
      }).success,
    ).toBe(true);
    expect(updatePlanBodySchema.safeParse({ provisioningType: kind }).success).toBe(true);
    expect(listPlansQuerySchema.safeParse({ provisioningType: kind }).success).toBe(true);
  });

  it.each(['K1', 'K2', 'K3', 'K4', 'K5'] as const)('keeps %s on planSchema response DTO (legacy read)', (kind) => {
    expect(planSchema.safeParse({ ...BASE_OUTPUT_PLAN, provisioningType: kind }).success).toBe(true);
  });

  it('keeps historical annual K1 plans readable', () => {
    expect(
      planSchema.safeParse({ ...BASE_OUTPUT_PLAN, provisioningType: 'K1', referenceCommitmentMonths: 12 }).success,
    ).toBe(true);
  });

  it('leaves the K1 annual refusal to the policy so callers receive its domain code', () => {
    expect(
      declarePlanBodySchema.safeParse({
        applicationId: APP_ID,
        name: 'Annual',
        provisioningType: 'K1',
        referenceCommitmentMonths: 12,
      }).success,
    ).toBe(true);
    expect(updatePlanBodySchema.safeParse({ referenceCommitmentMonths: 12 }).success).toBe(true);
  });
});
