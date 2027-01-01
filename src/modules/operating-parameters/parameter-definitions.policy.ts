import { AI_SWITCHES } from './parameter-ai-switches.policy';
export type ParameterValue = number | string | number[];
export type ParameterValues = Record<string, ParameterValue>;

/** The groups the screen sorts the parameters into, in the order it shows them. */
import { BUDGET_PARAMETER_DEFINITIONS } from './parameter-definitions-budget.types';

export const PARAMETER_GROUPS = [
  'WORKFLOW',
  'BUDGET',
  'PERSONNEL',
  'PROVISIONING',
  'DOCUMENT',
  'SUBSCRIPTION',
  'USAGE',
  'AI',
] as const;
export type ParameterGroup = (typeof PARAMETER_GROUPS)[number];

/** What the screen shows for each group, in Vietnamese. */
export const GROUP_LABELS: Record<ParameterGroup, string> = {
  WORKFLOW: 'Phê duyệt và quy trình',
  BUDGET: 'Ngân sách và chi phí',
  PERSONNEL: 'Nhân sự và bàn giao',
  PROVISIONING: 'Cấp phát và báo lỗi SaaS',
  DOCUMENT: 'Tài liệu',
  SUBSCRIPTION: 'Thuê bao và gia hạn',
  USAGE: 'Sử dụng và lãng phí',
  AI: 'Trợ lý AI',
};

/** Most choices an enum parameter offers; the registry of nested arrays records the same bound. */
export const ENUM_OPTIONS_MAX = 10;

type Shape =
  | { kind: 'int'; min: number; max: number }
  /** `optionLabels` holds the Vietnamese label of each option, keyed by the option. */
  | { kind: 'enum'; options: readonly string[]; optionLabels: Readonly<Record<string, string>> }
  /** Whole numbers within [min, max], `length` of them, strictly rising or falling. */
  | {
      kind: 'int-list';
      min: number;
      max: number;
      length: { min: number; max: number };
      order: 'ascending' | 'descending';
    };

export interface ParameterDefinition {
  key: string;
  /** What the screen shows for the parameter, in Vietnamese. */
  label: string;
  group: ParameterGroup;
  shape: Shape;
  default: ParameterValue;
  unit: string;
  /** The unit in Vietnamese. */
  unitLabel: string;
  description: string;
  /** Where the story that fixes it says so. */
  source: string;
  /** Who sets it (`QĐ-103z`(1), L1-19): the Super Admin unless the definition says Finance. */
  owner?: 'SUPER_ADMIN' | 'FINANCE';
}

/**
 * Every parameter the Super Admin can set (`US-01-04`), with the domain a value must stay in and the value a new
 * installation starts with (AC-7). The domains are the ones the stories give; where a story leaves the number
 * to the technical design (`OQ-A-05`) the default here is that design's choice and is meant to be changed.
 *
 * The list is ordered by group (the order of {@link PARAMETER_GROUPS}), so the screen shows it as it comes.
 *
 * The budget period is the calendar year (`FR-5.1`, `QĐ-104e`(1)), so there is no parameter for when it begins, none for
 * its kind and none for a high-value threshold or a 50 % rate (`QĐ-82c`).
 *
 * Not here on purpose: the time zone (set once at installation, `QĐ-47d`), and the reporting currency, which lock
 * once rates or priced subscriptions exist (AC-9) — it joins when the slice that holds those exists. The same goes
 * for the notice text of the device collector (AC-2) and the per-application detection thresholds (AC-1, AC-5).
 */
