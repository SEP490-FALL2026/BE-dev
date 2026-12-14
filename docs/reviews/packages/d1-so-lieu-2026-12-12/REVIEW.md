# REVIEW điều phối — Đợt 1 `feat/d1-so-lieu` (SPEC 1.7) và Đợt 1b nấc 1 `feat/d1b-bm10-fb07` (SPEC 1.4)

> 14/12/2026. Đọc diff thật `origin/dev...feat/d1-so-lieu` (`0e27d540e`, 178 tệp) và `origin/dev...feat/d1b-bm10-fb07` (`03c39b404`, 62 tệp); đối chiếu SPEC/PLAN,
> D13-21 → D13-78; chạy lại unit trên máy và tự chạy đột biến. Bản sửa PDF `ci-do-1.2` đã merge `dev` (#217, `17f26d221`) — gỡ `D-1` của Đợt 1.

## Kết luận

| Nhánh                             | Kết luận                                                | Trước merge                                                                                            |
| --------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Đợt 1 `feat/d1-so-lieu`           | **Duyệt có điều kiện**                                  | R-2 (thêm test khóa phần trừ khoản chờ); rebase lên `dev` mới; CI 8/8 + nightly 6/6 xanh trên SHA cuối |
| Đợt 1b nấc 1 `feat/d1b-bm10-fb07` | **Đạt cho nấc 1** (chưa merge — merge sau nấc 2, D14-1) | R-4 khi làm nấc 2                                                                                      |

## Đợt 1 — đã kiểm

- **Migration `20261231003000`:** khối `P0001` năm 2026; cột cờ + CHECK `IF NOT EXISTS`; danh sách Request bắt một lần (`_d1_affected_requests`, `ON COMMIT DROP`), `RAISE NOTICE` id từng bước;
  quyền `K1`/`K2` lọc đủ `valid_until`, `failed_at`, `cancelled_at`, `expected_end_date` null, `is_machine_account = false`, trừ `K1` năm; GRANT/GROUP_GRANT `term_months = 13 − tháng(submitted_at theo múi giờ tổ chức)`,
  `next_year_amount_minor = 0`; RENEWAL tắt/bật `access_request_renewals_immutable`, `term_months = 13 − tháng(hạn cũ + 1)` (đúng SPEC 1.7); xóa dòng tiền nhóm 2027 `held = false` trong cửa sổ tắt trigger.
  Khớp §4.3.6.
- **`termRunWithFlagOf`** (`src/core/term-limit.ts`): cờ + cùng năm ⟹ `13 − tháng`, cắt `min(hợp đồng, 31/12)`; vắt năm ⟹ số tháng đã lưu (D13-77); cờ false ⟹ như cũ. Mọi nơi gọi dùng
  `termRunWithFlagOf`; nơi tính sau khi gửi (`spend-effects`, `request-term-ends`, `supplement-pricing`, grant writer) truyền `submittedOn` theo múi giờ tổ chức; `RequestFactsService.termOf`
  cũ không bị sửa. `checkNoMonths`: `null` ⟹ `TERM_LONG_TERM_NOT_ALLOWED`, `undefined` ⟹ cờ.
- **Tiền trả về (A):** `planTransferRelease` thuần dùng chung cho hiệu lực (khóa) và xem trước (`readSeatCommitments`, không khóa); năm theo ngày hiệu lực; xem trước trừ phần (1) đã trả
  (`alreadyReleasedByRequest`); `cancelRefundOf` lấy tiền dòng nhóm **theo từng người** (`amounts.of(requestId, employeeId)`) và chỉ khi `holdsMoney`.
- **Số chuyển năm (B):** `carriedOverRowsOf` một nguồn (APPROVED từ `judgeBatch`, PENDING_SPEND dùng chung điều kiện chờ); chặn `BUDGET.BELOW_CARRIED_OVER` ở tạo, sửa (`patchOf`), phiên bản điều chỉnh;
  route `GET /budget-cycles/{year}/carried-over` một việc; cảnh báo trần năm sau; nâng trần sau `LOCKED` chỉ khi chỉ đổi trần + lý do.
- **F:** `GRANT_STAGE_RULES` + khóa đối chiếu SQL hàng việc IT. **E:** 30 %.
- **Kiến trúc:** `arch:check`, gate `module-layout` xanh (CI `quality`); tệp mới ở thư mục mới theo §4.6.
- **Test:** đủ mọi `VD-n` (điều phối dò 29 mã ngẫu nhiên — có hết). Unit trên máy 108/108 xanh.
- **Đột biến điều phối tự chạy (máy):** K-2 bỏ trừ phần (1) đã trả ⟹ chết; K-3 bỏ cắt hạn hợp đồng ⟹ chết; K-5 đảo cổng `holdsMoney` ⟹ chết;
  K-1 bỏ điều kiện "Σ APPROVED + dự phòng > trần hiện tại" ở nâng trần sau `LOCKED` ⟹ sống nhưng là **đột biến tương đương** (trần mới > trần hiện tại ≥ sàn ⟹ vế "trần mới ≤ sàn" đã từ chối), không cần test;
  **K-4** bỏ trừ `Σ PENDING_SPEND` của Request khác ở cảnh báo trần ⟹ **sống** (unit 8/8; VD-17c có Σ chờ = 0).

## Phát hiện

| #   | Mức          | Việc                                                                                                                                                                                  | Đề xuất                                                                                                                                                                                                                               |
| --- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-2 | **Chính**    | Phần "− Σ PENDING_SPEND (mọi Cost Center, trừ Request này)" của `ceilingRemainingAfter` không có test (K-4 sống).                                                                     | Thêm unit `next-year-budget.policy.spec.ts`: trần 1.000.000.000, dự phòng 100.000.000, Σ APPROVED 800.000.000, Σ chờ của Request khác 80.000.000, Request này 30.000.000 ⟹ `ceilingRemainingAfter` −10.000.000, `ceilingWarning` true |
| R-3 | Ghi nhận     | `D-2` (VD-16 kiểm theo chuỗi bàn giao, không theo điều chuyển); `D-3` (VD-28: CHECK DB bắt `valid_until = valid_from` cho quyền hủy/thất bại — SPEC viết sai, migration vẫn lọc đúng) | Không sửa code. D-2: ghế cá nhân bị thu hồi khi hết ân hạn điều chuyển nên ca "điều chuyển vắt 01/01" chỉ xảy ra qua bàn giao — Owner xác nhận ở Đ8                                                                                   |
| R-4 | Phụ (Đợt 1b) | Migration `…4000` thiếu `SET LOCAL lock_timeout` như mọi migration gần đây; nhánh mang bản cherry-pick sửa PDF (nay đã ở `dev` — rebase nấc 2 tự bỏ)                                  | Nấc 2: thêm `SET LOCAL lock_timeout = '5s';` đầu tệp (migration chưa merge nên được sửa)                                                                                                                                              |

## Đợt 1b nấc 1 — đã kiểm

U1 → U5: hạ tầng `src/infrastructure/spreadsheet/` (zip guard dời nguyên, import nhân sự giữ kỳ vọng); `readProposalForm`/`checkProposalForm` thuần; 3 cột `form_lines`, `form_total_minor`,
`form_line_count`; `formAttachmentId` + kiểm quyền tệp (đúng người tải, đích `PROPOSAL`, `UPLOADED`); route `form-check` đọc ngoài giao dịch, giới hạn 1 MiB / 5 MiB giải nén.
CI 8/8 trên `724add3cf`. **Đột biến điều phối tự chạy (máy, `proposal-form.policy.spec.ts`):** tháng 13 lọt ⟹ chết; bỏ so số đề nghị ⟹ chết; bỏ kiểm từng dòng ⟹ chết.

## Việc tiếp

1. Neon: `PROMPT-NEON-1.8.md` (R-2, rebase, CI + nightly) ⟹ điều phối review lại ⟹ merge Đợt 1.
2. Sau merge: gửi Bảo câu `Đợt 1 đã merge dev` (nấc 2, kèm R-4); Owner bắt đầu Đợt 2 (`D2 0.5`).
3. Trước deploy Đợt 1: báo Owner/IT 44 quyền `K2` trên VPS nhận hạn 31/12/2026; kiểm VPS đếm lại kèm `is_machine_account`.
