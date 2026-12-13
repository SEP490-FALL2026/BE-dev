# HANDOFF 2 — chat điều phối 13/12/2026 (tối) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ [`DECISIONS.md`](DECISIONS.md) (D13-1 → D13-78) ⟹ [`HANDOFF-CHAT.md`](HANDOFF-CHAT.md) (§1 cách làm) ⟹
> [`../../backlog/TONG-HOP-VIEC.md`](../../backlog/TONG-HOP-VIEC.md) ⟹ memory `MEMORY.md` (mục `project_coordinator_2026_12_13b`). Worktree điều phối
> `D:/FPT/FALL2026/Code/coord-1204`, nhánh **`docs/coordinator-2026-12-13d`** (chưa push lúc viết — xem §4).

## 1. Cách làm (Owner, hiện hành — bổ sung HANDOFF-CHAT §1)

- Tiếng Việt; Skill Preflight; **không tự quyết** lựa chọn nào — verify code/DB rồi hỏi Owner (AskUserQuestion, có khuyến nghị); ghi `DECISIONS.md`.
- Điều phối không code; **tự review** PR code (đọc diff thật, đối chiếu SPEC/QĐ, kiểm VPS chỉ đọc, CI commit cuối) rồi merge khi Owner đã cho phép điều kiện "nếu ổn thì merge".
- **Review code từ Đợt 1 trở đi:** thêm bước tự chạy lại 3–5 đột biến (MUT) ngẫu nhiên trên tệp tiền/quyền/thu hồi trong worktree tách riêng (luật `feedback-mutation-and-spec-examples`)
  — chưa làm với A1/A2 (Owner đã được báo).
- **EGM** (CLAUDE.md): reviewer `egm:*` gọi trực tiếp, `model: "sonnet"`, từng gói một; Owner 13/12 chọn **EGM đầy đủ** cho Đợt 2, Đợt 1b; **EGM gọn** cho Đợt 1 1.5 (⟹ 1.6).
  Báo cáo ở `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/<gói>/`. Giới hạn 5 giờ của Sonnet từng làm 3 reviewer dừng — tiếp bằng `SendMessage` tới agent cũ.
- Push/PR: bộ phân loại auto mode hay chặn `git push` + `gh pr create` ⟹ để lệnh đó là lệnh cuối của lượt cho Owner duyệt.

## 2. Trạng thái (13/12/2026 tối)

| Gói                                   | Nơi                         | Bản                      | Review                                                                       | Bước kế                                                                                                                                                                                                   |
| ------------------------------------- | --------------------------- | ------------------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dọn code **A1**                       | PR #202                     | —                        | Điều phối duyệt (`REVIEW-A1.md`)                                             | **Đã merge** `dev`                                                                                                                                                                                        |
| Dọn code **A2** (8 migration)         | PR #205                     | —                        | Điều phối duyệt (`REVIEW-A2.md`), VPS kiểm trước merge                       | **Đã merge** `dev` 13/12 10:26 UTC                                                                                                                                                                        |
| Dọn code **pha B** (DROP 30 cột)      | `PROMPT-NEON-PHA-B.md`      | SPEC 3.1                 | EGM đầy đủ + gọn                                                             | Chờ Owner merge `dev` → `main` (A1 lên VPS) + thêm 8 tên migration A2 vào `merged-migrations.txt`; giao Neon câu "A1 đã deploy VPS và A2 đã merge dev"; kiểm VPS chỉ đọc trước merge B (pg_proc 3 hàm §F) |
| **Đợt 1** số liệu                     | `d1-so-lieu-2026-12-12/`    | SPEC/PLAN/PROMPT **1.6** | EGM đầy đủ (1.2) + gọn (1.3) + review điều phối + EGM gọn 1.5 ⟹ 1.6 (xem §3) | Code ngay được (Owner/Bảo); **merge sau pha B** (gate `migration-order`)                                                                                                                                  |
| **Đợt 1b** BM-10 + sàn                | `d1b-bm10-fb07-2026-12-13/` | 1.3                      | EGM đầy đủ 5 stage (13/12)                                                   | Code sau Đợt 1 merge; merge trước Đợt 2                                                                                                                                                                   |
| **Đợt 2** thu hồi                     | `d2-thu-hoi-2026-12-13/`    | 0.4                      | EGM đầy đủ 5 stage (13/12)                                                   | Code sau Đợt 1 merge; merge sau Đợt 1b                                                                                                                                                                    |
| **Đợt 3** luật Request, danh mục, gói | —                           | —                        | —                                                                            | Owner tự tìm luật, chốt Q trước khi viết SPEC (`TONG-HOP-VIEC.md` Đ3)                                                                                                                                     |

Thứ tự merge bắt buộc theo tên migration: **A2 → B → Đợt 1 (`…3000`) → Đợt 1b (`…4000`) → Đợt 2 (`…5000`–`…5300`)**. `main` = `2fd0c5cd9` (08/12) lúc viết.

