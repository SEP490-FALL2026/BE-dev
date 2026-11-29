# Đợt 4 — chia gói nối cho hai làn (29/11/2026)

> Owner 29/11: sau FIX-W4 vòng 2, gói nối chia hai người chạy song song, **không sửa trùng file, không chờ nhau**. File này thay phần
> "ai làm gì / nhánh / cổng" của [SPLIT-2-LANES.md](SPLIT-2-LANES.md) §4 bước 4 cho wave nối. Mọi thứ khác giữ: [SPEC.md](SPEC.md), chi tiết gói ở
> [PLAN.md](PLAN.md) §7 (C-SUBMIT, C-NEED, C-SPEND, D-\*), LUẬT CỨNG 1–22 ở [CODE-PROMPT.md](CODE-PROMPT.md), bộ kiểm nhanh PLAN §4, khuôn gói PLAN §5.

## 1. Nền

`feat/redesign-w4` **`3c75d63f`** = hai làn đã gộp (`0c16570c`) + FIX-W4-JOIN vòng 1 + vòng 2 (review Opus: sẵn sàng). CI nền dùng chung: `dev`
[`46116992628`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628) (637 test đỏ / 108 file — so **từng tên test**).

## 2. Chia gói

| Giai đoạn | Neon (làn N)                                                                    | Bảo (làn B)                                |
| --------- | ------------------------------------------------------------------------------- | ------------------------------------------ |
| **1**     | **C-0** dọn nit vòng 2 (mục 5) → **C-SUBMIT**                                   | **C-NEED** → **C-SPEND**                   |
| gộp 1     | điều phối gộp `--no-ff` hai nhánh vào `feat/redesign-w4`, sinh lại, CI, review  |                                            |
| **2**     | **D-SEED**                                                                      | **D-MOBILE** (chỉ test, 4 spec `mobile-*`) |
| gộp 2     | điều phối gộp, CI, review ⟹ **D-DOCS** ⟹ cổng D ⟹ PR `feat/redesign-w4` → `dev` |                                            |

Nhánh: `feat/redesign-w4-join-n` (Neon), `feat/redesign-w4-join-b` (Bảo), cả hai tách từ `origin/feat/redesign-w4` `3c75d63f`. Worktree riêng:
`D:/FPT/FALL2026/Code/w4-join-n`, `D:/FPT/FALL2026/Code/w4-join-b`. Giai đoạn 2 tách lại từ `feat/redesign-w4` sau gộp 1.

## 3. Sở hữu file (không ai sửa file của người kia)

| Ai                                           | Được sửa / tạo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Neon**                                     | `request-intake/**` (gồm `access-request.service.ts`, `access-request-submission.mapper.ts`), **mới** `request-ticket-submission/**`; trong `request-ticket/request-ticket.dto.ts` **chỉ** khối gửi phiếu (`ticketSubmitBodySchema`, `ticketSchema`); file của C-0 (mục 5); `test/integration/requests/request-ticket-submit*`, `request-ticket-head*`; `test/http/requests/request-tickets.http-spec.ts`; registry mảnh `*-w4-c-submit.ts`; giai đoạn 2: `src/cli/seed/**`, `docs/guides/seed.md`                                                                                                                                                                                                       |
| **Bảo**                                      | **mới** `need-decision/ticket-need-decision*`, `need-decision/ticket-need-decisions.controller.ts`, **mới** `spend-approval/ticket-spend-decision*`, `spend-approval/ticket-spend-decisions.controller.ts`; trong `request-ticket.dto.ts` **chỉ** khối quyết nhiều mục (`ticketDecideBodySchema`, `ticketNeedResultSchema`, `ticketSpendResultSchema`); `test/integration/requests/request-ticket-need-decision*`, `request-ticket-spend-decision*`, `request-ticket-grant-in-charge*`; registry mảnh `*-w4-c-need.ts`, `*-w4-c-spend.ts`; giai đoạn 2: 4 spec `mobile-*` (`requests/mobile-employee-requests`, `mobile-need-decision`, `mobile-spend-approval`, `identity-access/mobile-session-roles`) |
| **Chỉ đọc (cả hai)**                         | `request-view/request-read-access.service.ts` (`visibleTicket`), `request-ticket/request-ticket.policy.ts`, `request-ticket/request-ticket.repo.ts`, `need-decision/need-decision.service.ts`, `spend-approval/spend-decision.service.ts`, `spend-approval/spend-item-outcome.policy.ts`, `test/support/request-ticket-harness.ts`. Cần đổi ⟹ **không** sửa, ghi _Bàn giao_ trong PROGRESS cho điều phối                                                                                                                                                                                                                                                                                                 |
| **Xung đột chủ ý — điều phối xử lý lúc gộp** | dòng đăng ký controller/provider ở `requests.module.ts`/`requests-http.module.ts`; `openapi.json`, `docs/generated/*`; số operation `test/http/platform/openapi-presentation.http-spec.ts`; số capability `scripts/verify/capability-graph.test.mjs`; thẻ `src/modules/requests/README.md`; một dòng import ở file registry gộp. Mỗi người cứ sửa cho nhánh mình xanh                                                                                                                                                                                                                                                                                                                                    |

