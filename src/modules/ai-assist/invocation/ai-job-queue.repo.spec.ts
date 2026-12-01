import { Prisma } from '../../../generated/prisma/client';
import { claimNextSql } from './ai-job-queue.repo';
import type { AiJobTable } from './ai-job-queue.types';

describe('AI job queue SQL', () => {
  it('rejects an identifier outside the two queue tables', () => {
    expect(() => claimNextSql('ai_invocations' as AiJobTable, Prisma.sql`id`)).toThrow('Unknown AI job table');
  });
});
