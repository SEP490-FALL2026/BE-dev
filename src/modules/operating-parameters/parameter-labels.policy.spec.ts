import {
  ENUM_OPTIONS_MAX,
  GROUP_LABELS,
  PARAMETER_DEFINITIONS,
  PARAMETER_GROUPS,
  defaultValues,
  definitionOf,
  validateParameterValue,
} from './parameter-definitions.policy';

const SWITCH_LABELS = { ON: 'Bật', OFF: 'Tắt' };
const SCHEDULE_LABELS = { DAILY: 'Hằng ngày', WEEKLY: 'Hằng tuần' };
const OPTION_LABELS: Record<string, Record<string, string>> = {
  RULE_SCHEDULE_G1_G2: SCHEDULE_LABELS,
  RULE_SCHEDULE_G3_G4: SCHEDULE_LABELS,
  AI_ENABLED: SWITCH_LABELS,
  AI_APPROVER_ASSIST_ENABLED: SWITCH_LABELS,
  AI_INVOICE_READING_ENABLED: SWITCH_LABELS,
  AI_FINANCE_RECONCILIATION_ENABLED: SWITCH_LABELS,
  AI_PROVIDER_MODE: { SIMULATED: 'Giả lập (không gọi model)', MODEL: 'Model AI' },
  CEILING_AI_TRUSTED: SWITCH_LABELS,
};

const EXPECTED_KEYS = (
  'APPROVAL_SLA_WORKING_DAYS GRANT_SLA_WORKING_DAYS BACKLOG_ALERT_THRESHOLD ' +
  'SPEND_SUBMISSION_WAIT_WORKING_DAYS RENEWAL_WINDOW_DAYS K2_INVOICE_VARIANCE_THRESHOLD_PERCENT ' +
  'PURCHASE_INVOICE_CONFIRM_WORKING_DAYS FX_CARD_FEE_BP SHARED_POOL_RESERVE_WARN_PERCENT ' +
  'SHARED_POOL_RESERVE_CAP_PERCENT PERSONNEL_NOTICE_REVIEW_WORKING_DAYS PROVISIONING_RETRY_COUNT ' +
  'SAAS_ISSUE_RESPONSE_WORKING_DAYS SAAS_ISSUE_REOPEN_WORKING_DAYS REVOCATION_DUE_WORKING_DAYS ' +
  'DOCUMENT_MAX_SIZE_MB SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL ' +
  'SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS SEAT_PURCHASE_LATE_INVOICE_DAYS ' +
  'DETECTION_THRESHOLD_DAYS GHOST_SEAT_NEW_ASSIGNMENT_GRACE_DAYS GHOST_SEAT_DECISION_WORKING_DAYS ' +
  'GHOST_SEAT_REVOCATION_GRACE_DAYS RULE_SCHEDULE_G1_G2 RULE_SCHEDULE_G3_G4 AI_ENABLED ' +
  'AI_APPROVER_ASSIST_ENABLED AI_INVOICE_READING_ENABLED AI_FINANCE_RECONCILIATION_ENABLED ' +
  'AI_PROVIDER_MODE CEILING_AI_TRUSTED'
).split(' ');

