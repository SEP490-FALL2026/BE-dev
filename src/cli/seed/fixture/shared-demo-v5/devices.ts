import type { DemoDevice, DemoFixture, DemoNewDevice } from '../demo-fixture.types';

/*
 * The company machines (SEED-TABLE §3.11). The old ones are entered through the initial record before the seat baseline closes; the new ones
 * after the Requests. No Windows plan comes with a machine (the catalog of v5 has none), and the Office key a machine runs is written from the
 * registry step on, after the Requests, so the cross-check of an earlier approval never sees it (D-18). R36 (the Office key as a Request of ENG1)
 * is refused by the API for a plan bound to a machine, so the key of SV-LT-001 is run by IT instead (D-27).
 */
const old = (
  n: number,
  rest: Omit<DemoDevice, 'assetCode' | 'deviceType' | 'serialNumber' | 'bundled'>,
): DemoDevice => ({
  assetCode: `SV-LT-00${n}`,
  deviceType: 'LAP',
  serialNumber: `SV-SN-LT-00${n}`,
  bundled: [],
  ...rest,
});

export const DEVICES: DemoDevice[] = [
  old(1, { holder: 'NV-ENG1', signature: true, acknowledge: true, tools: ['CODEX'], laterKeyOf: 'm365-office-stock' }),
  // Its collector also finds Claude Code, which the allowlist does not name: the usage of it is dropped and the tool is shown for review (COLLECTOR_UNLISTED).
  old(2, {
    holder: 'NV-ENG2',
    signature: true,
    acknowledge: true,
    tools: ['CODEX'],
    unlistedTools: ['CLAUDE_CODE'],
    laterKeyOf: 'm365-office-stock',
  }),
  // Handed over with its record signed (BM-06), waiting for the holder to confirm.
  old(3, { holder: 'NV-DES1', signature: true, acknowledge: false }),
  // The holder asked to stop the collection: the request waits for IT.
  old(4, { holder: 'NV-DES3', signature: true, acknowledge: true, stop: 'OPEN' }),
  old(5, { holder: 'NV-ENG5', signature: false, acknowledge: false, retire: true }),
];

/**
 * Bought after the baseline (the system gives the code): two in the stock, one of them running Office; one broken and still held by DES2;
 * the last is handed to the person who leaves suddenly, so his departure finds an open registration to take back.
 */
export const NEW_DEVICES: DemoNewDevice[] = [
  { hostname: 'SV-NEW-0001', serialNumber: 'SV-SN-NEW-0001', deviceType: 'LAP', bundled: [] },
  {
    hostname: 'SV-NEW-0002',
    serialNumber: 'SV-SN-NEW-0002',
    deviceType: 'LAP',
    bundled: [],
    keyOf: 'm365-office-stock',
  },
  {
    hostname: 'SV-NEW-0003',
    serialNumber: 'SV-SN-NEW-0003',
    deviceType: 'LAP',
    bundled: [],
    holder: 'NV-DES2',
    keyOf: 'm365-office-stock',
    condition: 'BROKEN',
  },
  {
    hostname: 'SV-NEW-0004',
    serialNumber: 'SV-SN-NEW-0004',
    deviceType: 'LAP',
    bundled: [],
    holder: 'NV-ENG4',
  },
  // The machine of the person who leaves suddenly and nobody has handled: the return task is open and due today.
  {
    hostname: 'SV-NEW-0005',
    serialNumber: 'SV-SN-NEW-0005',
    deviceType: 'LAP',
    bundled: [],
    holder: 'NV-ENG6',
  },
];

export const DEVICES_V5: Pick<DemoFixture, 'devices' | 'newDevices' | 'monitoringNotice'> = {
  devices: DEVICES,
  newDevices: NEW_DEVICES,
  monitoringNotice: {
    collected:
      '[W8] Số lượt phản hồi, tổng token theo công cụ AI và ngày; trạng thái đăng nhập, hạn mức và cửa sổ sử dụng trên máy công ty.',
    notCollected:
      'Không thu nội dung prompt, câu trả lời, mã nguồn, mật khẩu, token đăng nhập hoặc lịch sử duyệt web cá nhân.',
    purpose: 'Đối soát mức sử dụng công cụ AI do công ty cấp và hỗ trợ phân bổ chi phí; dữ liệu demo được mô phỏng.',
    retention: 'Dữ liệu được lưu theo chính sách lưu giữ của công ty và chỉ người có quyền mới được xem.',
    stopRight:
      'Người giữ máy có thể gửi yêu cầu dừng trong Thiết bị của tôi; IT Admin xử lý và xác nhận dừng thu thập.',
    includesToolStatus: true,
    requiresReacknowledgement: true,
  },
};