## 3. EGM gọn Đợt 1 bản 1.5 ⟹ bản 1.6

Báo cáo: `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1-1.5/compact_review_report.md` (3 reviewer Sonnet: readiness, design, codebase).

- **2 Blocker ở migration `…3000`** (đã sửa trong 1.6): trigger `access_request_renewals_immutable` chặn cập nhật hạn gia hạn ⟹ tắt/bật trigger, chỉ dòng
  `successor_assignment_id IS NULL`; tiền năm 2027 của dòng nhóm vướng CHECK `amount_minor > 0` + trigger `access_request_line_amounts_no_change` ⟹ tắt trigger, **xóa** dòng (D13-72).
- Owner chọn D13-72 → D13-78: loại ghế `is_machine_account` (D13-73); 13 Request lâu dài đã xong giữ nguyên, ghi giới hạn + VD-7f (D13-74); seed `termMonths: null` thành
  "tới 31/12" (D13-75); năm cố định 2026 + chặn `P0001` (D13-76); cấp vắt năm giữ số tháng định giá lúc gửi — hàm `termRunWithFlagOf` (D13-77); bộ mặc định kỹ thuật (D13-78).
- Thêm VD-7f, 19e, 19f, 28e, 28f, 45u; MUT-20/21 do VD-45u giết. Kiểm điều kiện bắt đầu §8 đòi `git show` thành công. PLAN 1.6 có danh sách tệp theo task T1–T9.
- Nhánh điều phối: commit `568140272` (Đợt 1 1.6 + D13-72 → D13-78).

## 4. Việc của chat sau (thứ tự)

1. Push nhánh `docs/coordinator-2026-12-13d` (commit: Đợt 2 0.4, REVIEW-A2, Đợt 1b 1.3, Đợt 1 1.6, D13-63 → D13-78, handoff này; `git fetch` + `git rebase origin/dev` trước push vì A2 #205 merge sau điểm tách nhánh) + PR vào `dev` (Owner cho phép lệnh push).
2. Khi Owner deploy (`dev` → `main`): kiểm VPS chỉ đọc theo SPEC dọn code §5 (pg_proc, 30 cột 0 dòng), giao Neon pha B; review PR B (đọc migration, so DDL-APPENDIX §E/§F), merge;
   pha B dọn 2 Nit của REVIEW-A2.
3. Đợt 1: Owner/Bảo code từ prompt 1.6 (câu "A1 đã merge dev"); review PR (đọc diff + tự chạy 3–5 đột biến), merge sau B. Trước deploy Đợt 1: báo Owner/IT 44 quyền K2 trên VPS
   nhận hạn 31/12/2026.
4. Đợt 1b, Đợt 2: giao sau Đợt 1 merge; review, merge theo thứ tự.
5. Sau mỗi merge: tài liệu API cho FE (`Docs/Figma UI-UX/API-Integration/changes/`) — A1 (route X-4 404, bỏ `debt`, `loginEmail`), A2 (không đổi API), Đợt 1 (`moneyBack`, `grantStage`,
   `pendingCarriedOver`, route đối chiếu, `termUntilYearEnd`, `ceilingWarning`), Đợt 1b (breaking `formAttachmentId`, `form-check`, `formLines`, `warnings`), Đợt 2 (xem PLAN 0.4 "Sau merge").
6. Docs đợt Đ8: QĐ mới D12-1 → D12-42, D13-1 → D13-78 vào `Docs/Decisions/project-decisions.md`; BRD; ERD sau A2/B.
7. Câu Owner còn treo: FB-10 (quá hạn nộp đề xuất), D12-26 (`VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE`), Đợt 3.

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 13/12 tối. Trả lời tiếng Việt, Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/CLAUDE.md`
> (EGM: reviewer Sonnet, từng gói một). Đọc trước: BE `docs/reviews/coordinator/2026-12-13/HANDOFF-CHAT-2.md` trong worktree `D:/FPT/FALL2026/Code/coord-1204`
> (nhánh `docs/coordinator-2026-12-13d`; nếu đã merge thì đọc trên `origin/dev`), rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`. Kiểm bằng git/gh: PR mở, `origin/main`
> (A1/A2 đã deploy chưa), nhánh `feat/*` / `chore/*` của Neon/Bảo, `D:/FPT/FALL2026/NOTE MD/logs.txt`, Docs `git status`. Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code
> (đọc diff thật, đối chiếu SPEC/QĐ, kiểm VPS chỉ đọc, tự chạy 3–5 đột biến cho tiền/quyền/thu hồi), merge khi Owner cho phép; **không code**; **không tự quyết lựa chọn nào** —
> verify rồi hỏi Owner; hỏi trước khi push. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §4 theo thứ tự.
