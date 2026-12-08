# Review điều phối — code `feat/otp-redis` (08/12/2026)

Nhánh `feat/otp-redis` @ `2dd418dce` (code cuối `1042a6e52`), so với SPEC 1.2. Điều phối tự đọc code, không dùng agent.

## Kết luận

**Đạt.** Không có bug logic, lỗi đồng thời hay lỗi migration. Chặn merge: job `quality` đỏ do `pnpm audit` (advisory mới của
`unzipper` 0.10.14 qua `exceljs` 4.4.0 — không do gói này) ⟹ PR riêng `fix/unzipper-audit` (`PROMPT-NEON-FIX-1.md` Phần A).

## Đã kiểm

- Lua (`confirmation-code-store.lua.ts`): thứ tự kiểm verify = `confirmationRefusalOf` cũ + `IN_PROGRESS`; cooldown chặn khi
  `newest + 60 000 > now`; 5/giờ theo ZSET member `challengeId`; chỉ thay mã `PENDING`; `settle` commit xóa `ch` + `cur`, rollback chỉ
  khi token khớp. Khóa tự ghép tiền tố, client không `keyPrefix`, timeout 1 000 ms, `EVALSHA` + nạp lại khi `NOSCRIPT`.
- **Đột biến Lua chạy lại trên Redis thật** (container local, bộ hợp đồng 14 test xanh trước đột biến): MUT-1, 2, 3, 4, 7, 8, 9, 10, 12
  và 2 đột biến thêm (bỏ kiểm `subject`, bỏ kiểm `LOCKED`) ⟹ **11/11 chết**. (MUTATION.md của Neon ghi "chết" cho Lua dựa trên Memory
  store — không phải bằng chứng cho Lua; nay đã kiểm thật.)
- Service chung: `checkLimits` → quota → email → thư trong `tx` → Lua `issue` → audit; `verify`: statement → `confirmation_uses`
  trước Lua (tự `settle(true)`) → Lua → `WRONG` ghi audit trong `tx` và trả ra → `OK` ghi `confirmation_uses` (trùng PK ⟹ `settle(true)`
  + `CODE_EXPIRED`) + audit `CODE_USED`.
- 4 người gọi: `settleToken` ngoài closure, `settle` trong `finally`, `committed` chỉ true khi transaction trả kết quả thành công.
- Hóa đơn: giữ `NOT_FOUND`/`NOT_SUBMITTED`/`SAME_PERSON`/`SIGNING_CODE_REQUIRED`/`STATEMENT_NOT_ACCEPTED`; map lỗi đủ (gồm
  `SUBJECT_MISMATCH`, `NO_LOGIN_EMAIL` ⟹ `SIGNER_EMAIL_MISSING`); `verifiedEmail` đầy đủ; audit gắn `PURCHASE_INVOICE`.
- Migration 2: mask SQL khớp `maskEmail` (4 ca biên có test), `RAISE EXCEPTION` trước khi trỏ FK, FK cùng tên Prisma, xóa trigger/
  function/bảng đúng thứ tự. Quyền `confirmation_uses: INSERT, SELECT`; `deploy-release.sh` tự chạy `ops:db-roles reconcile`.
- Test cũ bị xóa đều có bản tương đương (`VD-n`), không nới kỳ vọng; mỗi luồng có integration với store `redis`.
- CI `48045906283`: mọi job test xanh, `quality` chỉ đỏ ở `pnpm audit`. Nightly `48045916115` xanh 6/6.

## Điểm nhỏ (sửa trong `feat/otp-redis`, `PROMPT-NEON-FIX-1.md` Phần B)

| Mã | Điểm | Sửa |
| --- | --- | --- |
| N-1 | `confirmation-code-store.contract.ts` nằm trong `src/` ⟹ vào `dist` production | thêm `**/*.contract.ts` vào `exclude` của `tsconfig.build.json` |
| N-2 | `confirmation-code-store.module.ts` tự đọc biến Redis với mặc định ngầm (`localhost`, `slm`) thay vì `redisSettingsFrom` | dùng `redisSettingsFrom` khi cấu hình đã kiểm; chỉ fallback ở graph seed, ghi comment lý do |
| N-3 | `ConfirmationChallengesApi` mất comment cách dùng (WRONG trả ra khỏi transaction rồi ném `refusalOf`; `settle` trong `finally`) | thêm lại doc comment |
| N-4 | Neon làm trong worktree điều phối `coord-1204` | lần sau dùng worktree riêng |
