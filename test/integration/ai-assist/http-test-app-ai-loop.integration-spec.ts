describe('AI loop configuration of the HTTP test app', () => {
  it.each(['0', '1'])('reads %s from ConfigService for the default or explicit override', async (expected) => {
    const saved = process.env.AI_ANALYSIS_LOOP_ENABLED;
    process.env.AI_ANALYSIS_LOOP_ENABLED = '1';
    try {
      await jest.isolateModulesAsync(async () => {
        const { ConfigService } = await import('@nestjs/config');
        const { createHttpTestApp } = await import('../../support/http-test-app');
        const world = await createHttpTestApp(expected === '1' ? { env: { AI_ANALYSIS_LOOP_ENABLED: '1' } } : {});
        try {
          expect(world.app.get(ConfigService).get('AI_ANALYSIS_LOOP_ENABLED')).toBe(expected);
        } finally {
          await world.close();
        }
      });
    } finally {
      if (saved === undefined) delete process.env.AI_ANALYSIS_LOOP_ENABLED;
      else process.env.AI_ANALYSIS_LOOP_ENABLED = saved;
    }
  });
});