describe('operating parameter labels and groups (QĐ93-PARAM-LABEL)', () => {
  it('pins the parameter keys, ordered by group and, inside a group, as the spec table lists them', () => {
    expect(PARAMETER_DEFINITIONS.map((definition) => definition.key)).toEqual(EXPECTED_KEYS);
  });

  it('gives every parameter a Vietnamese label (not empty, at most 80, not its key, never repeated), a group and a unit label', () => {
    const labels = PARAMETER_DEFINITIONS.map((definition) => definition.label);

    for (const definition of PARAMETER_DEFINITIONS) {
      expect(definition.label.trim()).not.toBe('');
      expect(definition.label.length).toBeLessThanOrEqual(80);
      expect(definition.label).not.toBe(definition.key);
      expect(PARAMETER_GROUPS).toContain(definition.group);
      expect(definition.unitLabel.trim()).not.toBe('');
    }
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('names every group, in the display order, and keeps the parameters of a group together', () => {
    expect(PARAMETER_GROUPS).toEqual([
      'WORKFLOW',
      'BUDGET',
      'PERSONNEL',
      'PROVISIONING',
      'DOCUMENT',
      'SUBSCRIPTION',
      'USAGE',
      'AI',
    ]);
    expect(GROUP_LABELS).toEqual({
      WORKFLOW: 'Phê duyệt và quy trình',
      BUDGET: 'Ngân sách và chi phí',
      PERSONNEL: 'Nhân sự và bàn giao',
      PROVISIONING: 'Cấp phát và báo lỗi SaaS',
      DOCUMENT: 'Tài liệu',
      SUBSCRIPTION: 'Thuê bao và gia hạn',
      USAGE: 'Sử dụng và lãng phí',
      AI: 'Trợ lý AI',
    });
    const runs = PARAMETER_DEFINITIONS.map((definition) => definition.group).filter(
      (group, index, all) => index === 0 || group !== all[index - 1],
    );

    expect(runs).toEqual([...PARAMETER_GROUPS]);
  });

  it('gives the label, group and unit label the spec table fixes to each parameter', () => {
    const table = PARAMETER_DEFINITIONS.map((d) => `${d.key} | ${d.label} | ${d.group} | ${d.unit} | ${d.unitLabel}`);

    expect(table).toEqual([
      'APPROVAL_SLA_WORKING_DAYS | Hạn xử lý một bước phê duyệt | WORKFLOW | working days | ngày làm việc',
      'GRANT_SLA_WORKING_DAYS | Hạn cấp quyền sau khi phê duyệt | WORKFLOW | working days | ngày làm việc',
      'BACKLOG_ALERT_THRESHOLD | Ngưỡng tồn đọng bước phê duyệt | WORKFLOW | steps | bước',
      'SPEND_SUBMISSION_WAIT_WORKING_DAYS | Hạn chờ trình duyệt chi | WORKFLOW | working days | ngày làm việc',
      'RENEWAL_WINDOW_DAYS | Số ngày trước ngày kết thúc được gửi yêu cầu gia hạn | WORKFLOW | days | ngày',
      'K2_INVOICE_VARIANCE_THRESHOLD_PERCENT | Ngưỡng lệch hóa đơn kho | BUDGET | percent | %',
      'PURCHASE_INVOICE_CONFIRM_WORKING_DAYS | Hạn Finance ký hóa đơn mua hàng | BUDGET | working days | ngày làm việc',
      'FX_CARD_FEE_BP | Phí giao dịch ngoại tệ thẻ công ty | BUDGET | basis points | điểm cơ bản',
      'SHARED_POOL_RESERVE_WARN_PERCENT | Ngưỡng cảnh báo dự phòng kho | BUDGET | percent | %',
      'SHARED_POOL_RESERVE_CAP_PERCENT | Giới hạn dự phòng kho | BUDGET | percent | %',
      'PERSONNEL_NOTICE_REVIEW_WORKING_DAYS | Hạn xử lý thông báo biến động nhân sự | PERSONNEL | working days | ngày làm việc',
      'PROVISIONING_RETRY_COUNT | Số lần thử lại cấp/thu hồi | PROVISIONING | attempts | lần',
      'SAAS_ISSUE_RESPONSE_WORKING_DAYS | Hạn tiếp nhận báo lỗi SaaS | PROVISIONING | working days | ngày làm việc',
      'SAAS_ISSUE_REOPEN_WORKING_DAYS | Hạn mở lại báo lỗi SaaS | PROVISIONING | working days | ngày làm việc',
      'REVOCATION_DUE_WORKING_DAYS | Hạn thu hồi quyền (ngày làm việc) | PROVISIONING | working days | ngày làm việc',
      'DOCUMENT_MAX_SIZE_MB | Dung lượng tối đa của tệp tài liệu | DOCUMENT | MB | MB',
      'SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY | Nhắc điều chỉnh gói tháng trước ngày thanh toán | SUBSCRIPTION | days | ngày',
      'SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL | Nhắc điều chỉnh gói năm trước hạn báo hủy | SUBSCRIPTION | days | ngày',
      'SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL | Cảnh báo khẩn gói năm trước hạn báo hủy | SUBSCRIPTION | days | ngày',
      'SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS | Hạn nộp hóa đơn mua thêm seat | SUBSCRIPTION | working days | ngày làm việc',
      'SEAT_PURCHASE_LATE_INVOICE_DAYS | Hạn nộp hóa đơn mua thêm seat xuất sau | SUBSCRIPTION | days | ngày',
      'DETECTION_THRESHOLD_DAYS | Ngưỡng ngày không dùng của seat | USAGE | days | ngày',
      'GHOST_SEAT_NEW_ASSIGNMENT_GRACE_DAYS | Số ngày chưa xét seat mới cấp | USAGE | days | ngày',
      'GHOST_SEAT_DECISION_WORKING_DAYS | Hạn trưởng phòng quyết định seat ít dùng | USAGE | working days | ngày làm việc',
      'GHOST_SEAT_REVOCATION_GRACE_DAYS | Số ngày báo trước khi thu hồi seat ít dùng | USAGE | calendar days | ngày lịch',
      'RULE_SCHEDULE_G1_G2 | Lịch chạy quy tắc phát hiện lãng phí (dữ liệu nội bộ) | USAGE | schedule | lịch',
      'RULE_SCHEDULE_G3_G4 | Lịch chạy quy tắc phát hiện lãng phí (dữ liệu sử dụng) | USAGE | schedule | lịch',
      'AI_ENABLED | Công tắc tổng của các tính năng AI | AI | switch | công tắc',
      'AI_APPROVER_ASSIST_ENABLED | Hỗ trợ duyệt bằng AI | AI | switch | công tắc',
      'AI_INVOICE_READING_ENABLED | Đọc hóa đơn bằng AI | AI | switch | công tắc',
      'AI_FINANCE_RECONCILIATION_ENABLED | Hiển thị số đọc từ tệp cho Finance | AI | switch | công tắc',
      'AI_PROVIDER_MODE | Nguồn trả lời của AI | AI | mode | chế độ',
      'CEILING_AI_TRUSTED | Tin cậy kết quả AI đọc văn bản Trần ngân sách | AI | switch | công tắc',
    ]);
  });

  it('labels every option of an enum parameter, no more and no fewer, within the bound the registry records', () => {
    const enums = PARAMETER_DEFINITIONS.filter((definition) => definition.shape.kind === 'enum');

    expect(enums.map((definition) => definition.key)).toEqual(
      'RULE_SCHEDULE_G1_G2 RULE_SCHEDULE_G3_G4 AI_ENABLED AI_APPROVER_ASSIST_ENABLED AI_INVOICE_READING_ENABLED AI_FINANCE_RECONCILIATION_ENABLED AI_PROVIDER_MODE CEILING_AI_TRUSTED'.split(
        ' ',
      ),
    );
    expect(ENUM_OPTIONS_MAX).toBe(10);
    for (const definition of enums) {
      if (definition.shape.kind !== 'enum') continue;
      expect(Object.keys(definition.shape.optionLabels).sort()).toEqual([...definition.shape.options].sort());
      expect(definition.shape.options.length).toBeLessThanOrEqual(ENUM_OPTIONS_MAX);
      expect(definition.shape.optionLabels).toEqual(OPTION_LABELS[definition.key]);
    }
  });

  it('keeps the AI switches off until the Super Admin turns them on, and takes nothing but ON or OFF', () => {
    const keys =
      'AI_ENABLED AI_APPROVER_ASSIST_ENABLED AI_INVOICE_READING_ENABLED AI_FINANCE_RECONCILIATION_ENABLED'.split(' ');

    for (const key of keys) {
      const definition = definitionOf(key);

      expect(definition?.group).toBe('AI');
      expect(definition?.shape).toMatchObject({ kind: 'enum', options: ['ON', 'OFF'] });
      expect(definition?.default).toBe('OFF');
      expect(defaultValues()[key]).toBe('OFF');
      expect(definition?.description.length).toBeGreaterThan(10);
      expect(validateParameterValue(key, 'ON')).toEqual({ ok: true });
      expect(validateParameterValue(key, 'OFF')).toEqual({ ok: true });
      for (const value of ['on', 'TRUE', true, 1, null]) {
        expect(validateParameterValue(key, value)).toMatchObject({ ok: false });
      }
    }
    expect(definitionOf('AI_FINANCE_NARRATIVE_ENABLED')).toBeUndefined();
  });

  it('answers with the simulation until the Super Admin chooses the model, and takes nothing but SIMULATED or MODEL', () => {
    const definition = definitionOf('AI_PROVIDER_MODE');

    expect(definition).toMatchObject({
      label: 'Nguồn trả lời của AI',
      group: 'AI',
      shape: { kind: 'enum', options: ['SIMULATED', 'MODEL'] },
      default: 'SIMULATED',
      unit: 'mode',
      unitLabel: 'chế độ',
    });
    expect(definition?.description).toContain('Chỉ có hiệu lực khi công tắc AI đang bật.');
    expect(defaultValues().AI_PROVIDER_MODE).toBe('SIMULATED');
    for (const value of ['SIMULATED', 'MODEL']) {
      expect(validateParameterValue('AI_PROVIDER_MODE', value)).toEqual({ ok: true });
    }
    for (const value of ['simulated', 'model', 'ON', 'OFF', 'OPENAI', '', true, 1, null]) {
      expect(validateParameterValue('AI_PROVIDER_MODE', value)).toEqual({
        ok: false,
        reason: 'OUT_OF_RANGE',
      });
    }
  });

  it('describes the notice review as the Super Admin task (API-DOC-F07)', () => {
    expect(definitionOf('PERSONNEL_NOTICE_REVIEW_WORKING_DAYS')?.description).toBe(
      'Số ngày làm việc Super Admin có để xác minh và ghi nhận, hoặc từ chối, thông báo biến động nhân sự do trưởng phòng gửi.',
    );
    for (const definition of PARAMETER_DEFINITIONS) {
      expect(definition.description).not.toMatch(
        /IT Admin has to verify|standard set|fallback|substitute|conflict approver/i,
      );
    }
  });

  it('uses updated Vietnamese description for DOCUMENT_MAX_SIZE_MB (SPEC §22.1)', () => {
    expect(definitionOf('DOCUMENT_MAX_SIZE_MB')?.description).toBe(
      'Dung lượng tối đa của mỗi tệp khi tải lên hợp đồng, chứng từ mua hàng hoặc hồ sơ ngân sách, gồm tệp giải trình rà soát quý. Tệp vượt mức này bị từ chối.',
    );
  });

  it('VD-20: defines all 33 parameter keys with updated Vietnamese descriptions and keeps 6 AI keys unchanged', () => {
    expect(PARAMETER_DEFINITIONS).toHaveLength(33);
    expect(definitionOf('REQUEST_OPEN_NEW_LIMIT')).toBeUndefined();

    const expectedDescriptions: Record<string, string> = {
      APPROVAL_SLA_WORKING_DAYS: 'Số ngày làm việc một bước phê duyệt được chờ trước khi bị đánh dấu chậm.',
      GRANT_SLA_WORKING_DAYS:
        'Số ngày làm việc một Request đã duyệt được chờ cấp quyền xong trước khi IT Admin phụ trách được nhắc.',
      BACKLOG_ALERT_THRESHOLD: 'Số bước phê duyệt một người được giữ cùng lúc trước khi Super Admin được báo tồn đọng.',
      SPEND_SUBMISSION_WAIT_WORKING_DAYS:
        'Số ngày làm việc một Request có chi phí được chờ trình duyệt chi trước khi được nhắc.',
      RENEWAL_WINDOW_DAYS:
        'Số ngày trước ngày kết thúc đã duyệt của một quyền có thời hạn mà người giữ được gửi Request tiếp tục sử dụng. Quyền đã đến lúc được gửi thì giữ giá trị của lúc đó.',
      K2_INVOICE_VARIANCE_THRESHOLD_PERCENT:
        'Mức lệch tối đa (%) giữa số tiền hóa đơn mua thêm seat theo hạn mức kho chung của tháng và số tiền kho dự kiến; lệch hơn thì mở hồ sơ sai lệch.',
      PURCHASE_INVOICE_CONFIRM_WORKING_DAYS:
        'Số ngày làm việc sau ngày nộp (không tính ngày nộp) Finance có để ký hoặc trả lại hóa đơn mua hàng trước khi có nhắc quá hạn.',
      FX_CARD_FEE_BP:
        'Phí giao dịch ngoại tệ của thẻ công ty, tính bằng điểm cơ bản (0–500; 250 = 2,5%), cộng vào số VND quy đổi gợi ý của hóa đơn ngoại tệ.',
      SHARED_POOL_RESERVE_WARN_PERCENT:
        'Cảnh báo khi dự phòng kho dùng chung nhập vào vượt tỉ lệ này của trần ngân sách năm.',
      SHARED_POOL_RESERVE_CAP_PERCENT:
        'Từ chối dự phòng kho dùng chung nhập vào vượt tỉ lệ này của trần ngân sách năm.',
      PERSONNEL_NOTICE_REVIEW_WORKING_DAYS:
        'Số ngày làm việc Super Admin có để xác minh và ghi nhận, hoặc từ chối, thông báo biến động nhân sự do trưởng phòng gửi.',
      PROVISIONING_RETRY_COUNT: 'Số lần một lần cấp hoặc thu hồi thất bại được thử lại trước khi chuyển cho IT Admin.',
      SAAS_ISSUE_RESPONSE_WORKING_DAYS:
        'Số ngày làm việc IT Admin phụ trách có để tiếp nhận một báo lỗi SaaS mới trước khi được nhắc. Lời nhắc không chuyển người xử lý và không đóng phiếu.',
      SAAS_ISSUE_REOPEN_WORKING_DAYS:
        'Số ngày làm việc sau khi báo lỗi SaaS được giải quyết mà người báo còn được mở lại. Quá hạn thì phiếu đóng, chỉ gửi được báo lỗi mới.',
      REVOCATION_DUE_WORKING_DAYS:
        'Số ngày làm việc IT Admin có để thu hồi xong một quyền khi người dùng trả lại, trưởng phòng báo không cần, quyền hết thời hạn hoặc người giữ thôi giữ vai được cấp quyền theo vai, đếm từ ngày tạo tác vụ (ngày tạo là ngày 1 nếu là ngày làm việc, không thì ngày làm việc kế tiếp). Với thu hồi seat ít dùng do trưởng phòng quyết, đếm từ ngày được bắt đầu thu hồi (sau số ngày báo trước). Nghỉ việc và điều chuyển không dùng tham số này: hạn khi nghỉ việc là ngày làm việc cuối; khi điều chuyển là ngày hiệu lực điều chuyển, hoặc ngày tạo tác vụ nếu muộn hơn.',
      DOCUMENT_MAX_SIZE_MB:
        'Dung lượng tối đa của mỗi tệp khi tải lên hợp đồng, chứng từ mua hàng hoặc hồ sơ ngân sách, gồm tệp giải trình rà soát quý. Tệp vượt mức này bị từ chối.',
      SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY:
        'Số ngày trước ngày thanh toán kế tiếp của thuê bao trả theo tháng mà IT Admin được nhắc điều chỉnh số seat. Kỳ đang chạy giữ giá trị lúc bắt đầu kỳ.',
      SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL:
        'Số ngày trước hạn báo hủy của thuê bao trả theo năm mà IT Admin được nhắc điều chỉnh số seat. Kỳ đang chạy giữ giá trị lúc bắt đầu kỳ.',
      SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL:
        'Số ngày trước hạn báo hủy của thuê bao trả theo năm mà cảnh báo chuyển sang mức khẩn. Kỳ đang chạy giữ giá trị lúc bắt đầu kỳ.',
      SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS:
        'Số ngày làm việc để nộp hóa đơn mua thêm seat theo hạn thường. Tính từ ngày mua nếu đó là ngày làm việc, hoặc từ ngày làm việc kế tiếp.',
      SEAT_PURCHASE_LATE_INVOICE_DAYS:
        'Số ngày lịch tính từ ngày mua thêm seat để nộp hóa đơn xuất sau cho thuê bao không trả theo tháng. Với hóa đơn xuất sau của kỳ thuê bao năm, tính từ ngày thanh toán của kỳ.',
      DETECTION_THRESHOLD_DAYS:
        'Ba mốc số ngày không dùng, tăng dần, để đánh dấu một seat: theo dõi, xem xét, thu hồi. Dữ liệu sử dụng chỉ lưu 6 tháng nên ngưỡng trên 180 ngày không đạt được.',
      GHOST_SEAT_NEW_ASSIGNMENT_GRACE_DAYS:
        'Số ngày tính từ ngày seat bắt đầu dùng được mà quy tắc phát hiện seat ít dùng bỏ qua seat đó, để người dùng có thời gian bắt đầu.',
      GHOST_SEAT_DECISION_WORKING_DAYS:
        'Số ngày làm việc trưởng phòng có để giữ, thu hồi hoặc miễn trừ một seat hệ thống khuyến nghị, tính từ ngày khuyến nghị vào hàng chờ. Quá hạn chỉ có nhắc và cảnh báo cho IT Admin.',
      GHOST_SEAT_REVOCATION_GRACE_DAYS:
        'Số ngày lịch sau khi trưởng phòng quyết thu hồi mà người giữ được báo trước khi IT Admin được thu hồi seat.',
      RULE_SCHEDULE_G1_G2: 'Tần suất chạy các quy tắc phát hiện lãng phí chỉ dùng dữ liệu trong hệ thống (G1, G2).',
      RULE_SCHEDULE_G3_G4: 'Tần suất chạy các quy tắc phát hiện lãng phí dùng dữ liệu sử dụng (G3, G4).',
    };

    for (const [key, description] of Object.entries(expectedDescriptions)) {
      expect(definitionOf(key)?.description).toBe(description);
    }
    for (const definition of PARAMETER_DEFINITIONS) {
      expect(definition.label).not.toMatch(/ân hạn/i);
    }
    expect(definitionOf('CEILING_AI_TRUSTED')).toMatchObject({
      label: 'Tin cậy kết quả AI đọc văn bản Trần ngân sách',
      description:
        'Khi tắt (mặc định), kết quả đọc PDF văn bản giao Trần ngân sách bằng AI luôn hiển thị cảnh báo cần kiểm thủ công. Super Admin chỉ bật sau khi đánh giá báo cáo eval.',
    });
  });
});
