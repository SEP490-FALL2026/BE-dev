# Vòng fixture bổ sung 02/12

Skill đã đọc: systematic-debugging, test-driven-development, executing-plans,
be-quick-check, verification-before-completion; Ponytail full. Hai subagent chỉ đọc;
primary sửa và chạy kiểm tuần tự. Nền RED: CI46547539875; không chạy integration local.

- Factory source room trong transfer-impact, departure-impact, year-start-commitments,
  transfer-grace-sweep-ledger, group-request-notifications/withdrawal, request-timings,
  beneficiary-transferred-closure gán IT1 qua helper SQL fixture đã có. Không gán target
  hoặc stranger room; không đổi default harness/noIT, actor hay assertion.
- subscription-expiry: P-DES primary IT1 thực sự grant. IT2 vẫn actor/subscription owner
  riêng để kiểm scope đọc. Setup chuyển owner qua SA POST responsible-it-admin đã có,
  không còn PATCH trường cũ bị cấm. Giữ status200 và assertions expiry/paging/scope.
- department-tools: legacy service account GitHub K1 có departmentId design tường minh;
  K1 mới không có subscription để helper suy ra. Giữ helper chung và tất cả wire assertions.
- provisioning-grant: ba ca giả ngày Nov tạo member sau khi set business clock, placement
  đúng ngày diễn ra quyền; không backdate row hoặc bỏ guard, không đổi expectation.
- saas-issue-notifications hai ca và saas-issue-submit một ca tạo substitute qua SA API,
  thay INSERT thiếu appointed_at. Service ghi metadata/organization/replacedEmployeeId;
  temporary cover hợp lệ theo US-01-17 AC-5/QĐ-118e. Giữ recipient/fallback assertions.
- contract-usage-sources: dedup/paging dùng hai application K2 khác nhau, giữ nhiều plan
  của application đầu và toàn bộ IDs/counts assertions. K4 hợp đồng đi theo lô khóa,
  không dựng contract_subscriptions K4 trái luật hiện hành.

Không xóa thêm test sau16caT7; không sửa business source, config, seed hoặc assertion.
Typecheck exit0; lint và kiểm còn lại ghi PROGRESS sau khi có kết quả.

## Failed-task decision (D-26)

File thứ15: P-DES primary IT1, a1 là member thật của P-DES. Mười ca thông thường
giữ toàn bộ assertions. Năm ca cần actor a1 có appointment SA riêng và end trong
finally; không bổ nhiệm toàn suite. Ba race giữ hai actor, lock/barrier, thứ tự và
kết quả cũ. Hai self case theo QĐ-118h giữ trạng thái/audit còn hiệu lực, thay403
cũ bằng200 và thêm thông báo SA. Không mock response hoặc đổi guard; lint/typecheck0.
