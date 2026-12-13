# Quyết định khi chạy lane A (budget-lite, trần 20 % dự phòng)

Mỗi mục: quyết định, lý do, cách lùi. **Cần Owner** = đụng cách hiểu SPEC 1.1, Owner xác nhận trước khi merge.

## D-1 — Mục phiếu trước "đã qua" gồm cả `AWAITING_EXECUTION` và `WAITING_CONTROLLED` có bước chi mở (**cần Owner**)

- **Quyết định:** `BudgetCheckRepo.earlierTicketCost` đếm trạng thái `AWAITING_SPEND_DECISION`, `AWAITING_EXECUTION`, `EXECUTING`, `COMPLETED`, và `WAITING_CONTROLLED` khi còn bước
  `SPEND_APPROVAL` `PENDING`/`WAITING`.
- **Lý do:** SPEC §3.2 và PLAN A-T2 chỉ liệt kê ba trạng thái, nhưng cùng câu ghi "đã qua — mọi kết quả" và "đã duyệt ⟹ cam kết". Sau khi duyệt chi, Request ở `AWAITING_EXECUTION`
  (chưa `EXECUTING`); bỏ nó thì mục đã duyệt không được cộng, phiếu lách được trần. `WAITING_CONTROLLED` (không ai giữ bước chi) vẫn được trừ trong "đang chờ".
  `AWAITING_IT_CLOSE` (đang rút) không đếm.
- **Kiểm:** integration `AC-6 case g: an earlier item already approved counts too`.
- **Lùi:** xóa hai trạng thái trong SQL của `earlierTicketCost`.

## D-2 — `reserveDraw`/`reserveDrawCap` trên màn Request chỉ cho người xin, trưởng phòng của phòng, Người duyệt chi, Finance (**cần Owner**)

- **Quyết định:** `SpendStatusService.of(request, reader)` chỉ đọc số khi người đọc là người gửi, đang làm trưởng phòng của Request, hoặc có vai `SPENDING_APPROVER`/`FINANCE`.
  IT Admin, người thụ hưởng không gửi, trưởng phòng khác ⟹ `null`. Trả lời của thao tác (gửi lại, rút, …) cũng `null`; chỉ `GET` một Request trả số.
- **Lý do:** security review của commit: màn Request mở cho IT Admin; `reserveDrawCap` = 20 % dự phòng là số ngân sách, trái `QĐ-82m` `INF-06`. SPEC §3.2 nêu người xin + trưởng phòng.
- **Còn lại cho Owner:** theo đúng SPEC, người xin (màn Request) và trưởng phòng (hàng chờ) thấy `reserveDrawCap` ⟹ suy ra dự phòng = trần × 5.
- **Lùi:** bỏ `readsReserveFigures`, gọi `of(request)` luôn đọc số.

## D-3 — `reserveDraw` đúng chữ SPEC: kiểm `SUBMISSION` mới nhất **có** `reserve_draw_minor` (**cần Owner**)

- Request từng bị chặn trần rồi giảm xuống trong cơ sở (kiểm sau không lấy dự phòng) vẫn hiện `reserveDraw` của lần bị chặn. Giữ đúng SPEC §3.2; nếu Owner muốn ẩn thì lấy theo
  kiểm `SUBMISSION` mới nhất.

## D-4 — Đồng bộ B1 qua `origin/feat/budget-lite-b`

- `origin/feat/budget-lite` chưa có trên remote lúc A-T4 ⟹ `git merge --no-edit origin/feat/budget-lite-b` (HEAD `0b9f6095d`). Run CI mới nhất của lane B
  (`47070644218`) đỏ ở `integration (2)` (`ops:seed reruns over a slow database connection`).
- **Lùi:** không cần; J gộp theo thứ tự B1 → A.

## D-5 — Seed: đổi chỗ gói của `R18` và `R20`; thêm tỷ lệ dự phòng bước 0,25 %

- **Lý do:** với gói cũ, không cặp (cơ sở, dự phòng) nào cho `R18` _dùng dự phòng_ trong trần **và** `R20` vẫn `OVER_RESERVE`: `R18` cần dự phòng ≥ 5 × giá của nó, `R20` cần dự phòng
  < giá `R17` + `R18` + `R20`. Đổi `R18` sang `github-team`, `R20` sang `gws-business-standard` (đổi cả câu lý do). `tightPlanFor` thử thêm 2 % → 15 % bước 0,25 sau các tỷ lệ tròn:
  tỷ lệ tròn để trống 24 ngày trong năm. Spec quét 365 ngày: không ngày nào thiếu.
