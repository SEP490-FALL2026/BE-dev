# HANDOFF — chat điều phối 29–30/11/2026 → chat điều phối sau

> Đọc file này trước, rồi: handoff [`coordinator-2026-11-29`](../coordinator-2026-11-29/HANDOFF-CHAT.md) (§5 cách so CI theo từng test, §6 bài học — vẫn hiệu
> lực), [`coordinator-2026-11-28`](../coordinator-2026-11-28/HANDOFF-CHAT.md) (§6 đợt 8, §7 Prompt 4+6); memory `MEMORY.md` (mọi `feedback_*`,
> `project_coordinator_2026_11_29`); Docs `rules/skill-workflow.md`. SPEC/PLAN đợt 5 ở nhánh `docs/redesign-w5-ai-spec`
> (`docs/reviews/redesign-w5-ai-2026-11-29/`), đợt 6 rút gọn ở `docs/redesign-w6-spec` (`docs/reviews/redesign-w6-2026-11-29/`).

## 1. Trạng thái (30/11 rạng sáng)

| Việc                                                         | Trạng thái                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev`                                                 | **`75346093`** = … #105 file bằng chứng + #107 đợt 4 giai đoạn 1 (phiếu nhiều mục) + #108 test + #109 refactor                                                                                                                                                                                                                               |
| `origin/main` / VPS                                          | **`f61a686c`** (merge #110) — cây **giống hệt** `dev` `75346093`; Backend CD #3 thành công 29/11. **Đợt 4 + #105 đang chạy trên VPS**. Seed trên VPS **chưa làm lại** (để đợt 8)                                                                                                                                                             |
| CI nền so test                                               | `dev` [`46116992628`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628) — 637 test đỏ / 108 file (nợ đợt 8). `dev` sau #107 (`46240660766`) và các PR #107–#109 đều = nền theo tên + thông điệp, 0 mới                                                                                                                     |
| **Đợt 4**                                                    | **Xong code** (#107–#109). Nợ nhỏ chuyển đợt 8 (mục 5)                                                                                                                                                                                                                                                                                       |
| **API description FE** (Docs `Figma UI-UX/API-Integration/`) | Mô tả `dev` `75346093` = VPS (479 operation), ghi "đã deploy". **Mới:** phần "Theo trường hợp" cho ~100 operation gộp nhiều chức năng + 2 trang mục lục `flows/api-cases-*.md` (review Opus độc lập đã áp). Docs `main` `e5e2e62` — **Owner push**                                                                                           |
| **SPEC đợt 5 phần 2 (AI)**                                   | **Bản 2.0** `ac5971cc` (nhánh `docs/redesign-w5-ai-spec`, worktree `Code/w5-spec`) — qua 6 vòng soát Opus; Owner trả lời W5A-1…11; **không còn câu mở**. Prompt chạy qua đêm cho Codex: `CODE-PROMPT-CODEX-OVERNIGHT.md`. Số operation: đợt 5 +4, đợt 6 +3 ⟹ **486**                                                                         |
| **SPEC đợt 6 rút gọn**                                       | **Bản 2.2** `3884beb5` (nhánh `docs/redesign-w6-spec`, worktree `Code/w6-spec`) — không tách route; Owner trả lời W6A-* + W6A-24, 25, OQ-W6-20. Prompt Neon: `CODE-PROMPT-NEON-OVERNIGHT.md`                                                                                                                                                 |
| **Code đợt 5/6**                                             | Owner cho chạy qua đêm 29→30/11: **Codex = đợt 5 BE** (nhánh `feat/redesign-w5a`, worktree `Code/w5a`), **Neon = đợt 6 rút gọn** (`feat/redesign-w6l`, `Code/w6l`). Báo cáo: Codex ⟹ `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`, Neon ⟹ `NOTE MD/logs.txt`. **Bảo** bắt đầu sáng 30/11 (repo AI `AI-module-SEP` 5 gói, hoặc phần đợt 5 còn lại) |
| Worktree còn                                                 | repo chính `Code/BE-dev-software-license-management` (`dev`); `w5-spec`, `w6-spec` (nhánh docs); `handoff-1130` (nhánh này); cũ có thể gỡ: `w4-join`, `w4-join-b`, `w4-join-n`, `w4-p2-c`, `w4-p2-join`, `w4-p2-n` (các nhánh đã squash). Clone sạch cho API docs: scratchpad `be-dev-clean` (tạm, ở `75346093`)                             |

## 2. Quyết định Owner 29/11 (chưa vào sổ QĐ — gom ở lượt tài liệu cuối, QĐ-121+)

| Mã               | Quyết định                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đợt 4            | D-15: lô duyệt chi giữ lỗi DB tạm thời = 500 (phiếu trả `RETRYABLE`) — đồng nhất ở đợt 8. Rút phiếu chặn trước mục không trong `visibleIds` (không chạm tới được) — chấp nhận                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Đợt 5 (W5A-1…11) | (1) Request **nhóm** CÓ chấm câu đối chiếu `1.2-08`/`1.7-08` theo từng người; (2) xác nhận lần hai **chỉ khi Duyệt** (thu hẹp `QĐ-115aj`); (3) lý do ngắn = 20 ký tự; (4) F4 20 lần/giờ/IT; (5) thư viện chính sách **từ chối sửa chữ** câu đối chiếu (vẫn cho bỏ câu); (6) thẻ phân tích cho Request nhóm theo từng người; (7) gói khác của cùng ứng dụng **tính** "đã có gói cùng nhóm"; (8) "đang giữ" **gồm phần mềm gắn máy** (`QĐ-116p`); (9) F5 + cờ Finance **làm trong đợt** (từng định hoãn rồi thu hồi); (10) F5 tô lệch F4 `VERIFIED` ↔ IT nhập; (11) F4 chỉ điền sẵn hóa đơn một dòng, bỏ ô "Đơn vị xuất hóa đơn" — **sửa chữ `QĐ-115ai`** |
| Đợt 6            | **Không tách route** (Owner coi là kỹ thuật — không ghi QĐ; thay bằng API description theo case). Giữ: `GET /audit-actions` (gate dùng type checker — W6A-24), `reason` khi đổi tham số, tải tài liệu chính sách, KPI-2 (Super Admin; gia hạn theo lần duyệt cuối; `STEP_NOT_REQUIRED` đếm riêng), bỏ `K3` ở enum **đầu vào** (giữ response), thông điệp vi/en theo `Accept-Language`, **thiếu header ⟹ tiếng Việt**; **FE web + mobile gửi `Accept-Language` mọi request** (W6A-25)                                                                                                                                                                    |
| Lộ trình         | Owner 29/11: code đợt 5/6 ⟹ **đợt 8** ⟹ **đợt 7** (flow phụ còn lại — implement + test, seed chỉ cho 5 MF và vài flow phụ quan trọng) ⟹ **Prompt 4+6** (review/audit/verify/full test toàn hệ thống; xóa code chết, logic nửa vời) ⟹ lượt tài liệu cuối (QĐ-121+, BRD/Scope/US, ERD/State Machine)                                                                                                                                                                                                                                                                                                                                                      |

## 3. Việc tiếp theo (thứ tự)

1. **Sáng 30/11 — review code qua đêm.** Đọc `logsCodex.txt`, `logs.txt`; `git fetch`; kiểm CI từng nhánh bằng cách ở handoff 29/11 §5 (tên + 4 dòng thông điệp,
   so nền `46116992628`; lưu ý run PR chỉ chạy phần integration bị ảnh hưởng — so tập con). Review Opus theo chiều (kiến trúc / nghiệp vụ + tiền + quyền /
   đối kháng săn test giả, hard-code, mock tự khẳng định) — prompt **trung tính** (xem bài học §6). Lỗi ⟹ danh sách FIX từng người (khuôn `FIX-W4-JOIN-N1.md`),
   review vòng 2 bắt buộc.
2. **Giao Bảo:** repo AI (`AI-module-SEP`, gói AI-1…AI-5 của PLAN đợt 5; chép bộ vàng C0 nguyên byte; test trên Modal theo điều kiện E1–E6: dữ liệu tổng
   hợp, token riêng, app dev tách app demo, spend limit, cold start) hoặc gói đợt 5 Codex chưa xong. Soạn prompt theo khuôn `CODE-PROMPT-BAO-JOIN.md`.
3. **Gộp:** hai nhánh `feat/redesign-w5a`, `feat/redesign-w6l` — file chung SPEC đợt 5 §9 / PLAN đợt 6 §3.4 (tham số vận hành, danh mục audit + bảng
   `AUDIT_ACTION_CALLEES`, gate `user-messages` + mã mới của đợt 5 cần bản vi/en, số operation **486** = 479 + 4 (đợt 5) + 3 (đợt 6), registry manifest,
   migration dải `20261213…` (đợt 6) / `20261215…` (đợt 5)). Bên vào sau xử lý. PR từng đợt vào `dev` (Owner squash) ⟹ API description (khuôn handoff
   29/11 §4) ⟹ deploy (Owner).
4. **Đợt 8** (handoff 28/11 §6 + mục 5 dưới) ⟹ **đợt 7** ⟹ **Prompt 4+6** ⟹ lượt tài liệu cuối.
   Bản việc chi tiết Prompt 4+6: [`PROMPT-4-6-TASKS.md`](PROMPT-4-6-TASKS.md) (luật đường kích hoạt + nhãn, săn luồng ma).

## 4. API description cho FE

Quy trình: `Figma UI-UX/API-Integration/changes/maintenance.md`. Clone sạch đúng sha `dev`, `--compare` với manifest cũ, sinh lại, viết chú thích +
phần "Theo trường hợp" cho route mới nhiều case, `--check` exit 0, `API_DOCS_BE=<clone> node --test "tools/test/*.test.mjs"`, review Opus độc lập đối
chiếu code, **tự commit Docs `main`** (Owner push). Đợt 6 phải ghi: thông điệp vi/en, `messageText` trong envelope (Orval đổi type), FE gửi
`Accept-Language` mọi request.

## 5. Nợ mới cho đợt 8 (ngoài handoff 28/11 §6)

- **BE nhận dữ liệu lỏng** (agent API description phát hiện, tài liệu đã ghi "không gửi"): `licenseLotCreate` `requestId` với `STOCK`/`REPLACEMENT` ⟹ 500
  (ràng buộc DB `license_lots_request_check`, `asLotError` không map) ⟹ map 422; điều chỉnh seat nhận `basis` + `delta` âm
  (`subscription-line-correction.service.ts:102-113`); `subscriptionCreate` có `lines[]` bỏ qua `purchasedQuantity`/`unitPrice` gốc; grant `K1` kèm
  `subscriptionId` (`provisioning.policy.ts:128`); gia hạn gửi cả `lines` và `choice` lệch nhau vẫn lưu `choice` (`renewal-record.service.ts:201`);
  `NOT_RECOVERED` kèm `conditionNote` không bị từ chối (`device-return-task.policy.ts:76`); OpenAPI `licenseKeyImport` khai 404 `SUBSCRIPTION.NOT_FOUND`
  (thật là `LICENSE_LOT.NOT_FOUND`); mã chết `SUBSCRIPTION_NEEDS_PLAN_ONLY` (`licensing.errors.ts:19`); `message` cũ của
  `APPLICATION.RESPONSIBILITY_NOT_YOURS`; `zod-validation.pipe.ts:13` chỉ trả `code`+`path` (generator tài liệu nói có `message`).
- **Đợt 4:** D-15 (lô bắt lỗi DB tạm thời như phiếu); `replayOutcome`/`RECORDED_AS` sang capability L0 riêng; spec `request-limits` thêm ca repo bỏ khóa;
  test chập chờn `licensing/grant-block-lock-order` (sát trần 30 s); nit test D-MOBILE / N-1 (handoff phần review); registry W4 gom file `*-w4`; mã nội bộ cũ
  trong tên test; ví dụ `POLICY.VERSION_CHANGED` của `spend-decisions` ghi `stepCode 1.2`.
- **Seed hoàn thiện** (gồm phiếu demo đợt 4 — D-SEED) cho 5 MF + vài flow phụ quan trọng; seed lại VPS.

## 6. Bài học 29/11

- **Bộ lọc an toàn của Opus báo nhầm** (`reasoning_extraction`) với vài subagent viết/soát SPEC đợt 6 — không do nội dung. Không tự làm thay việc của agent
  bị dừng; báo Owner; chạy lại bằng Sonnet (viết) + Opus (soát) với prompt **ngắn, trung tính** (mô tả "dự án quản lý bản quyền phần mềm", tránh từ ngữ dễ bị
  hiểu sai).
- **Giới hạn 5 giờ** của tài khoản làm dừng agent giữa chừng — nhắn `SendMessage` cho agent cũ khi mở lại để làm tiếp, không tạo agent mới.
- SPEC qua nhiều vòng soát mới sạch (đợt 5: 6 vòng). Mỗi vòng soát đọc code thật bắt được lỗi thật (listener trong tx giao bước làm hỏng gửi Request;
  hàng việc cold start; lộ dữ liệu khi chấm trước guard; gate audit không làm được với mapper). Đừng bỏ vòng kiểm sau sửa.
- **Reviewer dựng lỗi trên luồng không còn tồn tại** (30/11, review đợt 6 — KPI-2 "Request nhóm nhiều bước NEED" trong khi `planNeedSteps` chỉ
  tạo một bước; comment và vòng lặp cũ đánh lừa). Mỗi phát hiện nặng phải lần tới code sinh điều kiện và gắn nhãn hiện tại / dữ liệu cũ / lý thuyết trước
  khi đưa Owner.
- Ghép hai đợt song song: mỗi SPEC có bảng "file đụng đợt kia" + luật "chỉ thêm dòng, bên vào sau xử lý".

## 7. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 29–30/11. Trả lời tiếng Việt, làm Skill Preflight trước khi hành động (bảng skill ở
> `D:/FPT/FALL2026/CLAUDE.md` và Docs `rules/skill-workflow.md`). Đọc trước: BE `docs/reviews/coordinator-2026-11-30/HANDOFF-CHAT.md` trên `origin/dev`
> (nếu chưa merge thì nhánh `origin/docs/coordinator-handoff-2026-11-30`), rồi memory `MEMORY.md` (mọi `feedback_*`, `project_coordinator_2026_11_29`),
> rồi SPEC/PLAN đợt 5 (`docs/reviews/redesign-w5-ai-2026-11-29/`) và đợt 6 rút gọn (`docs/reviews/redesign-w6-2026-11-29/`) trên
> `origin/dev`. Kiểm lại bằng git: `origin/dev`, `origin/main`, `feat/redesign-w5a` (Codex, đợt 5 BE), `feat/redesign-w6l`
> (Neon, đợt 6 rút gọn), PR đang mở. Báo cáo của Codex ở `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`, của Neon ở `NOTE MD/logs.txt`. Việc đầu tiên: review,
> audit, verify thật kỹ code qua đêm của hai nhánh (kiến trúc, codebase, flow và nghiệp vụ thực tế, không fake/hard-code; CI so từng test + thông điệp với
> nền — handoff 29/11 §5), lập danh sách sửa, rồi giao Bảo (handoff mục 3.2) và gộp (mục 3.3). Mở đầu bằng việc xác nhận đã đọc xong và tóm tắt trạng thái
> trong 5 dòng.
