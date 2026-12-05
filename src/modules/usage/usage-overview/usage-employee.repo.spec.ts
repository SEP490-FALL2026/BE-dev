import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import { UsageEmployeeRepo } from './usage-employee.repo';
import { MAX_ACTIVE_WINDOWS } from './usage-employee.types';

describe('UsageEmployeeRepo.activeWindows (M27)', () => {
  it('M27: caps activeWindows at 20 per application (21 windows only returns top 20)', async () => {
    const queryRaw = jest.fn().mockImplementation((_strings: TemplateStringsArray, ...values: unknown[]) => {
      const limit = values[values.length - 1] as number;
      const allWindows = Array.from({ length: 21 }, (_, index) => ({
        application_id: 'app-1',
        from_day: `2026-01-${String(index + 1).padStart(2, '0')}`,
        to_day: `2026-01-${String(index + 1).padStart(2, '0')}`,
      }));

      return Promise.resolve(allWindows.slice(0, limit));
    });
    const repo = new UsageEmployeeRepo({ $queryRaw: queryRaw } as unknown as PrismaService);

    const result = await repo.activeWindows(['app-1'], 'emp-1', {
      from: '2026-01-01',
      to: '2026-12-04',
      effectiveTo: '2026-12-04',
    });

    expect(MAX_ACTIVE_WINDOWS).toBe(20);
    expect(result.get('app-1')).toHaveLength(20);
  });
});