export const PARAMETER_DEFINITIONS: readonly ParameterDefinition[] = [
  {
    key: 'APPROVAL_SLA_WORKING_DAYS',
    label: 'Hạn xử lý một bước phê duyệt',
    group: 'WORKFLOW',
    shape: { kind: 'int', min: 1, max: 30 },
    default: 2,
    unit: 'working days',
    unitLabel: 'ngày làm việc',
    description: 'Số ngày làm việc một bước phê duyệt được chờ trước khi bị đánh dấu chậm.',
    source: 'FR-3.8, OI-14a',
  },
  {
    key: 'GRANT_SLA_WORKING_DAYS',
    label: 'Hạn cấp quyền sau khi phê duyệt',
    group: 'WORKFLOW',
    shape: { kind: 'int', min: 1, max: 30 },
    default: 2,
    unit: 'working days',
    unitLabel: 'ngày làm việc',
    description:
      'Số ngày làm việc một Request đã duyệt được chờ cấp quyền xong trước khi IT Admin phụ trách được nhắc.',
    source: 'FR-8.2, FR-2.5, QĐ-94j',
  },
  {
    key: 'BACKLOG_ALERT_THRESHOLD',
    label: 'Ngưỡng tồn đọng bước phê duyệt',
    group: 'WORKFLOW',
    shape: { kind: 'int', min: 1, max: 500 },
    default: 10,
    unit: 'steps',
    unitLabel: 'bước',
    description: 'Số bước phê duyệt một người được giữ cùng lúc trước khi Super Admin được báo tồn đọng.',
    source: 'FR-3.8, US-05-10',
  },
  {
    key: 'SPEND_SUBMISSION_WAIT_WORKING_DAYS',
    label: 'Hạn chờ trình duyệt chi',
    group: 'WORKFLOW',
    shape: { kind: 'int', min: 1, max: 30 },
    default: 2,
    unit: 'working days',
    unitLabel: 'ngày làm việc',
    description: 'Số ngày làm việc một Request có chi phí được chờ trình duyệt chi trước khi được nhắc.',
    source: 'FR-8.2, QĐ-82e',
  },
  {
    key: 'RENEWAL_WINDOW_DAYS',
    label: 'Số ngày trước ngày kết thúc được gửi yêu cầu gia hạn',
    group: 'WORKFLOW',
    shape: { kind: 'int', min: 1, max: 90 },
    default: 30,
    unit: 'days',
    unitLabel: 'ngày',
    description:
      'Số ngày trước ngày kết thúc đã duyệt của một quyền có thời hạn mà người giữ được gửi Request tiếp tục sử dụng. Quyền đã đến lúc được gửi thì giữ giá trị của lúc đó.',
    source: 'BR-MF1-08a, QĐ-108b',
  },
  ...BUDGET_PARAMETER_DEFINITIONS,
  {
    key: 'PERSONNEL_NOTICE_REVIEW_WORKING_DAYS',
    label: 'Hạn xử lý thông báo biến động nhân sự',
    group: 'PERSONNEL',
    shape: { kind: 'int', min: 1, max: 30 },
    default: 2,
    unit: 'working days',
    unitLabel: 'ngày làm việc',
    description:
      'Số ngày làm việc Super Admin có để xác minh và ghi nhận, hoặc từ chối, thông báo biến động nhân sự do trưởng phòng gửi.',
    source: 'FR-2.14, FR-8.2',
  },
  {
    key: 'PROVISIONING_RETRY_COUNT',
    label: 'Số lần thử lại cấp/thu hồi',
    group: 'PROVISIONING',
    shape: { kind: 'int', min: 0, max: 10 },
    default: 3,
    unit: 'attempts',
    unitLabel: 'lần',
    description: 'Số lần một lần cấp hoặc thu hồi thất bại được thử lại trước khi chuyển cho IT Admin.',
    source: 'FR-2.5, QĐ-62i, OQ-A-05',
  },
  {
    key: 'SAAS_ISSUE_RESPONSE_WORKING_DAYS',
    label: 'Hạn tiếp nhận báo lỗi SaaS',
    group: 'PROVISIONING',
    shape: { kind: 'int', min: 1, max: 30 },
    default: 1,
    unit: 'working days',
    unitLabel: 'ngày làm việc',
    description:
      'Số ngày làm việc IT Admin phụ trách có để tiếp nhận một báo lỗi SaaS mới trước khi được nhắc. Lời nhắc không chuyển người xử lý và không đóng phiếu.',
    source: 'FR-2.15, FR-8.2',
  },
  {
    key: 'SAAS_ISSUE_REOPEN_WORKING_DAYS',
    label: 'Hạn mở lại báo lỗi SaaS',
    group: 'PROVISIONING',
    shape: { kind: 'int', min: 1, max: 30 },
    default: 5,
    unit: 'working days',
    unitLabel: 'ngày làm việc',
    description:
      'Số ngày làm việc sau khi báo lỗi SaaS được giải quyết mà người báo còn được mở lại. Quá hạn thì phiếu đóng, chỉ gửi được báo lỗi mới.',
    source: 'FR-2.15, FR-8.2',
  },
  {
    key: 'REVOCATION_DUE_WORKING_DAYS',
    label: 'Hạn thu hồi quyền (ngày làm việc)',
    group: 'PROVISIONING',
    shape: { kind: 'int', min: 1, max: 30 },
    default: 5,
    unit: 'working days',
    unitLabel: 'ngày làm việc',
    description:
      'Số ngày làm việc IT Admin có để thu hồi xong một quyền khi người dùng trả lại, trưởng phòng báo không cần, quyền hết thời hạn hoặc người giữ thôi giữ vai được cấp quyền theo vai, đếm từ ngày tạo tác vụ (ngày tạo là ngày 1 nếu là ngày làm việc, không thì ngày làm việc kế tiếp). Với thu hồi seat ít dùng do trưởng phòng quyết, đếm từ ngày được bắt đầu thu hồi (sau số ngày báo trước). Nghỉ việc và điều chuyển không dùng tham số này: hạn khi nghỉ việc là ngày làm việc cuối; khi điều chuyển là ngày hiệu lực điều chuyển, hoặc ngày tạo tác vụ nếu muộn hơn.',
    source: 'QĐ-116q, FR-8.2',
  },
  {
    key: 'DOCUMENT_MAX_SIZE_MB',
    label: 'Dung lượng tối đa của tệp tài liệu',
    group: 'DOCUMENT',
    shape: { kind: 'int', min: 1, max: 50 },
    default: 10,
    unit: 'MB',
    unitLabel: 'MB',
    description:
      'Dung lượng tối đa của mỗi tệp khi tải lên hợp đồng, chứng từ mua hàng hoặc hồ sơ ngân sách, gồm tệp giải trình rà soát quý. Tệp vượt mức này bị từ chối.',
    source: 'US-04-04 AC-10',
  },
  {
    key: 'SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY',
    label: 'Nhắc điều chỉnh gói tháng trước ngày thanh toán',
    group: 'SUBSCRIPTION',
    shape: { kind: 'int', min: 1, max: 28 },
    default: 7,
    unit: 'days',
    unitLabel: 'ngày',
    description:
      'Số ngày trước ngày thanh toán kế tiếp của thuê bao trả theo tháng mà IT Admin được nhắc điều chỉnh số seat. Kỳ đang chạy giữ giá trị lúc bắt đầu kỳ.',
    source: 'FR-1.4, FR-8.2',
  },
  {
    key: 'SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL',
    label: 'Nhắc điều chỉnh gói năm trước hạn báo hủy',
    group: 'SUBSCRIPTION',
    shape: { kind: 'int', min: 1, max: 180 },
    default: 30,
    unit: 'days',
    unitLabel: 'ngày',
    description:
      'Số ngày trước hạn báo hủy của thuê bao trả theo năm mà IT Admin được nhắc điều chỉnh số seat. Kỳ đang chạy giữ giá trị lúc bắt đầu kỳ.',
    source: 'FR-1.4, FR-8.2',
  },
  {
    key: 'SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL',
    label: 'Cảnh báo khẩn gói năm trước hạn báo hủy',
    group: 'SUBSCRIPTION',
    shape: { kind: 'int', min: 1, max: 90 },
    default: 7,
    unit: 'days',
    unitLabel: 'ngày',
    description:
      'Số ngày trước hạn báo hủy của thuê bao trả theo năm mà cảnh báo chuyển sang mức khẩn. Kỳ đang chạy giữ giá trị lúc bắt đầu kỳ.',
    source: 'FR-1.4, FR-8.2',
  },
  {
    key: 'SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS',
    label: 'Hạn nộp hóa đơn mua thêm seat',
    group: 'SUBSCRIPTION',
    shape: { kind: 'int', min: 1, max: 30 },
    default: 5,
    unit: 'working days',
    unitLabel: 'ngày làm việc',
    description:
      'Số ngày làm việc để nộp hóa đơn mua thêm seat theo hạn thường. Tính từ ngày mua nếu đó là ngày làm việc, hoặc từ ngày làm việc kế tiếp.',
    source: 'QĐ-115h, QĐ-117m',
  },
  {
    key: 'SEAT_PURCHASE_LATE_INVOICE_DAYS',
    label: 'Hạn nộp hóa đơn mua thêm seat xuất sau',
    group: 'SUBSCRIPTION',
    shape: { kind: 'int', min: 1, max: 365 },
    default: 95,
    unit: 'days',
    unitLabel: 'ngày',
    description:
      'Số ngày lịch tính từ ngày mua thêm seat để nộp hóa đơn xuất sau cho thuê bao không trả theo tháng. Với hóa đơn xuất sau của kỳ thuê bao năm, tính từ ngày thanh toán của kỳ.',
    source: 'QĐ-115p, QĐ-117m',
  },
  {
    key: 'DETECTION_THRESHOLD_DAYS',
    label: 'Ngưỡng ngày không dùng của seat',
    group: 'USAGE',
    shape: { kind: 'int-list', min: 1, max: 365, length: { min: 3, max: 3 }, order: 'ascending' },
    default: [30, 60, 90],
    unit: 'days',
    unitLabel: 'ngày',
    description:
      'Ba mốc số ngày không dùng, tăng dần, để đánh dấu một seat: theo dõi, xem xét, thu hồi. Dữ liệu sử dụng chỉ lưu 6 tháng nên ngưỡng trên 180 ngày không đạt được.',
    source: 'FR-4.12',
  },
  {
    key: 'GHOST_SEAT_NEW_ASSIGNMENT_GRACE_DAYS',
    label: 'Số ngày chưa xét seat mới cấp',
    group: 'USAGE',
    shape: { kind: 'int', min: 1, max: 60 },
    default: 14,
    unit: 'days',
    unitLabel: 'ngày',
    description:
      'Số ngày tính từ ngày seat bắt đầu dùng được mà quy tắc phát hiện seat ít dùng bỏ qua seat đó, để người dùng có thời gian bắt đầu.',
    source: 'FR-4.9, A.4',
  },
  {
    key: 'GHOST_SEAT_DECISION_WORKING_DAYS',
    label: 'Hạn trưởng phòng quyết định seat ít dùng',
    group: 'USAGE',
    shape: { kind: 'int', min: 1, max: 20 },
    default: 5,
    unit: 'working days',
    unitLabel: 'ngày làm việc',
    description:
      'Số ngày làm việc trưởng phòng có để giữ, thu hồi hoặc miễn trừ một seat hệ thống khuyến nghị, tính từ ngày khuyến nghị vào hàng chờ. Quá hạn chỉ có nhắc và cảnh báo cho IT Admin.',
    source: 'QĐ-66t, FR-4.12',
  },
  {
    key: 'GHOST_SEAT_REVOCATION_GRACE_DAYS',
    label: 'Số ngày báo trước khi thu hồi seat ít dùng',
    group: 'USAGE',
    shape: { kind: 'int', min: 0, max: 30 },
    default: 0,
    unit: 'calendar days',
    unitLabel: 'ngày lịch',
    description:
      'Số ngày lịch sau khi trưởng phòng quyết thu hồi mà người giữ được báo trước khi IT Admin được thu hồi seat.',
    source: 'QĐ-94j, BR-MF5-04',
  },
  {
    key: 'RULE_SCHEDULE_G1_G2',
    label: 'Lịch chạy quy tắc phát hiện lãng phí (dữ liệu nội bộ)',
    group: 'USAGE',
    shape: {
      kind: 'enum',
      options: ['DAILY', 'WEEKLY'],
      optionLabels: { DAILY: 'Hằng ngày', WEEKLY: 'Hằng tuần' },
    },
    default: 'DAILY',
    unit: 'schedule',
    unitLabel: 'lịch',
    description: 'Tần suất chạy các quy tắc phát hiện lãng phí chỉ dùng dữ liệu trong hệ thống (G1, G2).',
    source: 'FR-4.12b',
  },
  {
    key: 'RULE_SCHEDULE_G3_G4',
    label: 'Lịch chạy quy tắc phát hiện lãng phí (dữ liệu sử dụng)',
    group: 'USAGE',
    shape: {
      kind: 'enum',
      options: ['DAILY', 'WEEKLY'],
      optionLabels: { DAILY: 'Hằng ngày', WEEKLY: 'Hằng tuần' },
    },
    default: 'WEEKLY',
    unit: 'schedule',
    unitLabel: 'lịch',
    description: 'Tần suất chạy các quy tắc phát hiện lãng phí dùng dữ liệu sử dụng (G3, G4).',
    source: 'FR-4.12b',
  },
  {
    key: 'AI_ENABLED',
    label: 'Công tắc tổng của các tính năng AI',
    group: 'AI',
    shape: { kind: 'enum', options: ['ON', 'OFF'], optionLabels: { ON: 'Bật', OFF: 'Tắt' } },
    default: 'OFF',
    unit: 'switch',
    unitLabel: 'công tắc',
    description:
      'Công tắc tổng: khi tắt, hệ thống không gọi dịch vụ AI cho bất kỳ tính năng nào và mọi luồng làm việc chạy thủ công như cũ.',
    source: 'OQ-G-08, US-15-05',
  },
  ...AI_SWITCHES,
  {
    key: 'AI_PROVIDER_MODE',
    label: 'Nguồn trả lời của AI',
    group: 'AI',
    shape: {
      kind: 'enum',
      options: ['SIMULATED', 'MODEL'],
      optionLabels: { SIMULATED: 'Giả lập (không gọi model)', MODEL: 'Model AI' },
    },
    default: 'SIMULATED',
    unit: 'mode',
    unitLabel: 'chế độ',
    description:
      'Giả lập: hệ thống tự dựng câu mẫu từ dữ liệu nguồn, không gọi model, kết quả mang nhãn "giả lập — không phải AI". Model AI: gọi dịch vụ AI của nhóm. Chỉ có hiệu lực khi công tắc AI đang bật.',
    source: 'QĐ-102f, US-15-05 AC-16',
  },
  {
    key: 'CEILING_AI_TRUSTED',
    label: 'Tin cậy kết quả AI đọc văn bản Trần ngân sách',
    group: 'AI',
    shape: {
      kind: 'enum',
      options: ['OFF', 'ON'],
      optionLabels: { ON: 'Bật', OFF: 'Tắt' },
    },
    default: 'OFF',
    unit: 'switch',
    unitLabel: 'công tắc',
    description:
      'Khi tắt (mặc định), kết quả đọc PDF văn bản giao Trần ngân sách bằng AI luôn hiển thị cảnh báo cần kiểm thủ công. Super Admin chỉ bật sau khi đánh giá báo cáo eval.',
    source: 'D14-49, D14-56',
  },
];

