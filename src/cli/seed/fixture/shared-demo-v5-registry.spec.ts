import { DEMO_FIXTURES } from '../seed-steps';
import { SHARED_DEMO_V4 } from './shared-demo-v4';
import { SHARED_DEMO_V5 } from './shared-demo-v5';

describe('shared dataset v4 and v5 are both registered while v5 grows (SPEC §5.8(11), D-13)', () => {
  it('keeps shared-demo-v4 registered: the tests of the earlier datasets still apply it until S5 removes it', () => {
    expect(DEMO_FIXTURES['shared-demo-v4']).toBe(SHARED_DEMO_V4);
  });

  it('registers shared-demo-v5 so that each package can be applied to a throwaway database and read against SEED-TABLE', () => {
    expect(DEMO_FIXTURES['shared-demo-v5']).toBe(SHARED_DEMO_V5);
    expect(SHARED_DEMO_V5.marker).toBe('W8');
  });
});
