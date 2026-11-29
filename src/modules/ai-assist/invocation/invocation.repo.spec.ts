import { JsonColumnShapeError } from '../../../infrastructure/database/json-column.errors';
import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import { AiInvocationRepo } from './invocation.repo';

describe('legacy invocation results', () => {
  it('refuses a result tagged for another feature with a safe column error', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      id: 'invocation',
      organizationId: 'organization',
      feature: 'ACCESS_REQUEST_QUEUE_SUMMARY',
      actorAppUserId: 'owner',
      actorEmployeeId: 'employee',
      status: 'COMPLETED',
      providerMode: 'SIMULATED',
      sourceRevision: 'revision',
      errorCode: null,
      createdAt: new Date(),
      startedAt: new Date(),
      content: { result: { feature: 'ACCESS_REQUEST_ANALYSIS', data: { privateText: 'must not be logged' } } },
    });
    const repo = new AiInvocationRepo({ aiInvocation: { findFirst } } as unknown as PrismaService);
    await expect(repo.findOwned('invocation', 'owner')).rejects.toBeInstanceOf(JsonColumnShapeError);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'invocation',
          actorAppUserId: 'owner',
          feature: 'ACCESS_REQUEST_QUEUE_SUMMARY',
          content: { isNot: null },
        },
      }),
    );
  });
});
