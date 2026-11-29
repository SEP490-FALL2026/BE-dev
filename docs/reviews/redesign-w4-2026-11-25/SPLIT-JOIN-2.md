# Đợt 4 — gói nối giai đoạn 2, ba làn (29/11/2026)

> Owner 29/11: **D-SEED dời sang đợt 8** (seed làm một lần cùng lượt seed lớn); giai đoạn 2 chia **ba** người chạy song song, không sửa trùng file,
> không chờ nhau: **Neon** gom code trùng (R-1, R-2, khung chung) ‖ **Bảo** nợ N-1 (fixture phiếu qua API thật) ‖ **Codex** D-MOBILE. Sau đó điều phối
> review từng làn ⟹ PR từng làn vào `dev` ⟹ D-DOCS. **Owner 29/11: giai đoạn 1 vào `dev` trước** (PR `feat/redesign-w4` → `dev`, squash); giai đoạn 2 tách từ `dev`. Mọi thứ khác giữ: [SPEC.md](SPEC.md), [PLAN.md](PLAN.md), LUẬT CỨNG 1–22 ở
> [CODE-PROMPT.md](CODE-PROMPT.md), bộ kiểm nhanh PLAN §4. Nguồn việc: [FIX-W4-JOIN-N1.md](FIX-W4-JOIN-N1.md) §1 N1-4 + §3,
> [FIX-W4-JOIN-B1.md](FIX-W4-JOIN-B1.md) §3, review sau gộp giai đoạn 1 (mục 6 dưới đây).

## 1. Nền

**`origin/dev` sau khi Owner squash PR giai đoạn 1** (`feat/redesign-w4` `86c3ab50` = gộp `--no-ff` làn N `c8e609d8` + làn B `bf81519a`, cộng commit chứa file này). CI gộp `46236215859`; nền so test
vẫn là `dev` [`46116992628`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628) (637 đỏ / 108 file — so **từng tên test + thông điệp**).
Giai đoạn 2 **không thêm operation nào**: `openapi.json` chỉ được đổi nếu một mô tả đổi theo đúng việc được giao; đổi số operation ⟹ dừng.

| Làn       | Nhánh                   | Worktree                                            |
| --------- | ----------------------- | --------------------------------------------------- |
| Neon (N)  | `feat/redesign-w4-p2-n` | `D:/FPT/FALL2026/Code/w4-p2-n`                      |
| Bảo (B)   | `feat/redesign-w4-p2-b` | máy Bảo (có Docker) — thư mục tùy, ghi vào PROGRESS |
| Codex (C) | `feat/redesign-w4-p2-c` | `D:/FPT/FALL2026/Code/w4-p2-c`                      |

## 2. Việc

### 2.1. Neon — gom code trùng (refactor, **không đổi hành vi**)

