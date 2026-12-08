# Review độc lập SPEC/PLAN/PROMPT 1.0 (08/12/2026) và cách xử lý trong 1.1

Reviewer: agent Sonnet ngữ cảnh mới, đọc code `origin/dev` `eb0f61cb4`. Điều phối tự kiểm lại các mục Critical trước khi sửa.

| Mã | Mức | Phát hiện | Xử lý trong 1.1 |
| --- | --- | --- | --- |
| C1 | Critical | Store đặt trong `src/modules/` vi phạm `no-redis-in-modules` (`.dependency-cruiser.cjs:33-43`) và hậu tố gate `module-layout`; file hợp đồng có `describe` bị build | Store ở `src/infrastructure/confirmation-code/`; bộ hợp đồng ở `test/support/` (SPEC 4.1) |
| C2 | Critical | Trừ quota tài khoản trước cooldown, ngược code cũ (`confirmation-challenge.service.ts:137-162`, review R-3) | `checkLimits` chỉ đọc trước `consume`; Lua kiểm lại; VD-3b, MUT-11 |
| C3 | Critical | Thứ tự task làm FK hỏng giữa chừng; seed gọi repo đã xóa; SPEC/PLAN lệch số migration | Migration 1 chỉ tạo bảng; migration 2 (chép, FK, xóa) cùng task hóa đơn; seed reader đổi trong task tương ứng |
| C4 | Critical | Thiếu quyền DB role (`database-role-judgement.ts:54-56`) | `confirmation_uses: ['INSERT','SELECT']`, bỏ 2 dòng cũ; `ops:db-roles` khi deploy |
| I1 | Important | Đồng hồ giả không hợp TTL Redis thật | Lua so `now`; cooldown từ ZSET; TTL tương đối có đệm; member = `challengeId`; ranh giới `>` (VD-2b, MUT-4, MUT-8) |
| I2 | Important | `keyPrefix` không áp cho khóa dựng trong Lua; timeout 150 ms | Tiền tố qua `ARGV`; timeout 1 000 ms; ghi mục "chấp nhận" |
| I3 | Important | Seed là hai tiến trình, store `memory` không dùng được | Seed/demo bắt buộc `redis` (C-9) |
| I4 | Important | Không luồng nào end-to-end trên Redis | Mỗi luồng ≥ 1 integration với store `redis` |
| I5 | Important | `usesRedis`/`withoutRedis`/`env-schema` chưa tính; production đổi | Ghi 5.2; Task 1 sửa config + `.env.example` |
| I6 | Important | Audit hóa đơn đổi `resourceType`/`resourceId` | Owner D-6: giữ gắn vào hóa đơn (`auditResource`) |
| I7 | Important | Thay cả mã `LOCKED`/`VERIFYING` | C-10: chỉ thay `PENDING`; VD-4b, MUT-10 |
| I8 | Important | `settleToken` mất khi closure ném; file *Chuyển* sai | Token ngoài closure + `finally`; thêm `budget-adjustment-create.service.ts`; trùng PK tự `settle(true)` |
| I9 | Important | Đọc `confirmation_uses` chéo module; FK chéo module | `wasUsed` qua facade; giữ FK + quan hệ, không `select` qua quan hệ (C-11) |
| I10 | Important | Tên migration theo ngày hôm nay sai thứ tự | `20261231000100_…`, `20261231000200_…` (C-12); SQL viết tay |
| I11 | Important | PROMPT mâu thuẫn (agent con, nhánh `mut/`), đột biến Lua không làm được | Owner D-7: Redis local; điều phối chạy `prisma-migration-reviewer`; bỏ nhánh tạm |
| I12 | Important | Thiếu nhiều file trong PLAN | Bổ sung danh sách ở PLAN Task 3–4 |
| I13 | Important | Đã có 503 chung; mã thiếu tiền tố | Owner D-5: 503 chung; 2 mã 409 ghi đủ tiền tố |
| I14 | Important | Cần cập nhật ADR-0020 | SPEC 10, PLAN Task 5 |
| Minor | — | VD-9/11/12/21 diễn đạt; thiếu VD (cooldown/quota, email, statement trước, mask SQL, LOCKED không thay); ghi chú email ở Redis, rollback sau Lua, gate kích thước, sao lưu trước migrate, `maxmemory` | Sửa VD-9/11/12, thêm VD-2b, 3b, 4b, 16b, 19b, 19c, 20b; mục 4.6; SPEC 8, 10 |

## Vòng 2 — điều phối tự review SPEC 1.1 (08/12/2026), xử lý trong 1.2

Mô phỏng VD trên code người gọi thật (`budget-review-signature.service.ts:65-117`, `version-issuance.service.ts:100-130`,
`budget-adjustment-create.service.ts:46-58`, `purchase-invoice-confirmation.service.ts:63-96`) và kiểm hạ tầng, gate, CI.

| Mã | Phát hiện | Xử lý trong 1.2 |
| --- | --- | --- |
| R2-1 | Hai yêu cầu ký cùng mã: yêu cầu sau chờ khóa dòng, tới Lua khi yêu cầu đầu đã commit nhưng chưa `settle` ⟹ nhận nhầm 409 `IN_PROGRESS` thay vì `CODE_EXPIRED` như cũ | 4.4 bước 2: kiểm `confirmation_uses` trong `tx` trước Lua; sửa VD-11, VD-12; thêm MUT-16 |
| R2-2 | Client Redis mới chưa có vòng đời (kết nối, đóng khi tắt app) | C-13 theo mẫu `FallbackThrottlerStorage` (`connectQuietly`, `quit`); không vào readiness |
| R2-3 | FK mới phải trùng tên/hành vi Prisma tự sinh để CI không báo lệch; Prisma cần trường ngược trên `ConfirmationUse` | 4.5 bước 5 ghi rõ tên `…_signing_challenge_id_fkey`, `ON UPDATE CASCADE`, trường ngược |
| R2-4 | Hai lần xin mã sát nhau trừ 2 lượt quota | Ghi vào 4.6 (chấp nhận) |
| R2-6 | Seed trong test chạy API và `SeedGraphModule` là hai app context cùng tiến trình (`test/support/flows/flow-template.ts:86-142`, `seed*.integration-spec.ts`); store `memory` theo instance thì seed không đọc được mã ⟹ seed và nightly `flows` đỏ | C-14: Memory store dùng chung tiến trình; VD-22b; MUT-17 |
| R2-5 | `reset-installation` không chạm `confirmation_uses` (không FK tới `organizations`) | Ghi vào 4.6; như bảng cũ |

Đã kiểm, đúng: gate `architecture-boundaries` cho phép **định nghĩa** quan hệ Prisma chéo module, chỉ cấm truy cập qua quan hệ
(dòng 690); `reset-installation` tắt trigger theo `pg_trigger` nên bảng mới có trigger vẫn reset được; nightly `flows` không có Redis
nhưng chạy `NODE_ENV=test` ⟹ store `memory` trong cùng tiến trình; `version-issuance` khóa phiên bản trước `verify` nên lần ký thứ hai
nhận `BudgetVersionNotAwaitingIssueError` như cũ; thiếu `statementVersion` ở body hóa đơn vẫn ra `STATEMENT_OUTDATED` như cũ.