- Sửa kèm một dòng `budget-targets.spec.ts` (tính dự phòng với tỷ lệ lẻ; cùng khẳng định).
- **Lùi:** hoàn `requests.ts`, `budget-targets.ts`, dòng spec.

## D-6 — Bước seed trần `budget-lite-cap.steps.ts` (chưa đăng ký)

- Ba Request `RC1` (DES1, gửi một mình, bị trần), `RC2`/`RC3` (DES3, phiếu `T04`: mục 1 dùng dự phòng trong trần và được xác nhận, mục 2 bị trần). Spec quét 365 ngày theo số của fixture.
- **J cần làm:** đăng ký `budgetLiteCapSteps()` sau các bước Request; cập nhật `EXPECTED_COUNTS` (`singleRequests`, `tickets`, `spendQueue`), README seed §5; chạy seed trên CI — bước này
  **chưa** chạy trên DB thật nào (giới hạn GH, trần tuần chỉ kiểm được khi chạy).
- **J (review I-2):** driver seed chỉ đọc trạng thái `BLOCKED`, không phân biệt lý do ⟹ J phải khẳng định `block_reasons = {RESERVE_DRAW_OVER_CAP}` cho `RC1`/`RC3`; README seed
  `shared-demo-v5/README.md` còn ghi `R18` Google Workspace, `R20` GitHub (đã đổi chỗ ở D-5) — J sửa cùng §5.

## D-7 — Không có `budget-check.service.spec.ts`

- `requests/spend/` đã chạm trần 25 file (gate `module-layout`). Quy tắc lần đầu/lần lại được chứng minh bằng integration AC-5, AC-6, AC-7, AC-19, AC-20 (CI) và unit `checkBudget`.

## D-8 — Thứ tự commit

- Enum mới thêm vào DTO ngay ở A-T1 để commit typecheck xanh; phần AI + nhãn của A-T3 commit trước A-T2 để `src/core/reserve-draw.ts` có đủ hai vùng import (gate R7).

## D-9 — Sửa fixture test cũ theo trần (không xóa test)

- Các integration spec dùng dự phòng quá 20 % ở lần kiểm đầu được chỉnh số (tăng dự phòng hoặc giảm số tiền, giữ ý test): `spend-budget-check`, `spend-reserve-confirmation`,
  `spend-approval`, `spend-review-flows`, `spend-batch-checklist`, `spend-batch-notifications`, `spend-batches`, `spend-batch-ticket-order`, `request-ticket-head`,
  `requester-became-head`, `one-step-supplement-rate`, `request-single-characterization`, `budget-mine`, `request-status-projection`.

## D-10 — Sửa dữ liệu giả của một HTTP contract spec

- `test/http/requests/one-step-resubmission.http-spec.ts`: view giả thêm `reserveDraw`, `reserveDrawCap` (hai trường mới bắt buộc của `spend`, SPEC §6). CI đầu tiên đỏ đúng chỗ này.

## D-11 — `seed-rerun` `seatStates` chập chờn, không do lane A

- CI lane A đầu tiên đỏ `ops:seed reruns` (`EXCLUDED` 22 thay 20, `INACTIVE` 3 thay 5). Lane B (chỉ B1, không có code lane A) đỏ **đúng y hệt** ở lần chạy đầu của run
  `47070644218` rồi xanh khi chạy lại ⟹ flaky có sẵn (nợ test đã ghi), chạy lại job, không sửa kỳ vọng.

- **Bổ sung:** cùng lỗi, cùng số, ở `feat/budget-lite-b2` (run `47079153139` và `47080527321`) và `feat/budget-lite-c` (run `47079779898`, không có code B1 hay A) ⟹ lỗi có
  sẵn của `seed-rerun` ngày 03/12, ngoài phạm vi lane A. Điều phối/J xử lý.

## Điểm nhỏ review để lại (không sửa)

- `request-single-characterization`: Request Miro bị chặn vì trần thay vì `OVER_RESERVE`; test chỉ khẳng định `BLOCKED`.
- Xem trước hàng chờ trưởng phòng có lý do `RESERVE_DRAW_OVER_CAP` nhưng `reserveDraw` null cho Request chưa trình (số đọc từ kiểm đã lưu — SPEC §6).
- `earlierTicketCost` bỏ kiểm cũ `outcome IS NULL` (dữ liệu cũ) và `AWAITING_IT_CLOSE` (lý thuyết, nghiêng dễ dãi).
- `GET` một Request đọc trưởng phòng hai lần (thêm một truy vấn).
