import { DEMO_FIXTURES } from '../seed-steps';
import { SHARED_DEMO_V5 } from './shared-demo-v5';

describe('the registry of datasets of the seed command', () => {
  it('knows shared-demo-v5 only: the earlier dataset is gone (SPEC §5.8(11))', () => {
    expect(Object.keys(DEMO_FIXTURES)).toEqual(['shared-demo-v5']);
    expect(DEMO_FIXTURES['shared-demo-v5']).toBe(SHARED_DEMO_V5);
    expect(SHARED_DEMO_V5.marker).toBe('W8');
  });
});