const BY_KEY = new Map(PARAMETER_DEFINITIONS.map((definition) => [definition.key, definition]));

export function definitionOf(key: string): ParameterDefinition | undefined {
  return BY_KEY.get(key);
}

/** Who sets the parameter: the role named by its definition, the Super Admin by default. */
export const parameterOwnerOf = (key: string): 'SUPER_ADMIN' | 'FINANCE' => definitionOf(key)?.owner ?? 'SUPER_ADMIN';

/** Whether a holder of these roles sets the parameter: only the role that owns it does (the Super Admin does not set Finance's). */
export const rolesMaySet = (roles: readonly string[], key: string): boolean => roles.includes(parameterOwnerOf(key));

/** Whether a holder of these roles reads the parameter and its history: the Super Admin reads all, Finance only its own. */
export const rolesMayRead = (roles: readonly string[], key: string): boolean =>
  roles.includes('SUPER_ADMIN') || rolesMaySet(roles, key);

export function defaultValues(): ParameterValues {
  return Object.fromEntries(PARAMETER_DEFINITIONS.map((definition) => [definition.key, definition.default]));
}

/** The effective value of each parameter: the one set by the Super Admin, or the default. */
export function effectiveValues(rows: readonly { key: string; value: ParameterValue }[]): ParameterValues {
  const values = defaultValues();
  for (const row of rows) if (definitionOf(row.key)) values[row.key] = row.value;

  return values;
}

