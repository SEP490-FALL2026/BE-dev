import { isAssignmentHeldOn, isSuspendedByVendor, type VendorSuspensionFacts } from './vendor-suspension.policy';

const baseFacts = (overrides: Partial<VendorSuspensionFacts> = {}): VendorSuspensionFacts => ({
  status: 'ACTIVE',
  kind: 'TERM',
  autoRenew: false,
  renewalDate: '2026-09-30',
  endDate: '2026-09-30',
  renewedById: null,
  outcomeRecorded: false,
  ...overrides,
});

describe('isSuspendedByVendor (SPEC N7)', () => {
  it('returns false on exact renewalDate and true starting the next day', () => {
    const facts = baseFacts({ renewalDate: '2026-09-30', endDate: '2026-10-05' });

    expect(isSuspendedByVendor(facts, '2026-09-29')).toBe(false);
    expect(isSuspendedByVendor(facts, '2026-09-30')).toBe(false);
    expect(isSuspendedByVendor(facts, '2026-10-01')).toBe(true);
  });

  it('falls back to endDate when renewalDate is null, and returns false when both are null', () => {
    expect(isSuspendedByVendor(baseFacts({ renewalDate: null, endDate: '2026-09-30' }), '2026-09-30')).toBe(false);
    expect(isSuspendedByVendor(baseFacts({ renewalDate: null, endDate: '2026-09-30' }), '2026-10-01')).toBe(true);
    expect(isSuspendedByVendor(baseFacts({ renewalDate: null, endDate: null }), '2026-10-01')).toBe(false);
  });

  it('VD-N7c: returns false when autoRenew is true even past renewal date', () => {
    expect(isSuspendedByVendor(baseFacts({ autoRenew: true }), '2026-10-01')).toBe(false);
  });

  it('VD-N7d: returns false when outcomeRecorded is true or renewedById is present', () => {
    expect(isSuspendedByVendor(baseFacts({ outcomeRecorded: true }), '2026-10-01')).toBe(false);
    expect(isSuspendedByVendor(baseFacts({ renewedById: 'sub-next' }), '2026-10-01')).toBe(false);
  });

  it('returns false for DRAFT or PERPETUAL subscriptions', () => {
    expect(isSuspendedByVendor(baseFacts({ status: 'DRAFT' }), '2026-10-01')).toBe(false);
    expect(isSuspendedByVendor(baseFacts({ kind: 'PERPETUAL' }), '2026-10-01')).toBe(false);
  });
});

describe('isAssignmentHeldOn (SPEC N7)', () => {
  it('returns true only when started, not ended, and neither failed nor cancelled', () => {
    expect(isAssignmentHeldOn({ effectiveFrom: '2026-01-01', validUntil: null }, '2026-10-01')).toBe(true);
    expect(isAssignmentHeldOn({ effectiveFrom: '2026-10-01', validUntil: '2026-10-02' }, '2026-10-01')).toBe(true);
    expect(isAssignmentHeldOn({ effectiveFrom: '2026-10-02', validUntil: null }, '2026-10-01')).toBe(false);
    expect(isAssignmentHeldOn({ effectiveFrom: '2026-01-01', validUntil: '2026-10-01' }, '2026-10-01')).toBe(false);
    expect(isAssignmentHeldOn({ effectiveFrom: '2026-01-01', validUntil: '2026-09-30' }, '2026-10-01')).toBe(false);
    expect(
      isAssignmentHeldOn({ effectiveFrom: '2026-01-01', validUntil: null, failedAt: new Date() }, '2026-10-01'),
    ).toBe(false);
    expect(
      isAssignmentHeldOn({ effectiveFrom: '2026-01-01', validUntil: null, cancelledAt: new Date() }, '2026-10-01'),
    ).toBe(false);
  });
});