| Mã          | Việc                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P2N-1 (R-1) | `toItemView`/`assembleView` chép ở `request-ticket-submission/request-ticket-submission.service.ts:26-55,126-154` và `request-ticket-view/request-ticket-view.service.ts:17-47,74-106` ⟹ một bộ ghép view phiếu dùng chung ở `request-ticket/` (L1, cả hai bên import được; tên/vai file theo `docs/rules/module-structure.md`). Cả `POST` và `GET /request-tickets` dùng nó.                                                                                                                                                                                                  |
| P2N-2 (R-2) | Precheck `request-ticket-precheck.service.ts:157-186` tự đọc GH-1/GH-2 qua `RequestLimitsRepo` và viết lại luật chọn tập của `judgeNewRequestLimits` (`request-limits/request-limits.policy.ts:91-100`) ⟹ thêm `RequestLimitsService.factsOf(tx, employeeId, now, { includeExempt })` trả `{ openNew, openAll, sentThisWeek, resetsOn }`, `judge` dùng lại nó; precheck gọi service + luật chung, bỏ inject repo. `mapTermRefusal` (`:38-52`) dùng chung `termDetailsOf` (`access-request/access-request.http-errors.ts:39-48`) — đưa về một hàm thuần nơi cả hai import được. |
| P2N-3       | Hàm thuần `ticketSelection(...)` ở `request-ticket/request-ticket.policy.ts` (chọn mục theo `position`, mục không xem được / id ngoài phiếu ⟹ `NOT_IN_TICKET`, id ngoài phiếu xếp cuối theo thứ tự thân) dùng cho **ba** service: `need-decision/ticket-need-decision.service.ts`, `spend-approval/ticket-spend-decision.service.ts`, `withdraw/ticket-withdrawal.service.ts:33,86`.                                                                                                                                                                                           |
| P2N-4       | Một `RECORDED_AS` + hàm thuần `replayOutcome(recorded, asked)` ở `spend-approval/spend-item-outcome.policy.ts`, dùng chung cho `afterClosedStep` (phiếu, `ticket-spend-decision.service.ts`) và `withoutOpenStep` (lô, `spend-batch-decision.service.ts:14`) và bên nhu cầu (`ticket-need-decision.service.ts:18`). Thống nhất cách bắt lỗi DB tạm thời giữa phiếu và lô (F-11) — nếu thống nhất làm **đổi** kết quả của lô (lô hiện ném lỗi tạm thời thay vì trả `RETRYABLE`) ⟹ **không đổi**, ghi D-n _cần Owner_.                                                           |
| P2N-5       | Kiểu trạng thái bước: gom `AccessRequestStepState` (`access-request/access-request.policy.ts:252`, trùng tên enum Prisma), `NeedStepState` (`access-request.types.ts:36`), union inline `need-decision/need-decision.policy.ts:15` về **một** định nghĩa (đổi tên tránh trùng Prisma, `NeedStepState = Exclude<…, 'COMPLETED'>` nếu cần); `ReturnStepFact.state` (`request-reply/request-reply.types.ts:9`) dùng kiểu đó, bỏ cast `reserve-confirmation.service.ts:90`.                                                                                                        |
| P2N-6       | Mã nội bộ còn trong spec cạnh service đã sửa: `describe('RequestTicketSubmissionService (C-SUBMIT)')`, comment `// Review M-3, T-W4-17` (`request-ticket-submission.service.spec.ts`), `// SPEC §7.5`/`§7.6` ở `ticket-need-decision.service.spec.ts`, `ticket-spend-decision.service.spec.ts` ⟹ câu lý do.                                                                                                                                                                                                                                                                    |

Mỗi commit refactor ghi `Kiểm giữ:` (mọi guard / mã lỗi / thứ tự khóa của code cũ còn nguyên). Unit spec của hàm mới đặt cạnh file. Đột biến cho mỗi hàm
dùng chung mới (ví dụ `ticketSelection` không xếp id ngoài phiếu cuối ⟹ unit đỏ).

### 2.2. Bảo — nợ N-1: fixture phiếu qua `POST /request-tickets` thật (chỉ test)

