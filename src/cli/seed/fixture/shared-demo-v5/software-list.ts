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
        { application: 'slack', plan: 'slack-pro' },
        { application: 'm365', plan: 'm365-business-standard', note: 'Thư, lịch và tài liệu văn phòng.' },
      ],
    },
    {
      department: 'DES',
      items: [
        { application: 'figma', plan: 'figma-professional', note: 'Công cụ thiết kế chính của phòng.' },
        { application: 'adobe', plan: 'adobe-cc-all-apps', note: 'Dựng video và hiệu ứng.' },
        { application: 'slack', plan: 'slack-pro' },
      ],
    },
  ],
  softwareProposals: [
    {
      key: 'P01',
      department: 'ENG',
      application: 'zoom',
      plan: 'zoom-workplace-pro',
      reason: 'Họp với đối tác và khách hàng về lộ trình sản phẩm.',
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
  ],
};