## 4. Không chờ nhau

- Bảo chưa có `POST /request-tickets` ⟹ dựng phiếu bằng fixture repo (`RequestTicketRepo.insert` + `requestRepo.insert`, khuôn nợ **N-1**). Sau gộp 1, nợ N-1
  được chuyển sang gọi API thật (giao ở giai đoạn 2).
- **PLAN §7 lệch code hiện tại:** `RequestTicketRepo.itemsOf` đã bị xóa (FIX-W4 R2-6) ⟹ C-NEED, C-SPEND lấy mục qua
  `RequestReadAccessService.visibleTicket` (dùng chung với xem/rút phiếu).
- **C-SPEND áp D-2 (Owner 28/11):** mục không còn bước chi mở ⟹ `ALREADY_DECIDED` nếu quyết định chi mới nhất của chính người gọi trùng lần gửi lại, còn lại
  `NO_SPEND_STEP`; `STEP_NOT_PENDING` ⟹ dò như trên, không thì `NOT_CHECKABLE`; mục hai bước chặn **trước khi quyết** bằng `USE_BATCH`; chỉ mã của §8.3.
- Không ai merge/rebase nhánh người kia, không vào `dev`/`main`, không mở PR, không `git stash`.

## 5. C-0 (Neon, đầu giai đoạn 1) — nit review FIX-W4 vòng 2

1. Một định nghĩa _trả về sau lần kiểm_ cho phần chạy trong bộ nhớ: `SpendQueueService` dùng `SpendDecisionRepo.latestSpendReturnAtOf`, xóa
   `latestSpendReturnAt` ở `request-reply.policy.ts:94` (còn SQL `budget-check.repo.ts` + Prisma `spend-decision.repo.ts`). Sửa comment tham chiếu tên không
   tồn tại (`spend-decision.repo.ts:42`, PROGRESS R2-1) thành `notReturnedAfterCheck`. Unit biên `returnedAt == ranAt`.
2. `reserve-confirmation.service.ts:88-90` dùng một hàm thuần chung cho _bước mở_ (`PENDING`/`WAITING`) thay vì chép lại.
3. `my-requests.types.ts:94` import giữa file + re-export ⟹ import thẳng nơi dùng.
4. `request-ticket-head-conversion.integration-spec.ts`: giữ spy `pretendBusinessToday` và `mockRestore()` trong `finally`.
5. `request-ticket-schema.integration-spec.ts:86` `budget_year: 2026` ⟹ năm của harness.
6. PROGRESS-biz.md: xóa bảng "Vòng 2" lặp (dòng 141/154).

## 6. Cổng mỗi người (trước khi báo xong giai đoạn)

Bộ kiểm nhanh PLAN §4 + unit file sửa mỗi commit; cuối giai đoạn: `pnpm openapi:export && pnpm arch:graph && pnpm arch:routes && pnpm arch:capabilities --module requests`,
push, `gh workflow run ci.yml --ref <nhánh mình>`, phân loại **từng test** so với nền `46116992628` (0 mới đỏ; mọi spec mới của gói xanh), ghi PROGRESS
(`PROGRESS-biz.md` cho Neon, `PROGRESS-lane-b.md` cho Bảo — mỗi người chỉ ghi file của mình), báo cáo rồi **dừng**.
