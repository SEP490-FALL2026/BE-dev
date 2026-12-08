# OVERNIGHT-DECISIONS — `feat/otp-redis` (SPEC 1.2 / PLAN 1.2)

## OD-1: Vị trí bộ test hợp đồng `confirmation-code-store.contract.ts`

- **Quyết định:** Đặt `confirmation-code-store.contract.ts` tại `src/infrastructure/confirmation-code/confirmation-code-store.contract.ts` thay vì `test/support/confirmation-code-store.contract.ts`.
- **Lý do:** Gate `test/gates/test-support-structure.gate-spec.ts` cấm mọi file trong `test/support/**` gọi `describe`/`it`/`expect`/`beforeEach`/`afterEach` (chỉ cho phép fixture/harness thuần). Luật cứng #5 cấm nới gate. Đặt cạnh store ở `src/infrastructure/confirmation-code/` giữ nguyên hàm `describeConfirmationCodeStoreContract(name, factory)`, pass mọi gate và ESLint.
- **Cách đảo lại:** Nếu Owner muốn giữ ở `test/support/`, cần chuyển contract helper sang dạng trả dữ liệu/case cho spec tự gọi `it`/`expect`, hoặc thêm ngoại lệ riêng trong `test-support-structure.gate-spec.ts`.

## OD-2: Docker Desktop daemon local tắt khi chạy Task 2 & Task 5 (D-7)

- **Quyết định:** Tiếp tục hoàn thành code, kiểm chứng 9/9 đột biến TS + 8/8 đột biến tương đương trên bộ test hợp đồng (`MemoryConfirmationCodeStore`), đẩy nhánh `feat/otp-redis` và kiểm chứng `redis-confirmation-code-store.integration-spec.ts` + toàn bộ integration trên Redis thật của CI GitHub.
- **Lý do:** `docker run` trả lỗi `open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified` (Docker Desktop không bật). Không thể tự bật GUI Docker khi chạy không giám sát; bộ test hợp đồng chạy y hệt trên `RedisConfirmationCodeStore` trong CI job `integration`.
- **Cách đảo lại:** Khi bật Docker Desktop trên máy, chạy `docker run -d --name otp-redis-test -p 56379:6379 redis:8-alpine` và chạy lại `redis-confirmation-code-store.integration-spec.ts` + 8 đột biến Lua trực tiếp.
