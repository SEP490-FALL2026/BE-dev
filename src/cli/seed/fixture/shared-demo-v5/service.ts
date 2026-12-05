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
      plan: 'claude-team-standard',
      description: 'Không đăng nhập được workspace Claude Team sau khi được cấp ghế: báo lời mời hết hạn.',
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
      key: 'S06',
      reporter: 'NV-DES2',
      plan: 'm365-business-standard',
      description: 'Không đồng bộ được lịch Microsoft 365 trên máy tính, IT đang kiểm tra quyền truy cập.',
      end: 'IN_PROGRESS',
    },
    {
      key: 'S07',
      reporter: 'NV-ENG2',
      plan: 'claude-team-standard',
      description: 'Không thấy dự án dùng chung trong Claude Team, IT đã cấp lại lời mời và kiểm tra truy cập.',
      end: 'RESOLVED',
    },
    {
      key: 'S08',
      reporter: 'NV-ENG1',
      plan: 'claude-team-standard',
      description: 'Báo lại sự cố lời mời Claude Team hết hạn, trùng với phiếu đã gửi trước đó.',
      end: 'DUPLICATE',
      duplicateOf: 'S01',
    },
    {
      key: 'S09',
      reporter: 'NV-DES1',
      plan: 'figma-professional',
      description: 'Mở lại tệp thiết kế trên Figma vẫn báo thiếu quyền chỉnh sửa.',
      end: 'DUPLICATE',
      duplicateOf: 'S02',
    },
    {
      key: 'S10',
      reporter: 'NV-ENGH',
      plan: 'github-team',
      description: 'Chờ nhà cung cấp GitHub xử lý giới hạn bảo mật SAML cho kho mã nguồn mới.',
      end: 'WAITING_PROVIDER',
    },
  ],
  returns: [
    {
      key: 'T01',
      holder: 'NV-ENG1',
      subscription: 'claude',
      reason: 'Chuyển sang nhóm dự án khác, tạm không còn cần ghế Claude Team — Standard này.',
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
      holder: 'NV-ITA3',
      subscription: 'google-workspace',
      reason: 'Chuyển sang dùng thống nhất Microsoft 365, hoàn trả ghế Google Workspace.',
      complete: true,
    },
    {
      key: 'T04',
      holder: 'NV-ITA2',
      subscription: 'canva',
      reason: 'Hoàn tất bàn giao tài khoản thiết kế mẫu, trả lại ghế Canva cho kho.',
      complete: true,
    },
  ],
  renewals: [
    {
      subscription: 'github',
      by: 'NV-ITA1',
      outcome: 'VENDOR_REFUSED',
      nextPeriod: false,
      outcomeNote:
        '[W8-SBF20-GITHUB] Nhà cung cấp chưa chấp thuận giảm ghế giữa kỳ cho kỳ thanh toán kế tiếp; IT trao đổi tiếp và báo Finance.',
    },
    {
      subscription: 'canva',
      by: 'NV-ITA2',
      outcome: 'VENDOR_REFUSED',
      nextPeriod: false,
      outcomeNote:
        '[W8-SBF20-CANVA] Nhà cung cấp yêu cầu giữ nguyên số ghế tối thiểu cho kỳ tiếp theo; IT đang trao đổi lại.',
    },
  ],
};
