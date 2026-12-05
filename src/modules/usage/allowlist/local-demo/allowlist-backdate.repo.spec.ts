import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { AllowlistBackdateRepo } from './allowlist-backdate.repo';

it('inserts explicit publication time and entries without updating an append-only version', async () => {
  const create = jest.fn().mockResolvedValue({ id: 'version' });
  const tx = { collectorAllowlistVersion: { create } } as unknown as DbTx;
  const publishedAt = new Date('2026-11-01');
  await expect(
    new AllowlistBackdateRepo().insert(tx, {
      organizationId: 'org',
      versionNumber: 2,
      publishedAt,
      reason: 'Demo',
      publishedByAppUserId: 'user',
      entries: [{ tool: 'CODEX', applicationId: 'app' }],
    }),
  ).resolves.toEqual({ id: 'version' });
  expect(create).toHaveBeenCalledWith({
    data: {
      organizationId: 'org',
      versionNumber: 2,
      publishedAt,
      reason: 'Demo',
      publishedByAppUserId: 'user',
      entries: { create: [{ kind: 'AI_TOOL', key: 'CODEX', applicationId: 'app' }] },
    },
    select: { id: true },
  });
});
