import { SHARED_DEMO_V5 as F } from './shared-demo-v5';
import { UPGRADEABLE_DEMO_MONITORING_NOTICES } from './shared-demo-v5/devices';

describe('shared dataset v5: notices, software lists and the policy (SEED-TABLE §3.15)', () => {
  it('VD-7A13: states the exact Tool 1.5.18 collector scope, stop right, includesToolStatus=false, and keeps prior versions upgradeable', () => {
    expect(F.monitoringNotice).toMatchObject({
      collected:
        'Số lượt phản hồi và tổng token theo công cụ AI và ngày trên máy công ty. Bộ thu thập đọc và gửi kèm email tài khoản AI cùng số dùng theo từng tài khoản để đối soát tài khoản công ty với tài khoản ngoài công ty; tại máy lưu số dùng 30 ngày để hiển thị cho bạn và lưu bảng mã tài khoản ⟷ email tới khi gỡ ghi danh. Bộ thu thập gửi khi bạn đồng ý từng lượt; khi bạn bật tự gửi, bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 14 ngày gần nhất). Bộ thu thập có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng.',
      notCollected:
        'Không gửi khỏi máy nội dung prompt, câu trả lời, mã nguồn, mật khẩu, token đăng nhập hoặc lịch sử duyệt web; bộ thu thập chỉ đọc tại máy để đếm.',
      retention:
        'Số dùng theo ngày trên hệ thống lưu 6 tháng (và xóa sau 30 ngày kể từ ngày làm việc cuối khi người giữ máy nghỉ việc); bằng chứng đã đưa vào một khuyến nghị lưu theo khuyến nghị đó. Bạn và IT Admin phụ trách thấy chi tiết và email tài khoản AI (nếu bạn dùng tài khoản công ty của đồng nghiệp trên máy mình thì bạn và IT Admin phụ trách bạn thấy email đó); trưởng phòng chỉ thấy trạng thái hoạt động, ngày hoạt động gần nhất, căn cứ khuyến nghị và số ngày chỉ dùng tài khoản ngoài công ty, không thấy email hay số lượt/token chi tiết.',
      stopRight:
        'Người giữ máy gửi yêu cầu dừng trong Thiết bị của tôi; IT Admin xác nhận dừng thì hệ thống thôi nhận dữ liệu, bộ thu thập dừng đọc, dừng ghi tại máy và không gửi nữa. Gỡ cài đặt bộ thu thập luôn xóa dữ liệu đã lưu tại máy.',
      includesToolStatus: false,
      includesAccountIdentity: true,
      requiresReacknowledgement: true,
    });
    expect(F.monitoringNotice.collected).not.toContain('trạng thái đăng nhập');
    expect(F.monitoringNotice.collected).not.toContain('hạn mức');
    expect(F.monitoringNotice.stopRight).not.toContain('vẫn có thể ghi tại máy');
    expect(UPGRADEABLE_DEMO_MONITORING_NOTICES).toHaveLength(3);
    expect(UPGRADEABLE_DEMO_MONITORING_NOTICES.every((item) => item.includesToolStatus === true)).toBe(true);
    expect(UPGRADEABLE_DEMO_MONITORING_NOTICES[2].collected).toContain('tối đa 14 ngày gần nhất');
  });
  it('sends six notices BM-09: two wait for verification, two linked and recorded, two rejected', () => {
    expect(F.notices.map((notice) => [notice.employee, notice.kind, notice.handling])).toEqual([
      ['NV-ENG5', 'LONG_LEAVE', undefined],
      ['NV-DES4', 'DEPARTMENT_TRANSFER_OUT', 'LINK'],
      ['NV-DES3', 'DEPARTURE', 'REJECT'],
      ['NV-DES2', 'DEPARTURE', undefined],
      ['NV-FIN2', 'DEPARTURE', 'LINK'],
      ['NV-ENG2', 'LONG_LEAVE', 'REJECT'],
    ]);
    for (const notice of F.notices) {
      const sender = F.people.find((person) => person.code === notice.sender)!;
      const department = F.departments.find((candidate) => candidate.code === sender.department)!;
      expect(department.head).toBe(notice.sender);
    }
  });

  it('writes the lists of ENG and DES and proposals of their heads: 3 waiting, 3 accepted, 2 rejected with a reason (including 2 NEW_APPLICATION)', () => {
    expect(F.departmentSoftware.map((list) => [list.department, list.items.length])).toEqual([
      ['ENG', 4],
      ['DES', 2],
    ]);
    const outcomes = F.softwareProposals.map((proposal) => proposal.outcome).sort();
    expect(outcomes).toEqual([
      'ACCEPTED',
      'ACCEPTED',
      'ACCEPTED',
      'PENDING',
      'PENDING',
      'PENDING',
      'REJECTED',
      'REJECTED',
    ]);
    for (const proposal of F.softwareProposals.filter((candidate) => candidate.outcome === 'REJECTED'))
      expect(proposal.rejectionReason).toEqual(expect.any(String));
    // A proposal asks for a place (application + plan) that is not in the list yet, and nobody proposes the same place twice.
    const seen = new Set<string>();
    for (const proposal of F.softwareProposals) {
      if (proposal.kind === 'NEW_APPLICATION') {
        const id = `${proposal.department}:NEW:${proposal.softwareName.toLowerCase()}`;
        expect(seen.has(id)).toBe(false);
        seen.add(id);
        continue;
      }
      const list = F.departmentSoftware.find((candidate) => candidate.department === proposal.department)!;
      expect(list.items.some((item) => item.application === proposal.application && item.plan === proposal.plan)).toBe(
        false,
      );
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
