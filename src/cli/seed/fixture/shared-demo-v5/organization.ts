import type { DemoDepartment, DemoFixture, DemoPerson } from '../demo-fixture.types';

/*
 * Shared demo v5 (SEED-TABLE §1): five business departments with a Cost Center each; HCN has no head so its Requests stop at
 * WAITING_CONTROLLED. The Super Admin is not here: the installation creates him, in no department (the demo-dataset option), and the seed retires the ADMIN department it makes. Every IT Admin answers for at
 * most four departments (QĐ-110l). Emails are fictitious and kept from v4 for every person who still exists (V4-V5-MAPPING.md).
 */
const unit = (code: string, name: string) => ({ code: `CC-${code}`, name });

const DEPARTMENTS: DemoDepartment[] = [
  {
    code: 'ENG',
    name: 'Phòng Kỹ thuật',
    function: 'Phát triển sản phẩm phần mềm; phần lớn Request MF-1.',
    head: 'NV-ENGH',
    itAdmin: 'NV-ITA1',
    costCenter: unit('ENG', 'Phòng Kỹ thuật'),
  },
  {
    code: 'DES',
    name: 'Phòng Thiết kế',
    function: 'Thiết kế giao diện; ngân sách sát mức, toàn bộ dữ liệu MF-5.',
    head: 'NV-DESH',
    itAdmin: 'NV-ITA2',
    costCenter: unit('DES', 'Phòng Thiết kế'),
  },
  {
    code: 'FIN',
    name: 'Phòng Tài chính - Kế toán',
    function: 'Kiểm soát ngân sách, đối soát chi phí; Finance thuộc phòng này.',
    head: 'NV-FINH',
    itAdmin: 'NV-ITA2',
    costCenter: unit('FIN', 'Phòng Tài chính - Kế toán'),
  },
  {
    code: 'ITO',
    name: 'Phòng Công nghệ thông tin',
    function: 'Quản trị danh mục phần mềm, cấp và thu hồi quyền.',
    head: 'NV-ITOH',
    itAdmin: 'NV-ITA3',
    costCenter: unit('ITO', 'Phòng Công nghệ thông tin'),
  },
  {
    code: 'HCN',
    name: 'Phòng Hành chính - Nhân sự',
    function: 'Quản lý hồ sơ nhân sự và điều phối công việc hành chính.',
    head: null,
    itAdmin: 'NV-ITA2',
    costCenter: unit('HCN', 'Phòng Hành chính - Nhân sự'),
  },
];

const person = (
  code: string,
  fullName: string,
  email: string,
  department: string | null,
  account: DemoPerson['account'],
  jobTitle: string,
  hireDaysAgo: number,
  employmentType: DemoPerson['employmentType'] = 'STAFF',
): DemoPerson => ({ code, fullName, email, department, employmentType, account, jobTitle, hireDaysAgo });

