import { DEMO_FIXTURES } from '../seed-steps';
import { SHARED_DEMO_V4 } from './shared-demo-v4';

describe('shared dataset v4 stays registered while v5 is built beside it (SPEC §5.8(11))', () => {
  it('keeps shared-demo-v4 registered: the seed still applies v4 until S5 switches it', () => {
    expect(DEMO_FIXTURES['shared-demo-v4']).toBe(SHARED_DEMO_V4);
  });

  it('does not register shared-demo-v5 before it is complete (a half fixture must never be applied)', () => {
    // S5 registers v5 once every package has written its part (SEED-TABLE §6 counts pass on it).
    expect(DEMO_FIXTURES['shared-demo-v5']).toBeUndefined();
  });
});
