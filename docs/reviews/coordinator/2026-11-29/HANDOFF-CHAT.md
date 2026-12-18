# HANDOFF — chat điều phối 28–29/11/2026 → chat điều phối sau

> Đọc file này trước, rồi: handoff [`coordinator-2026-11-28`](../2026-11-28/HANDOFF-CHAT.md) (§5 thứ tự việc toàn dự án, §6 đợt 8,
> §7 Prompt 4+6, §8 bài học — vẫn hiệu lực trừ chỗ file này ghi đè); memory `MEMORY.md` (mọi `feedback_*`, `project_coordinator_2026_11_28_pm`,
> `project_two_person_process`, `project_wave8_test_cleanup`); Docs `rules/skill-workflow.md`; đợt 4: `docs/reviews/redesign/w4-2026-11-25`
> (`SPEC.md`, `PLAN.md`, `CODE-PROMPT.md` LUẬT CỨNG, `FIX-W4-JOIN.md`, **`SPLIT-JOIN.md`**, `CODE-PROMPT-BAO-JOIN.md`, `PROGRESS-biz.md`,
> `PROGRESS-lane-b.md`, `OVERNIGHT-DECISIONS-biz.md`) trên `origin/feat/redesign-w4`.

## 1. Trạng thái (29/11 sáng)

