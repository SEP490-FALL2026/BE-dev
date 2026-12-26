import { needsReacknowledgement } from './notice.policy';

describe('needsReacknowledgement', () => {
  it('returns false for the first published version regardless of flags', () => {
    expect(needsReacknowledgement(null, { includesToolStatus: false, includesAccountIdentity: false })).toBe(false);
    expect(needsReacknowledgement(null, { includesToolStatus: true, includesAccountIdentity: false })).toBe(false);
    expect(needsReacknowledgement(null, { includesToolStatus: false, includesAccountIdentity: true })).toBe(false);
    expect(needsReacknowledgement(null, { includesToolStatus: true, includesAccountIdentity: true })).toBe(false);
  });

  it('returns true when either collection flag turns from off to on', () => {
    expect(
      needsReacknowledgement(
        { includesToolStatus: false, includesAccountIdentity: false },
        { includesToolStatus: true, includesAccountIdentity: false },
      ),
    ).toBe(true);
    expect(
      needsReacknowledgement(
        { includesToolStatus: false, includesAccountIdentity: false },
        { includesToolStatus: false, includesAccountIdentity: true },
      ),
    ).toBe(true);
  });

  it('returns true when one flag stays on while the other turns from off to on', () => {
    expect(
      needsReacknowledgement(
        { includesToolStatus: true, includesAccountIdentity: false },
        { includesToolStatus: true, includesAccountIdentity: true },
      ),
    ).toBe(true);
    expect(
      needsReacknowledgement(
        { includesToolStatus: false, includesAccountIdentity: true },
        { includesToolStatus: true, includesAccountIdentity: true },
      ),
    ).toBe(true);
  });

  it('returns false when flags stay unchanged or turn from on to off', () => {
    expect(
      needsReacknowledgement(
        { includesToolStatus: false, includesAccountIdentity: false },
        { includesToolStatus: false, includesAccountIdentity: false },
      ),
    ).toBe(false);
    expect(
      needsReacknowledgement(
        { includesToolStatus: true, includesAccountIdentity: true },
        { includesToolStatus: true, includesAccountIdentity: true },
      ),
    ).toBe(false);
    expect(
      needsReacknowledgement(
        { includesToolStatus: true, includesAccountIdentity: true },
        { includesToolStatus: true, includesAccountIdentity: false },
      ),
    ).toBe(false);
    expect(
      needsReacknowledgement(
        { includesToolStatus: true, includesAccountIdentity: true },
        { includesToolStatus: false, includesAccountIdentity: false },
      ),
    ).toBe(false);
  });
});