const PEOPLE: DemoPerson[] = [
  // Finance, spending approval and the Finance person (FIN).
  person('NV-CEO', 'Nguyễn Văn An', 'an.nguyen', 'FIN', 'EMPLOYEE', 'Giám đốc điều hành', 1095),
  person('NV-FINH', 'Phan Thị Ngọc', 'ngoc.phan', 'FIN', 'MANAGER', 'Trưởng phòng Tài chính - Kế toán', 980),
  person('NV-FIN1', 'Trịnh Văn Phúc', 'phuc.trinh', 'FIN', 'FINANCE', 'Chuyên viên Tài chính', 760),
  person('NV-FIN2', 'Dương Thị Thảo', 'thao.duong', 'FIN', 'EMPLOYEE', 'Kế toán tổng hợp', 540),
  // Engineering: the group of requests and the abrupt leaving (ENG4 has seats and open requests).
  person('NV-ENGH', 'Lê Minh Cường', 'cuong.le', 'ENG', 'MANAGER', 'Trưởng phòng Kỹ thuật', 1020),
  // ENG1, ENG2 and DES1 start their placement yesterday too, so that the Super Admin can record a transfer that takes effect on the day of the
  // demo even when the dataset is seeded that morning (MF-3 live, Owner 06/12/2026).
  {
    ...person('NV-ENG1', 'Phạm Thu Dung', 'dung.pham', 'ENG', 'EMPLOYEE', 'Kỹ sư phần mềm cao cấp', 820),
    placedDaysAgo: 1,
  },
  { ...person('NV-ENG2', 'Hoàng Văn Em', 'em.hoang', 'ENG', 'EMPLOYEE', 'Kỹ sư Backend', 690), placedDaysAgo: 1 },
  person('NV-ENG3', 'Vũ Thị Giang', 'giang.vu', 'ENG', 'EMPLOYEE', 'Kỹ sư Kiểm thử tự động', 485),
  person('NV-ENG4', 'Lương Hoàng Phi', 'phi.luong', 'ENG', 'EMPLOYEE', 'Kỹ sư DevOps', 610),
  {
    ...person('NV-ENG5', 'Phạm Anh Tuấn', 'tuan.pham', 'ENG', 'EMPLOYEE', 'Kỹ sư Frontend', 430),
    lockedInDemo: true,
  },
  // Leaves suddenly (BLOCK_NOW) the day of the seed and nobody has handled it: rights K2 (Google Workspace) and K1 (ChatGPT Plus, R51), a machine, an open Request (R52).
  person('NV-ENG6', 'Đặng Minh Hải', 'hai.dang', 'ENG', 'EMPLOYEE', 'Kỹ sư dữ liệu', 310),
  // Design: budget tight, usage data for MF-5.
  person('NV-DESH', 'Bùi Ngọc Khánh', 'khanh.bui', 'DES', 'MANAGER', 'Trưởng phòng Thiết kế', 910),
  {
    ...person('NV-DES1', 'Đỗ Thị Lan', 'lan.do', 'DES', 'EMPLOYEE', 'Chuyên viên Thiết kế UI/UX', 725),
    placedDaysAgo: 1,
  },
  person('NV-DES2', 'Ngô Văn Mạnh', 'manh.ngo', 'DES', 'EMPLOYEE', 'Chuyên viên Thiết kế đồ họa', 575),
  person('NV-DES3', 'Trương Thị Hoa', 'hoa.truong', 'DES', 'EMPLOYEE', 'Chuyên viên Thiết kế sản phẩm', 395),
  // Transfer DES -> FIN effective tomorrow (MF-3), no Request open; the account is not activated yet (SEED-TABLE §1, §3.8).
  // NV-DES4 has no account (the invitation is the one in accountStates.invited), so the email is never used as a login.
  { ...person('NV-DES4', 'Nguyễn Anh Khôi', 'khoi.nguyen', 'DES', null, 'Chuyên viên Phân tích thiết kế', 240) },
  // Transfer ITO -> ENG effective today (MF-3): the start of his placement is moved a day back so that today is after it (`placedDaysAgo`); he keeps a
  // Canva seat outside the software list of ENG and has a Request open in ITO (R53), closed by the system when the transfer takes effect.
  {
    ...person('NV-ITO1', 'Hồ Thị Yến', 'yen.ho', 'ITO', 'EMPLOYEE', 'Chuyên viên Hỗ trợ kỹ thuật', 350),
    placedDaysAgo: 1,
  },
  person('NV-ITOH', 'Trần Văn Thành', 'thanh.tran', 'ITO', 'MANAGER', 'Trưởng phòng Công nghệ thông tin', 830),
  person('NV-HCN1', 'Tạ Ngọc Mai', 'mai.ta', 'HCN', 'EMPLOYEE', 'Chuyên viên Hành chính', 410),
  person('NV-HCN2', 'Đỗ Minh Linh', 'linh.do', 'HCN', 'EMPLOYEE', 'Chuyên viên Nhân sự', 365),
  // IT Admins: ITA1 for ENG, ITA2 for DES and FIN, ITA3 for ITO (leaving; handover in S3b2).
  person('NV-ITA1', 'Lý Minh Quân', 'quan.ly', 'ITO', 'IT_ADMIN', 'Quản trị hệ thống cao cấp', 880),
  person('NV-ITA2', 'Mai Thị Rạng', 'rang.mai', 'ITO', 'IT_ADMIN', 'Quản trị hệ thống & bản quyền', 640),
  person('NV-ITA3', 'Kim Văn Tú', 'tu.kim', 'ITO', 'IT_ADMIN', 'Quản trị hạ tầng IT', 515),
  // Additional staff for >= 2 EFFECTIVE transfers and >= 2 closed MF-2 departures (VD-8).
  {
    ...person('NV-ITO2', 'Trần Quang Huy', 'huy.tran', 'ITO', 'EMPLOYEE', 'Chuyên viên Hỗ trợ hạ tầng', 280),
    placedDaysAgo: 1,
  },
  person('NV-ENG7', 'Võ Minh Khoa', 'khoa.vo', 'ENG', 'EMPLOYEE', 'Kỹ sư Hệ thống', 460),
  person('NV-DES5', 'Lê Thị Thu Hà', 'ha.le', 'DES', 'EMPLOYEE', 'Chuyên viên Đồ họa 2D', 370),
  // Additional staff for >= 2 REVOKING and >= 2 CLOSED transfers (SPEC §14.4).
  {
    ...person('NV-ENG8', 'Vũ Minh Khang', 'khang.vu', 'ENG', 'EMPLOYEE', 'Kỹ sư kiểm thử', 600),
    placedDaysAgo: 1,
  },
  {
    ...person('NV-ENG9', 'Ngô Thanh Hà', 'ha.ngo', 'ENG', 'EMPLOYEE', 'Kỹ sư dữ liệu', 640),
    placedDaysAgo: 1,
  },
];

export const ORGANIZATION_V5: Pick<
  DemoFixture,
  'departments' | 'people' | 'employeeImports' | 'accountStates' | 'approvalRoles'
> = {
  departments: DEPARTMENTS,
  people: PEOPLE,
  employeeImports: [],
  accountStates: {
    locked: [{ employee: 'NV-ENG5', reason: 'Demo khóa tài khoản: nghỉ dài từ hôm nay (BM-09).' }],
    invited: ['NV-DES4'],
  },
  approvalRoles: { SPENDING_APPROVER: 'NV-CEO' },
};