| Việc                                        | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev`                                | **`15467bd4`** = … #101 hóa đơn `QĐ-118d` + #104 hotfix worker + **#105 file bằng chứng** (squash)                                                                                                                                                                                                                                                                                                         |
| `origin/main` / VPS                         | `94c84fc1` = release đợt 1–3 + Redis (#102) + hotfix worker #103, **CD `46117011180` thành công**. #105 **chưa** deploy                                                                                                                                                                                                                                                                                    |
| CI nền `dev`                                | [`46116992628`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628): 637 test đỏ / 108 file (nợ cũ). So **tên + thông điệp lỗi từng test** bằng script mục 5                                                                                                                                                                                                                               |
| **File bằng chứng (PR #105)**               | **Đã squash.** SPEC 1.4 + PLAN 1.2 ở `docs/reviews/packages/provisioning-evidence-2026-11-28`. Nợ nhỏ (không chặn): D-3 tên file `RevocationTaskFactory`, D-4 spec `CatalogApi` sai chỗ (`public/` 25/25), `now` còn optional 3 chỗ, alias hằng; OpenAPI `maxItems: 20` vs luật 3; `details` lỗi file không có `documentId`; ghi cắt truy cập K1 của người chưa xếp phòng có thể không ai làm được (nợ cũ) |
| **API description FE**                      | Docs repo `Figma UI-UX/API-Integration/`: bản #101 đã commit (`3809428`); bản **#105** (dev `15467bd4`) **đã commit Docs `main` `8448f3d`** (`--check` 474/474, test 52/52, review Opus độc lập đã áp) — **chưa push** (Owner push)                                                                                                                                                                        |
| **Đợt 4 — nền + FIX**                       | `feat/redesign-w4` **`4b5bc133`** = gộp làn N + B (`0c16570c`, CI = nền) + FIX-W4-JOIN vòng 1 + 2 (review Opus đạt; CI `46188547409` = nền, thông điệp giống) + `SPLIT-JOIN.md`, `CODE-PROMPT-BAO-JOIN.md`                                                                                                                                                                                                 |
| **Đợt 4 — gói nối giai đoạn 1 (ĐANG CHẠY)** | **Neon** `feat/redesign-w4-join-n` (worktree `Code/w4-join-n`): C-0 (6 nit) → C-SUBMIT (`POST /request-tickets`). **Codex** (thay Bảo) `feat/redesign-w4-join-b` (worktree `Code/w4-join-b`): C-NEED → C-SPEND. Báo cáo: Neon ⟹ `D:/FPT/FALL2026/NOTE MD/logs.txt`, Codex ⟹ `NOTE MD/logsCodex.txt`                                                                                                        |
| Worktree còn                                | repo chính `Code/BE-dev-software-license-management` (`dev`), `Code/w4-join` (điều phối gộp, nhánh local `w4-join-local`), `w4-join-n`, `w4-join-b`. Clone sạch cho API docs: scratchpad `be-dev-clean` (tạm). Đã gỡ: `BE-evidence`, `w4-fix`, `w4-gate`, `BE-coord`                                                                                                                                       |

## 2. Quyết định Owner 28–29/11 (chưa vào sổ QĐ — gom ở lượt tài liệu cuối)

| Mã           | Quyết định                                                                                                                                                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-EV1…Q-EV5  | File bằng chứng: áp cấp + thu hồi + cắt truy cập; ghi chú text vẫn bắt buộc, file tùy chọn; ≤ 3 file PNG/JPEG/WebP/PDF, cỡ `DOCUMENT_MAX_SIZE_MB`; xem/tải chỉ IT đang phụ trách + Super Admin; việc người chưa xếp phòng xong ⟹ chỉ Super Admin                  |
| D-10         | Lô trình: lý do dừng mới `REPLY_NOTE_REQUIRED` (migration M3)                                                                                                                                                                                                     |
| D-11         | Mục phiếu chờ xác nhận dự phòng **không** trừ cho **mục đứng sau cùng phiếu** (`QĐ-117k`(1)); nơi khác giữ `BR-MF1-06f`; màn ngân sách có thể tạm âm — chấp nhận                                                                                                  |
| D-2          | C-SPEND: không còn bước chi mở ⟹ `ALREADY_DECIDED` nếu quyết định mới nhất của chính người gọi trùng, còn lại `NO_SPEND_STEP`; `STEP_NOT_PENDING` ⟹ dò như trên, không thì `NOT_CHECKABLE`; mục hai bước chặn trước bằng `USE_BATCH`                              |
| Rút nhóm     | Trưởng phòng rút được **dòng** Request nhóm ở hàng đợi trình (`QĐ-116b`)                                                                                                                                                                                          |
| replyId      | Gửi lại Request một bước có ghi chú ⟹ `replyId` vào audit định tuyến (không phát `RESUBMITTED`)                                                                                                                                                                   |
| F-1          | Không đọc bảng module khác qua relation Prisma; gate `architecture-boundaries` mở rộng; 8 vi phạm cũ (identity-access, licensing) + 19 bộ lọc cũ = **nợ N-7** (khóa theo từng lần xuất hiện; Owner hỏi lại "chỉ là kiến trúc?" — đúng, không ảnh hưởng nghiệp vụ) |
| F-8          | Lỗi tiền có trước: Request bị C1 _Trả về_ thôi tính "đang chờ duyệt chi" (`QĐ-117k`(2)); hàng đợi + "Yêu cầu của tôi" hiện `NOT_SUBMITTED`                                                                                                                        |
| Xác nhận DP  | Route xác nhận dự phòng từng Request **từ chối** Request có lần _Trả về_ của C1 chưa trả lời ⟹ 422 `REPLY_NOTE_REQUIRED`, phải trình lại qua lô kèm ghi chú (§7.10)                                                                                               |
| Chia gói nối | Giai đoạn 1: Neon C-0 → C-SUBMIT ‖ Bảo/Codex C-NEED → C-SPEND; giai đoạn 2: Neon D-SEED ‖ Bảo/Codex **D-MOBILE** (gói test riêng — API mobile dùng chung web, test chỉ ghim lại); rồi D-DOCS, cổng D, PR                                                          |
| Đề xuất mở   | IT thấy tác vụ cấp gom theo phiếu (`ticketRef` trên danh sách tác vụ) — ngoài SPEC, Owner **chưa** trả lời                                                                                                                                                        |

## 3. Việc tiếp theo (thứ tự)

1. **Chờ báo cáo giai đoạn 1** (`logs.txt`, `logsCodex.txt` có nội dung mới). Kiểm CI từng nhánh bằng script mục 5 (tên + thông điệp), rồi review:
   Opus theo chiều (kiến trúc / nghiệp vụ + tiền + quyền / đối kháng săn test giả, hard-code). Lỗi ⟹ danh sách sửa từng người; sạch ⟹ gộp.
2. **Gộp giai đoạn 1** ở `Code/w4-join`: `git fetch`; `git checkout -B w4-join-local origin/feat/redesign-w4`; `merge --no-ff` `join-n` rồi `join-b`.
   Xung đột chủ ý (SPLIT-JOIN §3): dòng đăng ký controller/provider, `openapi.json`, `docs/generated/*`, số operation (`openapi-presentation.http-spec.ts`),
   số capability (`capability-graph.test.mjs`), thẻ README `requests`, một dòng import registry ⟹ giữ cả hai, sinh lại (`openapi:export`, `arch:graph`,
   `arch:routes`, `arch:capabilities --module requests`), quick check, push `feat/redesign-w4`, CI tay, phân loại, review sau gộp + đối kháng.
3. Sau gộp 1: nợ **N-1** (fixture phiếu bằng repo ⟹ gọi `POST /request-tickets` thật) giao cùng giai đoạn 2.
4. **Giai đoạn 2:** Neon D-SEED ‖ Codex/Bảo D-MOBILE (soạn prompt theo khuôn `CODE-PROMPT-BAO-JOIN.md`), gộp, rồi D-DOCS, cổng D (CI + review sâu +
   đối kháng), PR `feat/redesign-w4` → `dev`, Owner squash ⟹ API description đợt 4 (khuôn mục 4).
5. Deploy (Owner): `dev → main` gồm #105 + đợt 4 ⟹ CI tay ⟹ Backend CD `mode = deploy`; trước deploy chạy câu `SELECT` DELTA-W3-FINAL §5; sau deploy bỏ
   ghi chú "chưa deploy" ở API description (`changes/maintenance.md`).
6. Tiếp theo theo handoff 28/11 §5: spec đợt 5 phần 2 (AI), đợt 6, **đợt 8** (FIX-TEST 637 nợ + nợ N-1…N-7 + nợ PR #105), đợt 7, Prompt 4+6, lượt tài
   liệu cuối (QĐ-121+ gom mục 2 file này).

## 4. API description cho FE (Docs repo)

- Quy trình: `Figma UI-UX/API-Integration/changes/maintenance.md` (đoạn "Lần 29/11/2026"). Clone sạch đúng sha `dev`, `--compare` với
  `git show <sha cũ>:openapi.json` (khớp sha256 manifest), sinh lại, viết chú thích/glossary/changelog/flow/vai, `--check` exit 0,
  `API_DOCS_BE=<clone> node --test "tools/test/*.test.mjs"`, review Opus độc lập đối chiếu code, rồi **tự commit vào Docs `main`** (memory
  `feedback_docs_commit_main`; push chỉ khi Owner bảo).
- Bản #105: đã commit Docs `main` `8448f3d` (`changes/2026-11-29-provisioning-evidence.md`, `flows/provisioning-evidence-files.md`, annotations,
  glossary, `reactions.mjs`, `catalog/errors.md`, vai IT Admin / Super Admin, `mobile-api-map.md`); review Opus độc lập đã áp; Owner push.

## 5. Kiểm CI theo từng test (dùng ở mọi cổng)

Log nền: `gh run view 46116992628 --repo SEP490-FALL2026/BE-dev --log-failed > dev.log`. Tên test đỏ: `grep -oE "● .* › .*" | sed 's/\r//' | sort -u`,
so `comm -13` với nền ⟹ phải rỗng. Thông điệp lỗi: script Python so 4 dòng đầu sau mỗi `●` (bỏ uuid/timestamp) giữa hai log ⟹ phải 0 khác (cách này bắt lỗi
mới bị che trong test vốn đỏ). Agent hay ghi "CI xanh" cho run có integration đỏ — luôn tự kiểm.

## 6. Bài học 28–29/11 (thêm vào §8 handoff 28/11)

- **Review nhiều chiều độc lập** (kiến trúc / nghiệp vụ / đối kháng) bắt được thứ CI không bắt: đọc bảng module khác qua relation Prisma (gate chỉ quét
  raw SQL), lỗi tiền có từ trước (F-8), tham số mặc định che lỗi (F-8 my-requests), test chỉ khẳng định lại mock, gate có allow-list ẩn.
- **Review vòng 2 bắt buộc** sau mỗi lượt FIX: vòng 1 của Neon có 2/12 mục làm nửa vời; vòng 2 hết.
- **SPEC viết nhầm ca test** (K2 thay K1) ⟹ agent dừng đúng (D-1); sửa SPEC, không đổi luật. Trước khi giao spec: một Opus soát SPEC/PLAN với code thật
  (lần này bắt 4 blocker: trigger, kiểu audit, typecheck P1, test cũ phải đổi).
- **Chia hai người song song:** bảng sở hữu file + danh sách "chỉ đọc" + danh sách xung đột chủ ý điều phối xử lý ⟹ gộp làn N/B không xung đột.
- Folder rác tên lỗi font ở gốc Docs do app ghi `Microsoft/Spelling` — chỉ thư mục rỗng, đã xóa; gặp lại thì kiểm không có file rồi xóa.

## 7. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 28–29/11. Trả lời tiếng Việt, làm Skill Preflight trước khi hành động (bảng skill ở
> `D:/FPT/FALL2026/CLAUDE.md` và Docs `rules/skill-workflow.md`). Đọc trước: BE `docs/reviews/coordinator/2026-11-29/HANDOFF-CHAT.md` trên `origin/dev`
> (nếu chưa merge thì nhánh `origin/docs/coordinator-handoff-2026-11-29`), rồi memory `MEMORY.md` (mọi `feedback_*`, `project_coordinator_2026_11_28_pm`),
> rồi trên `origin/feat/redesign-w4`: `docs/reviews/redesign/w4-2026-11-25/SPLIT-JOIN.md`, `FIX-W4-JOIN.md`. Kiểm lại bằng git trước khi làm:
> `origin/dev`, `origin/feat/redesign-w4`, `feat/redesign-w4-join-n` (Neon: C-0 → C-SUBMIT), `feat/redesign-w4-join-b` (Codex: C-NEED → C-SPEND),
> PR đang mở. Báo cáo của Neon ở `D:/FPT/FALL2026/NOTE MD/logs.txt`, của Codex ở
> `NOTE MD/logsCodex.txt`. Việc đầu tiên: khi có báo cáo giai đoạn 1 thì review, audit, verify thật kỹ
> (kiến trúc, codebase, flow và nghiệp vụ thực tế, không fake/hard-code; CI so từng test + thông điệp với nền — handoff mục 5) và gộp theo handoff mục 3.
> Mở đầu bằng việc xác nhận đã đọc xong và tóm tắt trạng thái trong 5 dòng.