export type ParameterValidation =
  { ok: true } | { ok: false; reason: 'UNKNOWN_KEY' | 'WRONG_TYPE' | 'OUT_OF_RANGE' | 'INCONSISTENT' };

const isWhole = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

function validateShape(shape: Shape, value: unknown): ParameterValidation {
  if (shape.kind === 'int') {
    if (!isWhole(value)) return { ok: false, reason: 'WRONG_TYPE' };

    return value >= shape.min && value <= shape.max ? { ok: true } : { ok: false, reason: 'OUT_OF_RANGE' };
  }
  if (shape.kind === 'enum') {
    return typeof value === 'string' && shape.options.includes(value)
      ? { ok: true }
      : { ok: false, reason: 'OUT_OF_RANGE' };
  }
  if (!Array.isArray(value) || !value.every(isWhole)) return { ok: false, reason: 'WRONG_TYPE' };
  if (value.length < shape.length.min || value.length > shape.length.max) return { ok: false, reason: 'OUT_OF_RANGE' };
  if (value.some((item) => item < shape.min || item > shape.max)) return { ok: false, reason: 'OUT_OF_RANGE' };
  const ordered = value.every((item, index) =>
    index === 0 ? true : shape.order === 'ascending' ? item > value[index - 1] : item < value[index - 1],
  );

  return ordered ? { ok: true } : { ok: false, reason: 'OUT_OF_RANGE' };
}

/**
 * Whether `value` is allowed for `key`: a value must be in its own domain.
 */
export function validateParameterValue(key: string, value: unknown): ParameterValidation {
  const definition = definitionOf(key);
  if (!definition) return { ok: false, reason: 'UNKNOWN_KEY' };

  return validateShape(definition.shape, value);
}
