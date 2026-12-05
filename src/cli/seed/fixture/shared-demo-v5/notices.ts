import type { DemoFixture } from '../demo-fixture.types';

/*
 * The notices (BM-09) the heads send to the Super Admin (SEED-TABLE §3.15, pre-demo pass 1): two wait to be verified, one is recorded, one is rejected. The person of the
 * rejected one has a notice of departure already recorded by the Super Admin (S3a), so the notice has no basis left to be recorded on.
 * ENG5 is on a long leave from today and his account is locked (SEED-TABLE §1); two people have not read the policy republished for re-acknowledgement.
 */
export const NOTICES_V5: Pick<DemoFixture, 'notices' | 'policyUnacknowledged'> = {
  notices: [
    {
      key: 'N01',
      sender: 'NV-ENGH',
      employee: 'NV-ENG5',
      kind: 'LONG_LEAVE',
      proposedInDays: 0,
      note: 'Nghỉ dài hạn từ hôm nay theo đề nghị của nhân viên, chờ phòng Nhân sự xác minh.',
    },
    {
      key: 'N02',
      sender: 'NV-DESH',
      employee: 'NV-DES4',
      kind: 'DEPARTMENT_TRANSFER_OUT',
      toDepartment: 'FIN',
      proposedInDays: 7,
      note: 'Điều chuyển sang phòng Tài chính sau bảy ngày theo quyết định của ban lãnh đạo.',
      handling: 'LINK',
    },
    {
      key: 'N03',
      sender: 'NV-DESH',
      employee: 'NV-DES3',
      kind: 'DEPARTURE',
      proposedInDays: 3,
      note: 'Nhân viên báo nghỉ việc, đề nghị ghi nhận ngày cuối là ngày làm việc thứ ba.',
      handling: 'REJECT',
    },
    {
      key: 'N04',
      sender: 'NV-DESH',
      employee: 'NV-DES2',
      kind: 'DEPARTURE',
      proposedInDays: 10,
      note: 'Nhân viên dự kiến nghỉ việc sau mười ngày, chờ phòng Nhân sự xác minh ngày làm việc cuối.',
    },
    {
      key: 'N05',
      sender: 'NV-FINH',
      employee: 'NV-FIN2',
      kind: 'DEPARTURE',
      proposedInDays: 10,
      note: 'Trưởng phòng Tài chính báo kế toán tổng hợp nghỉ việc theo quyết định đã ghi nhận.',
      handling: 'LINK',
    },
    {
      key: 'N06',
      sender: 'NV-ENGH',
      employee: 'NV-ENG2',
      kind: 'LONG_LEAVE',
      proposedInDays: 14,
      note: 'Thông báo nghỉ dài hạn gửi nhầm đợt, phòng Nhân sự từ chối ghi nhận.',
      handling: 'REJECT',
    },
  ],
  policyUnacknowledged: ['NV-ENG1', 'NV-DES1'],
};
