import type { DemoFixture } from '../demo-fixture.types';

/*
 * The software lists of two departments and the proposals of their heads (SEED-TABLE §3.15): what their people see first when they ask for software, written by the
 * IT Admin in charge of each (P16). Engineering and Design each have a head who proposed more places: two wait, two were accepted into the list, one was rejected with a
 * reason. ITO has no head and Finance writes no list.
 */
export const SOFTWARE_LIST_V5: Pick<DemoFixture, 'departmentSoftware' | 'softwareProposals'> = {
  departmentSoftware: [
    {
      department: 'ENG',
      items: [
        { application: 'jira', plan: 'jira-standard', note: 'Quản lý issue và sprint của mọi nhóm.' },
        { application: 'github', plan: 'github-team', note: 'Mã nguồn và review.' },
        {
          application: 'claude',
          plan: 'claude-team-standard',
          note: 'Trợ lý AI hỗ trợ lập trình và tài liệu kỹ thuật.',
        },
        { application: 'm365', plan: 'm365-business-standard', note: 'Thư, lịch và tài liệu văn phòng.' },
      ],
    },
    {
      department: 'DES',
      items: [
        { application: 'figma', plan: 'figma-professional', note: 'Công cụ thiết kế chính của phòng.' },
        { application: 'claude', plan: 'claude-team-standard', note: 'Hỗ trợ viết nội dung và mô tả thiết kế.' },
      ],
    },
  ],
  softwareProposals: [
    {
      key: 'P01',
      department: 'ENG',
      application: 'claude',
      plan: 'claude-team-premium',
      reason: 'Hỗ trợ phân tích kiến trúc và rà soát mã chuyên sâu cho các dự án trọng điểm.',
      outcome: 'PENDING',
    },
    {
      key: 'P02',
      department: 'ENG',
      application: 'google-workspace',
      plan: 'gws-business-standard',
      reason: 'Dùng chung lịch và tài liệu với khách hàng bên ngoài.',
      outcome: 'ACCEPTED',
    },
    {
      key: 'P03',
      department: 'ENG',
      application: 'chatgpt',
      plan: 'chatgpt-team',
      reason: 'Soạn tài liệu kỹ thuật và rà soát mã bằng trợ lý AI.',
      outcome: 'REJECTED',
      rejectionReason: 'Chưa có chính sách dữ liệu cho phép đưa mã nguồn vào dịch vụ bên ngoài; xin lại khi có.',
    },
    {
      key: 'P04',
      department: 'DES',
      application: 'canva',
      plan: 'canva-teams',
      reason: 'Làm ấn phẩm nhanh từ mẫu có sẵn cho khách hàng.',
      outcome: 'PENDING',
    },
    {
      key: 'P05',
      department: 'DES',
      application: 'm365',
      plan: 'm365-business-standard',
      reason: 'Soạn thư, bảng tính và bài trình bày gửi khách hàng.',
      outcome: 'ACCEPTED',
    },
    {
      key: 'P06',
      department: 'DES',
      application: 'github',
      plan: 'github-team',
      reason: 'Lưu tài nguyên thiết kế trực tiếp trên kho mã nguồn.',
      outcome: 'REJECTED',
      rejectionReason: 'Phòng Thiết kế lưu tài nguyên trên Figma; chưa cần thêm kho GitHub vào danh mục phòng.',
    },
    {
      kind: 'NEW_APPLICATION',
      key: 'P07',
      department: 'ENG',
      softwareName: 'Miro',
      homepageUrl: 'https://miro.com',
      vendorName: 'Miro',
      purpose: 'Vẽ sơ đồ kiến trúc hệ thống và cộng tác trực tuyến cho các đội kỹ thuật.',
      expectedUsers: 25,
      dataClass: 'INTERNAL',
      needsSso: true,
      integrationNote: 'Tích hợp liên kết tài liệu với Jira.',
      alternativesConsidered: 'FigJam hiện chưa đủ tiện ích vẽ sơ đồ kiến trúc lớn.',
      internalSoftware: false,
      expectedPlanNote: 'Gói Business theo ghế hàng tháng.',
      referenceUrl: 'https://miro.com/pricing/',
      reason: 'Đề xuất bổ sung Miro để phục vụ thiết kế kiến trúc kỹ thuật.',
      outcome: 'PENDING',
    },
    {
      kind: 'NEW_APPLICATION',
      key: 'P08',
      department: 'ENG',
      softwareName: 'HR Portal',
      homepageUrl: 'https://hr-portal.saoviet.example',
      vendorName: 'Công ty Cổ phần Công nghệ Sao Việt',
      purpose: 'Cổng tra cứu hồ sơ nhân sự và phê duyệt nghỉ phép nội bộ.',
      expectedUsers: 200,
      dataClass: 'INTERNAL',
      needsSso: true,
      integrationNote: 'Đồng bộ nhân sự nội bộ.',
      alternativesConsidered: 'Cổng nội bộ tự xây thay thế bảng tính thủ công.',
      internalSoftware: true,
      reason: 'Đưa ứng dụng nội bộ HR Portal vào danh mục phòng để nhân viên gửi yêu cầu cấp quyền.',
      outcome: 'ACCEPTED',
      acceptApplication: {
        functionalGroup: 'Văn phòng & cộng tác',
        dataSensitivity: 'MEDIUM',
        planName: 'Internal',
        review: {
          adminConsole: true,
          sso: true,
          memberExport: true,
          controlLevel: 'FULL',
          securityEvidence: 'NONE',
          dataLocation: 'VN (Nội bộ công ty)',
        },
      },
    },
  ],
};
