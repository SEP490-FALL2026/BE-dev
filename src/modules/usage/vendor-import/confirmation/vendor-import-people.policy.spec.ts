import { memberFindingOf } from './vendor-import-people.policy';

const member = {
  capMemberList: true,
  matchedBy: 'EXACT_EMAIL' as const,
  windowTo: '2026-12-03',
  coveredFromWindowToToday: false,
};

describe('memberFindingOf', () => {
  it('opens a finding for a matched member with no overlapping seat', () => {
    expect(memberFindingOf(member)).toEqual({ kind: 'MEMBER', memberOn: member.windowTo });
  });

  it('excludes aliases, sources without membership and people granted a seat after the report', () => {
    expect(memberFindingOf({ ...member, matchedBy: 'ALIAS_RULE' })).toBeNull();
    expect(memberFindingOf({ ...member, capMemberList: false })).toBeNull();
    expect(memberFindingOf({ ...member, coveredFromWindowToToday: true })).toBeNull();
  });
});