| Mã    | Việc                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2B-1 | Đổi dựng phiếu bằng `RequestTicketRepo.insert` + `requests.insert` (+ `routing.start` tay) sang **`POST /request-tickets`** ở 8 spec: `request-ticket-view`, `request-ticket-withdrawal`, `spend-batch-ticket-order`, `spend-batch-reply-note`, `request-ticket-head-conversion`, `request-ticket-need-decision`, `request-ticket-spend-decision`, `request-ticket-grant-in-charge` (`test/integration/requests/`). Giữ `request-ticket-repo.integration-spec.ts` (test của repo). Ca cần trạng thái API không tạo được (ví dụ dữ liệu trước đợt 4) ⟹ được giữ dựng bằng repo, **ghi lý do** trên ca.                               |
| P2B-2 | **Ràng buộc route thật** (review sau gộp): gửi phiếu thật chạy precheck GH-1 (`HAS_OPEN_REQUEST` khi cùng gói còn mở) và GH-2 (giới hạn tuần) ⟹ các ca/vòng lặp dùng lại cùng người xin + cùng gói (`need-decision:121-122,243-245`; `spend-decision:254,332-355` và vòng đua 20 lần) sẽ nhận 422 `ITEMS_REFUSED` từ phiếu thứ hai. Mỗi lần dựng: người xin mới (`h.staff`); ca một bước: phòng + trưởng phòng + ngân sách riêng theo khuôn `moneyFixture` (`spend-decision:154-167`). Tiền đi qua giá dòng/route thật (không ghi tay `amount`/`amountMonths`), Cost Center lấy từ route thật (không giả định `department.unitId`). |
| P2B-3 | Ca G của need dựng bằng **định tuyến thật** (SPEC §7.5 G: `H2` xem được nhưng không giữ bước — ví dụ Super Admin đổi trưởng phòng), bỏ nhánh `routingRow … === c1 ? 2 : 1` và tổ hợp `routingRow 2 + PENDING + assignee c1`.                                                                                                                                                                                                                                                                                                                                                                                                        |
| P2B-4 | Ba ca nối đầu-cuối chỉ lộ khi ghép: (a) phiếu trưởng phòng có mục bị chặn ngay lúc gửi (SPEC §7.3 A #2) rồi `spend-decisions` lên mục đó ⟹ `SKIPPED NO_SPEND_STEP`; (b) phiếu nhân viên ở phòng không có trưởng phòng (bước `WAITING`, assignee null) ⟹ `need-decisions` `SKIPPED NOT_THE_ASSIGNEE`; (c) trưởng phòng gọi `need-decisions` lên phiếu của chính mình ⟹ `OWN_REQUEST`. Khẳng định body `results` bằng `toEqual`, mã lỗi bằng `toBe`. Kỳ vọng lệch SPEC/code ⟹ **không sửa code**, ghi D-n _cần Owner_.                                                                                                                |
| P2B-5 | Nit fixture: ca K5 của `request-ticket-submit.integration-spec.ts:255` khẳng định seat K5 tồn tại sau `h.hold`; `nextMonday()` (`:125-131`) đọc `organizations` có `WHERE` tổ chức của harness.                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Bảo có Docker ⟹ **chạy integration các file đã sửa trên máy** (DB cô lập theo `test/README.md`) trước khi push; full suite vẫn để CI. Chỉ sửa test — đổi
`src` ⟹ dừng, ghi _Bàn giao_.

### 2.3. Codex — D-MOBILE (chỉ test)

| Mã    | Việc                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2C-1 | Theo PLAN §7 D-MOBILE + SPEC §7.14: mở rộng 4 spec `test/integration/requests/mobile-employee-requests`, `mobile-need-decision`, `mobile-spend-approval`, `test/integration/identity-access/mobile-session-roles` (`.integration-spec.ts`): `E1` thấy `ticketRef` trên mục và rút **một** mục; `H1` quyết một mục của phiếu qua `accessRequestNeedDecide`; `C1` quyết một mục phiếu một bước của `H1` qua `spendApprovalDecide`; hộp thư nhận thông báo **từng mục**. Phiếu dựng qua **`POST /request-tickets` thật** (người xin mới mỗi ca — ràng buộc GH-1/GH-2 như P2B-2). API mobile dùng chung web: test chỉ ghim lại hành vi, không thêm route. Kỳ vọng lệch ⟹ không sửa `src`, ghi D-n _cần Owner_. |

Máy Codex không chạy integration ⟹ unit/gates + CI chứng minh; ghi rõ "chưa chạy trên máy". `mobile-employee-requests.integration-spec.ts` có **4 test đỏ sẵn trong nền** (AC-1, AC-2, AC-5, rút khi đang cấp — nợ đợt 8): không sửa chúng, ca mới đặt trong `describe` riêng và phải xanh; so CI theo từng tên test.

## 3. Sở hữu file

| Ai                                           | Được sửa / tạo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Neon**                                     | `src/modules/requests/request-ticket/**` (thêm bộ ghép view, `ticketSelection`), `request-ticket-view/request-ticket-view.service.ts`, `request-ticket-submission/**`, `request-limits/**`, `access-request/access-request.http-errors.ts`, `access-request/access-request.policy.ts`, `access-request/access-request.types.ts`, `need-decision/need-decision.policy.ts`, `need-decision/ticket-need-decision.service*`, `spend-approval/ticket-spend-decision.service*`, `spend-approval/spend-item-outcome.policy*`, `spend-approval/spend-batch-decision.service*`, `withdraw/ticket-withdrawal.service*`, `request-reply/request-reply.types.ts`, `reserve-confirmation/reserve-confirmation.service.ts` — cùng **unit spec cạnh** các file đó; `PROGRESS-biz.md` |
| **Bảo**                                      | 8 spec của P2B-1 + `request-ticket-submit.integration-spec.ts` (chỉ P2B-5) + spec mới cho P2B-4 (đặt trong `test/integration/requests/`); `test/support/request-ticket-harness.ts` (**chỉ Bảo** sửa ở giai đoạn này); `PROGRESS-lane-b.md` mục "Giai đoạn 2 — Bảo"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Codex**                                    | 4 spec `mobile-*` của P2C-1; `PROGRESS-lane-b.md` mục "Giai đoạn 2 — Codex" (chỉ mục của mình)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Chỉ đọc (cả ba)**                          | mọi file `src`/`test` khác; `prisma/**`; `openapi.json`, `docs/generated/*` (chỉ qua generator, Neon được sinh lại nếu mô tả đổi); `test/support/*manifest*`, `test/gates/*`, `scripts/**`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Xung đột chủ ý — điều phối xử lý lúc gộp** | `src/modules/requests/README.md` (bảng capability/sở hữu — Neon sửa cho nhánh mình xanh, `arch:docs:check`), `PROGRESS-lane-b.md` (hai mục riêng của Bảo và Codex)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

Cần sửa file ngoài cột mình ⟹ **không** sửa, ghi _Bàn giao_ trong PROGRESS cho điều phối.

## 4. Cổng mỗi người

Bộ kiểm nhanh PLAN §4 + unit file sửa mỗi commit (Bảo: + integration file sửa). Cuối: `pnpm openapi:export && pnpm arch:graph && pnpm arch:routes &&
pnpm arch:capabilities --module requests` (không drift ngoài việc được giao), push, `gh workflow run ci.yml --ref <nhánh mình>`, so **từng tên test +
thông điệp** với nền `46116992628` (0 đỏ mới, mọi spec sửa/mới xanh), ghi PROGRESS, báo cáo đầy đủ rồi **dừng**. Không merge/rebase nhánh người khác, không
vào `dev`/`main`, không tự mở PR (điều phối review rồi mở PR từng làn vào `dev`), không `git stash`, không nới test/gate/manifest, không viết câu chưa kiểm bằng lệnh.

## 5. Chuyển sang đợt 8 (ghi để không quên)

- **D-SEED** (PLAN §7): phiếu demo `E1` Figma + Miro + Notion, `H1` duyệt hai mục, mục ba trả về rồi gửi lại kèm ghi chú, phiếu `H1` ba mục một mục bị chặn
  ngân sách; seed chạy hết, không thổi phồng `runningUncommitted` — làm cùng lượt seed lớn đợt 8.
- Test chập chờn `test/integration/licensing/grant-block-lock-order.integration-spec.ts` "never deadlocks … 20 concurrent …": suite chạy 26–42 s ở mọi run
  (cả nền `dev`), một lần vượt trần 30 s của test (`46230834101` lượt 1) — không phải deadlock; xử lý thời gian/timeout ở FIX-TEST.
- Mã nội bộ còn lại trong tên test/comment cũ (ngoài file giai đoạn 2 chạm) — rà một lượt.
- Registry W4 rải rác (`api-coverage-manifest.ts` đúng 400 dòng): gom các mảnh W4 vào một file gộp `*-w4.ts` trước khi thêm route mới.
- Lời nhắn FIX-B1: test đua #3 không khẳng định mỗi nhánh thắng ít nhất một lần trong 20 vòng; mô tả 409 `NOT_PRICEABLE` chưa ghi mã + example.

## 6. Review sau gộp giai đoạn 1 (tóm tắt)

Merge `86c3ab50` sạch: không mất dòng (so `git merge-tree`), 477 operation (474 + 1 + 2), 50 capability / 166 cạnh (159 + 4 + 3), route không đè nhau,
registry đủ, không nới gate. Điều phối sửa ngay trên nhánh gộp: chuỗi lịch sử số operation `474 → 475 → 477` ở `openapi-presentation.http-spec.ts`,
xếp `TicketNeedDecisionService`/`TicketSpendDecisionService` cạnh `TicketWithdrawalService` trong `HTTP_FACING_SERVICES`. Còn lại ⟹ mục 2 (P2N-3, P2N-5,
P2N-6, P2B-2, P2B-4) và mục 5.

## 7. Prompt dán cho từng người

### 7.1. Neon

```text
Bạn là Neon, làn N giai đoạn 2 gói nối đợt 4 của SaaS-Sentry BE. Trả lời tiếng Việt. Skill Preflight (superpowers:executing-plans,
superpowers:test-driven-development, agent-skills:code-simplification, be-quick-check, superpowers:verification-before-completion), liệt kê skill ở đầu báo cáo.
Repo D:/FPT/FALL2026/Code/BE-dev-software-license-management: git fetch origin; git worktree add -b feat/redesign-w4-p2-n D:/FPT/FALL2026/Code/w4-p2-n
origin/dev (HEAD phải có docs/reviews/redesign-w4-2026-11-25/SPLIT-JOIN-2.md — không có ⟹ DỪNG); pnpm install --frozen-lockfile; pnpm prisma:generate;
git push -u origin feat/redesign-w4-p2-n. Đọc trọn SPLIT-JOIN-2.md (mục 1, 2.1, 3, 4) và LUẬT CỨNG 1–22 ở CODE-PROMPT.md; làm P2N-1 → P2N-6, mỗi mục một
commit `refactor(requests): … (W4 P2N-n)` có dòng `Kiểm giữ:`. Đây là refactor KHÔNG đổi hành vi: mã lỗi, thứ tự khóa, kết quả API giữ nguyên; openapi.json
không đổi. Chỉ sửa file cột Neon ở SPLIT-JOIN-2 §3; cần file khác ⟹ ghi Bàn giao. Không chạy integration/Docker/seed trên máy. Xong: cổng §4, push,
gh workflow run ci.yml --ref feat/redesign-w4-p2-n, so từng tên test + thông điệp với nền 46116992628, ghi PROGRESS-biz.md (mục "Giai đoạn 2"), ghi đè báo cáo
đầy đủ vào D:/FPT/FALL2026/NOTE MD/logs.txt (skill; bảng P2N-n → sha → Kiểm giữ → lệnh kiểm + số thật; bảng đột biến; CI từng job + phân loại; lệch; Bàn giao;
phần chưa chạy) rồi DỪNG. Không viết câu nào chưa kiểm bằng lệnh.
```

### 7.2. Bảo

```text
Bạn code làn B giai đoạn 2 gói nối đợt 4 của SaaS-Sentry BE (NestJS 11 + Prisma 7 + PostgreSQL) — CHỈ TEST. Trả lời tiếng Việt. Skill Preflight
(superpowers:executing-plans, superpowers:test-driven-development, be-quick-check, superpowers:verification-before-completion), liệt kê skill ở đầu báo cáo.
Repo <R> (đường dẫn trên máy bạn): git -C <R> fetch origin; git -C <R> worktree add -b feat/redesign-w4-p2-b <thư mục worktree> origin/dev
(HEAD phải có docs/reviews/redesign-w4-2026-11-25/SPLIT-JOIN-2.md — không có ⟹ DỪNG); pnpm install --frozen-lockfile; pnpm prisma:generate;
git push -u origin feat/redesign-w4-p2-b. Đọc trọn SPLIT-JOIN-2.md (mục 1, 2.2, 3, 4), SPEC.md §7.2, §7.3, §7.5, §7.6, §11.2, §11.3, test/README.md và
LUẬT CỨNG 1–22 ở CODE-PROMPT.md. Làm P2B-1 → P2B-5, mỗi mục một commit `test(requests): … (W4 P2B-n)`. Không sửa src (cần ⟹ Bàn giao); không nới assert
cho xanh — test đỏ vì code ⟹ ghi D-n cần Owner kèm ca + kết quả thật. Bạn có Docker: chạy integration từng file đã sửa trên máy (DB cô lập theo
test/README.md) trước mỗi push, ghi số pass/fail thật. Xong: cổng §4, push, gh workflow run ci.yml --ref feat/redesign-w4-p2-b, so từng tên test + thông
điệp với nền 46116992628, ghi PROGRESS-lane-b.md mục "Giai đoạn 2 — Bảo" (không dán danh sách test), báo cáo (skill; bảng P2B-n → sha → file → lệnh +
số thật; ca giữ dựng bằng repo + lý do; CI từng job + phân loại; D-n; Bàn giao) rồi DỪNG.
```

### 7.3. Codex (dán vào thread có cron)

```text
QUYẾT ĐỊNH OWNER (29/11): làm D-MOBILE giai đoạn 2 gói nối đợt 4. Trả lời tiếng Việt. Skill Preflight (superpowers:executing-plans,
superpowers:test-driven-development, be-quick-check, superpowers:verification-before-completion), liệt kê skill ở đầu báo cáo.
Repo D:/FPT/FALL2026/Code/BE-dev-software-license-management: git fetch origin; git worktree add -b feat/redesign-w4-p2-c D:/FPT/FALL2026/Code/w4-p2-c
origin/dev (HEAD phải có docs/reviews/redesign-w4-2026-11-25/SPLIT-JOIN-2.md — không có ⟹ DỪNG); pnpm install --frozen-lockfile;
pnpm prisma:generate; git push -u origin feat/redesign-w4-p2-c. Đọc trọn SPLIT-JOIN-2.md (mục 1, 2.3, 3, 4), SPEC.md §7.14, PLAN.md §7 D-MOBILE và LUẬT
CỨNG 1–22 ở CODE-PROMPT.md. Làm P2C-1 (chỉ 4 spec mobile-*), commit `test(requests): mobile acts on single ticket items (redesign W4 D-MOBILE)`. Phiếu
dựng qua POST /request-tickets thật, người xin mới mỗi ca. Không sửa src, harness, manifest (cần ⟹ Bàn giao); kỳ vọng lệch ⟹ D-n cần Owner, không nới
assert. Không chạy integration/Docker trên máy. Xong: cổng §4, push, gh workflow run ci.yml --ref feat/redesign-w4-p2-c, so từng tên test + thông điệp với
nền 46116992628, ghi PROGRESS-lane-b.md mục "Giai đoạn 2 — Codex" (không dán danh sách test), ghi đè báo cáo đầy đủ vào D:/FPT/FALL2026/NOTE MD/logsCodex.txt
(skill; ca SPEC → test → kết quả; CI từng job + phân loại; D-n; Bàn giao; phần chưa chạy) rồi DỪNG. Không viết câu nào chưa kiểm bằng lệnh.
```
