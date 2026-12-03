import type { AuditActionEntry } from './audit-action-catalog.types';

export const CORE_AUDIT_ACTIONS: readonly AuditActionEntry[] = [
  // ai-assist
  {
    action: 'AI_FEEDBACK.RECORDED',
    label: 'Ghi nhận phản hồi của người duyệt về kết quả phân tích AI',
    module: 'ai-assist',
    resourceTypes: ['DecisionAnalysisFeedback'],
  },
  {
    action: 'AI_INVOCATION.COMPLETED',
    label: 'Hoàn tất lượt gọi AI phân tích yêu cầu hoặc đọc hóa đơn',
    module: 'ai-assist',
    resourceTypes: ['AiInvocation'],
  },
  {
    action: 'AI_INVOCATION.CONTENT_READ',
    label: 'Super Admin đọc nội dung lượt gọi AI',
    module: 'ai-assist',
    resourceTypes: ['AiInvocation'],
  },
  {
    action: 'AI_INVOCATION.FAILED',
    label: 'Lượt gọi AI phân tích yêu cầu hoặc đọc hóa đơn thất bại',
    module: 'ai-assist',
    resourceTypes: ['AiInvocation'],
  },
  {
    action: 'AI_INVOCATION.PURGED',
    label: 'Xóa sạch nội dung lượt gọi AI hết hạn lưu trữ',
    module: 'ai-assist',
    resourceTypes: ['AiInvocationContent'],
  },
  {
    action: 'AI_INVOCATION.REQUESTED',
    label: 'Gửi yêu cầu cho AI phân tích yêu cầu hoặc đọc hóa đơn',
    module: 'ai-assist',
    resourceTypes: ['AiInvocation'],
  },
  // data-import
  {
    action: 'EMPLOYEE_IMPORT.CANCELLED',
    label: 'Hủy phiên nhập danh sách nhân sự',
    module: 'data-import',
    resourceTypes: ['EmployeeImport'],
  },
  {
    action: 'EMPLOYEE_IMPORT.CONFIRMED',
    label: 'Xác nhận áp dụng phiên nhập danh sách nhân sự',
    module: 'data-import',
    resourceTypes: ['EmployeeImport'],
  },
  {
    action: 'EMPLOYEE_IMPORT.UPLOADED',
    label: 'Tải lên tệp nhập danh sách nhân sự',
    module: 'data-import',
    resourceTypes: ['EmployeeImport'],
  },
  {
    action: 'SEAT_BASELINE_IMPORT.CANCELLED',
    label: 'Hủy phiên nhập dữ liệu nền bản quyền hiện có',
    module: 'data-import',
    resourceTypes: ['SeatBaselineImport'],
  },
  {
    action: 'SEAT_BASELINE_IMPORT.CONFIRMED',
    label: 'Xác nhận áp dụng dữ liệu nền bản quyền hiện có',
    module: 'data-import',
    resourceTypes: ['SeatBaselineImport'],
  },
  {
    action: 'SEAT_BASELINE_IMPORT.UPLOADED',
    label: 'Tải lên tệp dữ liệu nền bản quyền hiện có',
    module: 'data-import',
    resourceTypes: ['SeatBaselineImport'],
  },
  // finance
  {
    action: 'EXCHANGE_RATE.FETCHED',
    label: 'Đồng bộ tỷ giá bán ngoại tệ từ Vietcombank',
    module: 'finance',
    resourceTypes: ['EXCHANGE_RATE'],
  },
  {
    action: 'EXCHANGE_RATE.FETCH_FAILED',
    label: 'Lỗi kết nối khi đồng bộ tỷ giá Vietcombank',
    module: 'finance',
    resourceTypes: ['EXCHANGE_RATE'],
  },
  {
    action: 'EXCHANGE_RATE.FETCH_REJECTED',
    label: 'Từ chối tỷ giá ngoài khoảng hợp lý khi đồng bộ',
    module: 'finance',
    resourceTypes: ['EXCHANGE_RATE'],
  },
  {
    action: 'EXCHANGE_RATE.FETCH_REJECTED_REPEATEDLY',
    label: 'Cảnh báo tỷ giá bị từ chối nhiều lượt liên tiếp',
    module: 'finance',
    resourceTypes: ['EXCHANGE_RATE'],
  },
  {
    action: 'EXCHANGE_RATE.NOT_PUBLISHED',
    label: 'Ghi nhận ngày không có niêm yết tỷ giá Vietcombank',
    module: 'finance',
    resourceTypes: ['EXCHANGE_RATE'],
  },
  {
    action: 'VENDOR_TAX_PROFILE.DECLARED',
    label: 'Khai báo hồ sơ thuế nhà cung cấp',
    module: 'finance',
    resourceTypes: ['VendorTaxProfile'],
  },
  // installation
  {
    action: 'DEMO_DATASET.ACCOUNT_CREATED',
    label: 'Tạo tài khoản mẫu trong bộ dữ liệu demo',
    module: 'installation',
    resourceTypes: ['AppUser'],
  },
  {
    action: 'DEMO_DATASET.BUDGET_CYCLE_LOCKED',
    label: 'Khóa chu kỳ ngân sách mẫu trong bộ dữ liệu demo',
    module: 'installation',
    resourceTypes: ['BudgetCycle'],
  },
  {
    action: 'DEMO_DATASET.PLACEMENT_BACKDATED',
    label: 'Lùi ngày bắt đầu xếp phòng của một nhân viên mẫu trong bộ dữ liệu demo',
    module: 'installation',
    resourceTypes: ['Employee'],
  },
  {
    action: 'INSTALLATION.COST_CENTER_CREATED',
    label: 'Tạo Cost Center khởi tạo khi cài đặt hệ thống (cài đặt cũ)',
    module: 'installation',
    resourceTypes: ['CostCenter'],
    exemptFromWriterCheck: true,
  },
  {
    action: 'INSTALLATION.DEPARTMENT_CREATED',
    label: 'Tạo phòng ban khởi tạo khi cài đặt hệ thống',
    module: 'installation',
    resourceTypes: ['Department'],
  },
  {
    action: 'INSTALLATION.EMPLOYEE_CREATED',
    label: 'Tạo nhân sự khởi tạo khi cài đặt hệ thống',
    module: 'installation',
    resourceTypes: ['Employee'],
  },
  {
    action: 'INSTALLATION.ORGANIZATION_CREATED',
    label: 'Khởi tạo tổ chức khi cài đặt hệ thống',
    module: 'installation',
    resourceTypes: ['Organization'],
  },
  {
    action: 'INSTALLATION.SUPER_ADMIN_CREATED',
    label: 'Tạo tài khoản Super Admin đầu tiên khi cài đặt hệ thống',
    module: 'installation',
    resourceTypes: ['AppUser'],
  },
  // operating-parameters
  {
    action: 'NON_WORKING_DATE.ADDED',
    label: 'Thêm ngày nghỉ lễ / không làm việc',
    module: 'operating-parameters',
    resourceTypes: ['NonWorkingDate'],
  },
  {
    action: 'NON_WORKING_DATE.REMOVED',
    label: 'Xóa ngày không làm việc',
    module: 'operating-parameters',
    resourceTypes: ['NonWorkingDate'],
  },
  {
    action: 'NON_WORKING_DATE.RENAMED',
    label: 'Đổi lý do / tên ngày không làm việc',
    module: 'operating-parameters',
    resourceTypes: ['NonWorkingDate'],
  },
  {
    action: 'PARAMETER.CHANGED',
    label: 'Thay đổi tham số vận hành hệ thống',
    module: 'operating-parameters',
    resourceTypes: ['OperatingParameter'],
  },
  // policies
  {
    action: 'POLICY_ACKNOWLEDGEMENT.RECORDED',
    label: 'Ghi nhận xác nhận đã đọc phiên bản chính sách',
    module: 'policies',
    resourceTypes: ['PolicyVersion'],
  },
  {
    action: 'POLICY_DRAFT.DISCARDED',
    label: 'Hủy bỏ bản nháp chính sách',
    module: 'policies',
    resourceTypes: ['PolicyVersion'],
  },
  {
    action: 'POLICY_DRAFT.SAVED',
    label: 'Lưu bản nháp chính sách',
    module: 'policies',
    resourceTypes: ['PolicyVersion'],
  },
  {
    action: 'POLICY_VERSION.PUBLISHED',
    label: 'Xuất bản phiên bản chính sách mới',
    module: 'policies',
    resourceTypes: ['PolicyVersion'],
  },
  // usage
  {
    action: 'COLLECTOR_ALLOWLIST.PUBLISHED',
    label: 'Xuất bản danh sách ứng dụng cho phép thu thập từ agent',
    module: 'usage',
    resourceTypes: ['CollectorAllowlistVersion'],
  },
  {
    action: 'OUT_OF_PROCESS_CASE.CLOSED',
    label: 'Đóng hồ sơ phát hiện sử dụng ngoài quy trình',
    module: 'usage',
    resourceTypes: ['OutOfProcessCase'],
  },
  {
    action: 'OUT_OF_PROCESS_CASE.SPEND_RECORDED',
    label: 'Ghi nhận chi phí của hồ sơ sử dụng ngoài quy trình',
    module: 'usage',
    resourceTypes: ['OutOfProcessCase'],
  },
  {
    action: 'USAGE_IDENTITY.DISMISSED',
    label: 'Bỏ qua định danh sử dụng chưa khớp nhân sự',
    module: 'usage',
    resourceTypes: ['UsageUnmatchedIdentity'],
  },
  {
    action: 'USAGE_IDENTITY.MAPPING_ENDED',
    label: 'Kết thúc ánh xạ định danh sử dụng về nhân sự',
    module: 'usage',
    resourceTypes: ['UsageIdentityMapping'],
  },
  {
    action: 'USAGE_IDENTITY.RESOLVED',
    label: 'Ánh xạ định danh sử dụng chưa khớp sang nhân sự',
    module: 'usage',
    resourceTypes: ['UsageUnmatchedIdentity'],
  },
  {
    action: 'USAGE_IMPORT.CANCELLED',
    label: 'Hủy phiên nhập dữ liệu sử dụng từ nhà cung cấp',
    module: 'usage',
    resourceTypes: ['UsageImport'],
  },
  {
    action: 'USAGE_IMPORT.CONFIRMED',
    label: 'Xác nhận áp dụng dữ liệu sử dụng từ nhà cung cấp',
    module: 'usage',
    resourceTypes: ['UsageImport'],
  },
  {
    action: 'USAGE_IMPORT.UPLOADED',
    label: 'Tải lên tệp dữ liệu sử dụng từ nhà cung cấp',
    module: 'usage',
    resourceTypes: ['UsageImport'],
  },
  {
    action: 'USAGE_SOURCE.CREATED',
    label: 'Tạo nguồn thu thập dữ liệu sử dụng',
    module: 'usage',
    resourceTypes: ['UsageSource'],
  },
  {
    action: 'USAGE_SOURCE.UPDATED',
    label: 'Cập nhật cấu hình nguồn thu thập dữ liệu sử dụng',
    module: 'usage',
    resourceTypes: ['UsageSource'],
  },
  {
    action: 'VENDOR_ACCOUNT_DISCREPANCY.DECIDED',
    label: 'Quyết định xử lý sai lệch tài khoản phía nhà cung cấp',
    module: 'usage',
    resourceTypes: ['VendorAccountDiscrepancy'],
  },
  {
    action: 'VENDOR_ACCOUNT_EVIDENCE.EXPIRED',
    label: 'Đánh dấu hết hạn bằng chứng xử lý sai lệch tài khoản',
    module: 'usage',
    resourceTypes: ['Organization'],
  },
];
