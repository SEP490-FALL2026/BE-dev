import { memberFindingOf } from './vendor-import-people.policy';

const member = {
  capMemberList: true,
  matchedBy: 'EXACT_EMAIL' as const,
  windowTo: '2026-12-03',
  coveredFromWindowToToday: false,
  declaredAdmin: false,
};

describe('memberFindingOf', () => {
  it('VD-3: opens a finding for a matched member who is not a declared admin and has no overlapping seat', () => {
    expect(memberFindingOf(member)).toEqual({ kind: 'MEMBER', memberOn: member.windowTo });
  });

  it('VD-1: skips MEMBER finding when the matched person is a working declared workspace admin', () => {
    expect(memberFindingOf({ ...member, declaredAdmin: true })).toBeNull();
  });

  it('excludes aliases, sources without membership and people granted a seat after the report', () => {
    expect(memberFindingOf({ ...member, matchedBy: 'ALIAS_RULE' })).toBeNull();
    expect(memberFindingOf({ ...member, capMemberList: false })).toBeNull();
    expect(memberFindingOf({ ...member, coveredFromWindowToToday: true })).toBeNull();
  });
});
