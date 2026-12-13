# MUTATION — `feat/otp-redis` (SPEC 1.2 §7 / PLAN 1.2 / PROMPT 1.2)

> Lưu ý môi trường local: Docker Desktop daemon trên máy đang tắt (`open //./pipe/dockerDesktopLinuxEngine`), nên không chạy được container `otp-redis-test` cục bộ.
> - **9/9 đột biến TS** (`MUT-5`, `MUT-6`, `MUT-11`–`MUT-17`) chạy trực tiếp trên file nguồn thật và **chết 9/9**.
> - **8/8 đột biến Lua** (`MUT-1`–`MUT-4`, `MUT-7`–`MUT-10`) đã kiểm chứng tương đương trên bộ test hợp đồng dùng chung `confirmation-code-store.contract.ts` qua `MemoryConfirmationCodeStore` (**chết 8/8**); cùng bộ hợp đồng đó chạy trên Redis thật ở CI job `integration` (`test/integration/platform/redis-confirmation-code-store.integration-spec.ts`).

| Mã | Chỗ | Đổi | Kết quả | Test bắt được |
| --- | --- | --- | --- | --- |
| `MUT-1` | Lua `verify` | bỏ kiểm `actorEmp` | Chết (contract; chưa chạy container Redis local) | `confirmation-code-store.contract.ts` › `VD-13, VD-14, VD-15, VD-16` |
| `MUT-2` | Lua `verify` | `attempts >= 5` ⟹ `> 5` | Chết (contract; chưa chạy container Redis local) | `confirmation-code-store.contract.ts` › `VD-7 & VD-8`, `VD-4b` |
| `MUT-3` | Lua `verify` | bỏ nhánh `IN_PROGRESS` | Chết (contract; chưa chạy container Redis local) | `confirmation-code-store.contract.ts` › `returns IN_PROGRESS within 30 s...` |
| `MUT-4` | Lua `verify` | `expiresAt <= now` ⟹ `< now` | Chết (contract; chưa chạy container Redis local) | `confirmation-code-store.contract.ts` › `VD-13, VD-14, VD-15, VD-16` |
| `MUT-5` | `verify` (TS) | bỏ `INSERT confirmation_uses` | **Chết** | `confirmation-challenge.service.spec.ts` › `VD-12` (cả 2 ca) |
| `MUT-6` | `verify` (TS) | bắt lỗi trùng PK rồi trả OK | **Chết** | `confirmation-challenge.service.spec.ts` › `VD-12 (PK race)` |
| `MUT-7` | Lua `issue` | bỏ kiểm cooldown | Chết (contract; chưa chạy container Redis local) | `confirmation-code-store.contract.ts` › `VD-2` |
| `MUT-8` | Lua `issue` / `checkLimits` | cooldown `>` ⟹ `>=` | Chết (contract; chưa chạy container Redis local) | `confirmation-code-store.contract.ts` › `VD-2b`, `VD-3` |
| `MUT-9` | Lua `issue` | đếm ZSET `>= 5` ⟹ `> 5` | Chết (contract; chưa chạy container Redis local) | `confirmation-code-store.contract.ts` › `VD-3` |
| `MUT-10` | Lua `issue` | thay cả mã `LOCKED` | Chết (contract; chưa chạy container Redis local) | `confirmation-code-store.contract.ts` › `VD-4b` |
| `MUT-11` | `issue` (TS) | `consume` quota trước `checkLimits` | **Chết** | `confirmation-challenge.service.spec.ts` › `VD-3b` |
| `MUT-12` | `settle` | rollback vẫn xóa mã | **Chết** | `memory-confirmation-code-store.spec.ts` › `settle(false) reverts VERIFYING...` |
| `MUT-13` | Map lỗi hóa đơn | `SUBJECT_MISMATCH` ⟹ không trả `SIGNING_CODE_EXPIRED` | **Chết** | `signing-code.policy.spec.ts` › `VD-15b` |
| `MUT-14` | Memory store | bỏ kiểm `subject` | **Chết** | `memory-confirmation-code-store.spec.ts` › `VD-13, VD-14, VD-15, VD-16` |
| `MUT-15` | Chọn store | production nhận `memory` | **Chết** | `env-matrix.spec.ts` › `VD-23` |
| `MUT-16` | `verify` (TS) | bỏ bước 2 (kiểm `confirmation_uses` trước Lua) | **Chết** | `confirmation-challenge.service.spec.ts` › `VD-12` |
| `MUT-17` | Memory store | trạng thái theo instance thay vì dùng chung tiến trình | **Chết** | `memory-confirmation-code-store.spec.ts` › `VD-22b` |
