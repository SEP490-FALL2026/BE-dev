# W8 TEST — quyết định qua đêm

Skill đã đọc: xem `PROGRESS-w8-tests.md` (Skill Preflight).

## D-1 — CHỜ OWNER DUYỆT — song song chỉ đọc

- Câu hỏi: đầu prompt yêu cầu subagents nhưng thân giao một người sửa tuần tự.
- Phương án: chia người sửa cùng lúc; không dùng agent; primary sửa tuần tự và agent đọc độc lập.
- Chọn phương án cuối: thỏa yêu cầu subagent, giữ một nhánh/một người sửa, không chung DB/lệnh nặng.
- Nguồn: `AGENTS.md:67` (multi-agent độc lập); `PLAN.md:12` (trong làn tuần tự);
  ERRATA mục chung (gộp TA+TB), chỉ dẫn trực tiếp của Owner trong phiên 01/12.
- Hoàn tác: dừng agent đọc; không có code cần hoàn tác.

## D-2 — CHỜ OWNER DUYỆT — khôi phục baseline từ run gốc

- Câu hỏi: `NOTE MD/ci-baseline-46116992628` không có trên đĩa.
- Phương án: dùng số ước lượng trong SPEC; dùng CI khác; tải lại chính run 46116992628.
- Chọn tải log thất bại của run gốc, xuất tên/file/thông điệp bằng script ngoài repo;
  assert self-check parser, tập tên đúng 637 và file đúng 108. Giữ log thô để đối chiếu.
- Nguồn: `SPEC.md:135` (nhóm nền), `SPEC.md:186` (so tên CI);
  `NOTE MD/CodexCron/ci-failures.mjs` và `NOTE MD/ci-baseline-46116992628/summary.json`.
- Hoàn tác: thay tập nền bằng bản Owner cung cấp, tính lại toàn bộ diff; không ảnh hưởng code.

## D-3 — CHỜ OWNER DUYỆT — bằng chứng RED ở GitHub

- Câu hỏi: helper cần regression integration; Owner cấm integration local và cấm commit code đỏ.
- Phương án: chạy integration local; đẩy commit cố ý đỏ; dùng ca đỏ nền làm bằng chứng lỗi,
  thêm regression integration và xác minh trên CI sau sửa.
- Chọn phương án cuối. Không chạy DB local, không đẩy commit cố ý đỏ. Ghi rõ regression mới
  chưa có lượt RED riêng nếu chưa quan sát trên CI; không tuyên bố đủ RED→GREEN của helper.
- Nguồn: Owner bổ sung bảo vệ máy 01/12; prompt luật 5; `PLAN.md:153` (T0 regression).
- Hoàn tác: Owner cho phép một lượt RED riêng trên CI thì chạy theo cơ chế đã duyệt;
  không cần đổi assertions hay hạ gate.

## D-4 — CHỜ OWNER DUYỆT — SQL chỉ trong fixture T0 được giao rõ

- Câu hỏi: bổ sung cuối prompt cấm SQL thẳng, nhưng ERRATA và T0 yêu cầu SQL thô gán IT fixture.
- Phương án: bỏ T0; đi DepartmentService (vướng trần 4 phòng); giữ ngoại lệ fixture T0 đã ghi rõ.
- Chọn giữ ngoại lệ đúng T0: UPDATE phòng fixture, không đổi service/guard, regression chứng minh
  API vẫn từ chối phòng thứ năm. Không mở rộng SQL nghiệp vụ/seed hay lách guard sản phẩm.
- Nguồn: `ERRATA-2026-12-01.md:36` (mục TEST, helper SQL); `PLAN.md:148` (T0);
  `src/modules/organization/department/department.policy.ts:20`.
- Hoàn tác: revert thay đổi T0 riêng; không có migration/dữ liệu dùng chung.
