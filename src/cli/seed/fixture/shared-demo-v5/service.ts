import type { DemoFixture } from '../demo-fixture.types';

/*
 * What happens to the seats after they were granted (SEED-TABLE §3.13, §3.15): the reports of an error in a seat, the seats returned by their
 * holders, and the renewal of a subscription. Reports and returns are made on seats of the baseline and of the Requests that complete.
 */
export const SERVICE_V5: Pick<DemoFixture, 'saasIssues' | 'returns' | 'renewals'> = {
  saasIssues: [
    {
      key: 'S01',
      reporter: 'NV-ENG1',
      plan: 'slack-pro',
      description: 'Không đăng nhập được Slack sau khi được cấp ghế: báo lời mời hết hạn.',
      end: 'NEW',
    },
    {
      key: 'S02',
      reporter: 'NV-DES1',
      plan: 'figma-professional',
      description: 'Không mở được tệp thiết kế dùng chung của phòng: báo thiếu quyền chỉnh sửa.',
      end: 'NEW',
    },
    {
      key: 'S03',
      reporter: 'NV-ENG2',
      plan: 'jira-standard',
      description: 'Không thấy dự án của nhóm trong Jira dù đã được cấp ghế.',
      end: 'IN_PROGRESS',
      reporterReply: 'Đã thử đăng nhập lại bằng trình duyệt khác, vẫn không thấy dự án.',
    },
    {
      key: 'S04',
      reporter: 'NV-FINH',
      plan: 'figma-professional',
      description: 'Ghế Figma của trưởng phòng báo bị khóa khi mở tệp báo cáo thiết kế.',
      end: 'WAITING_PROVIDER',
    },
    {
      key: 'S05',
      reporter: 'NV-ENG3',
      plan: 'm365-business-standard',
      description: 'Không gửi được thư từ hộp thư công ty, báo lỗi xác thực.',
      end: 'RESOLVED',
    },
    {
      key: 'S09',
      reporter: 'NV-DES1',
      plan: 'figma-professional',
      description: 'Mở lại tệp thiết kế trên Figma vẫn báo thiếu quyền chỉnh sửa.',
      end: 'DUPLICATE',
      duplicateOf: 'S02',
    },
  ],
  // FIN2 returns his baseline Slack seat and IT has taken it away; ENG1 and ENG2 return the seats the Requests granted and IT has not yet.
  returns: [
    {
      key: 'T01',
      holder: 'NV-ENG1',
      subscription: 'slack',
      reason: 'Chuyển sang dùng kênh của dự án khác, không còn cần ghế Slack này.',
      complete: false,
    },
    {
      key: 'T02',
      holder: 'NV-ENG2',
      subscription: 'jira',
      reason: 'Đã chuyển việc theo dõi sang bảng của nhóm khác, trả lại ghế Jira.',
      complete: false,
    },
    {
      key: 'T03',
      holder: 'NV-FIN2',
      subscription: 'slack',
      reason: 'Sắp nghỉ việc, trả lại ghế Slack đang giữ.',
      complete: true,
    },
  ],
  renewals: [
    {
      subscription: 'zoom',
      by: 'NV-ITA2',
      outcome: 'VENDOR_REFUSED',
      nextPeriod: false,
      outcomeNote:
        '[W8-SBF20-ZOOM] Nhà cung cấp chưa chấp thuận gói theo tháng của kỳ tiếp theo; IT làm việc tiếp và báo Finance.',
    },
  ],
};
