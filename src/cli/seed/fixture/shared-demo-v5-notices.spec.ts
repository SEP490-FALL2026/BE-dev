import { SHARED_DEMO_V5 as F } from './shared-demo-v5';

describe('shared dataset v5: notices, software lists and the policy (SEED-TABLE §3.15)', () => {
  it('sends four notices BM-09: two wait for verification, one linked and recorded, one rejected', () => {
    expect(F.notices.map((notice) => [notice.employee, notice.kind, notice.handling])).toEqual([
      ['NV-ENG5', 'LONG_LEAVE', undefined],
      ['NV-DES4', 'DEPARTMENT_TRANSFER_OUT', 'LINK'],
      ['NV-DES3', 'DEPARTURE', 'REJECT'],
      ['NV-DES2', 'DEPARTURE', undefined],
    ]);
    for (const notice of F.notices) {
      const sender = F.people.find((person) => person.code === notice.sender)!;
      const department = F.departments.find((candidate) => candidate.code === sender.department)!;
      expect(department.head).toBe(notice.sender);
    }
  });

  it('writes the lists of ENG and DES and five proposals of their heads: 2 waiting, 2 accepted, 1 rejected with a reason', () => {
    expect(F.departmentSoftware.map((list) => [list.department, list.items.length])).toEqual([
      ['ENG', 4],
      ['DES', 3],
    ]);
    const outcomes = F.softwareProposals.map((proposal) => proposal.outcome).sort();
    expect(outcomes).toEqual(['ACCEPTED', 'ACCEPTED', 'PENDING', 'PENDING', 'REJECTED']);
    for (const proposal of F.softwareProposals.filter((candidate) => candidate.outcome === 'REJECTED'))
      expect(proposal.rejectionReason).toEqual(expect.any(String));
    // A proposal asks for a place that is not in the list yet, and nobody proposes the same place twice.
    const seen = new Set<string>();
    for (const proposal of F.softwareProposals) {
      const list = F.departmentSoftware.find((candidate) => candidate.department === proposal.department)!;
      expect(list.items.some((item) => item.application === proposal.application)).toBe(false);
      const id = `${proposal.department}:${proposal.application}:${proposal.plan}`;
      expect(seen.has(id)).toBe(false);
      seen.add(id);
    }
  });

  it('leaves ENG1 and DES1 without the acknowledgement of the policy: every other account that can sign in has read it', () => {
    expect(F.policyUnacknowledged).toEqual(['NV-ENG1', 'NV-DES1']);
    for (const code of F.policyUnacknowledged ?? [])
      expect(F.people.find((p) => p.code === code)!.account).not.toBeNull();
  });
});
