# HANDOFF — chat điều phối 13/12/2026 → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ [`DECISIONS.md`](DECISIONS.md) (D13-1 → D13-43) ⟹ [`../2026-12-12/DECISIONS.md`](../2026-12-12/DECISIONS.md) (D12) ⟹
> [`../../backlog/TONG-HOP-VIEC.md`](../../backlog/TONG-HOP-VIEC.md) ⟹ memory `MEMORY.md`. Worktree điều phối `D:/FPT/FALL2026/Code/coord-1204`, nhánh
> **`docs/coordinator-2026-12-13`** (PR **#201** mở, chờ Owner merge). Neon đọc SPEC trên đĩa của worktree này — **không đổi nhánh worktree** khi Neon còn đang làm.

## 1. Cách làm (Owner, hiện hành)

- Trả lời tiếng Việt; Skill Preflight; **không tự quyết** lựa chọn nào (kể cả kỹ thuật) — verify code/DB rồi hỏi Owner (AskUserQuestion, có khuyến nghị); ghi vào `DECISIONS.md` của ngày.
- Điều phối **không code**; viết SPEC/PLAN/PROMPT, tài liệu, kiểm DB VPS **chỉ đọc**; hỏi trước push/merge (push qua bộ phân loại cần Owner cho phép từng lệnh).
- **EGM** theo `D:/FPT/FALL2026/CLAUDE.md`: reviewer dùng `model: "sonnet"`; từng gói một; mặc định EGM gọn (3 reviewer cốt lõi, Stage 7 + 9); full 5 stage ⟹ đề xuất chạy reviewer
  ở Codex/Antigravity (Neon). Báo cáo EGM ở `D:/FPT/FALL2026/.dev/docs/egm-<ngày>/`.
- Prompt coder: **không** cho tự chọn phương án; điều SPEC chưa nói ⟹ "mục bỏ" + `D-n`; SPEC không còn chữ "hoặc" (memory `feedback-prompt-no-self-choice`, D13-26).
- Bài học 13/12: kiểm kê code chết phải grep cả mã dựng bằng template (`` `X.${y}` ``) và đối tượng DB phụ thuộc (CHECK, trigger, hàm, FK); `DROP COLUMN` tự xóa CHECK nhiều cột và **không**
  kiểm thân hàm plpgsql — luôn quét thân hàm trong `prisma/migrations/**`.

## 2. Trạng thái (13/12/2026 cuối ngày)

| Gói                                                  | Thư mục `docs/reviews/packages/`                    | Bản                  | Review                                          | Giao Neon khi                                       |
| ---------------------------------------------------- | --------------------------------------------------- | -------------------- | ----------------------------------------------- | --------------------------------------------------- |
| Dọn code **A1** (code, `@ignore` 30 cột)             | `don-code-2026-12-12/` `PROMPT-NEON-A1.md`          | SPEC 3.1             | EGM full 5 stage (2.0) + sửa                    | **Neon đang code** (nhánh `chore/don-code-a1`)      |
| Dọn code **A2** (14 bảng, giá trị enum, 8 migration) | cùng thư mục `PROMPT-NEON-A2.md`, `DDL-APPENDIX.md` | 3.1                  | EGM full (2.0) + EGM gọn (3.0) + sửa            | Owner ghi "A1 đã merge dev"                         |
| Dọn code **pha B** (xóa 30 cột)                      | `PROMPT-NEON-PHA-B.md`                              | 3.1                  | như A2                                          | "A1 đã deploy VPS và A2 đã merge dev" (D13-28)      |
| **Đợt 1** số liệu khớp (A, B, C, E, F)               | `d1-so-lieu-2026-12-12/`                            | SPEC/PLAN/PROMPT 1.4 | EGM full (1.2, Neon chạy) + EGM gọn (1.3) + sửa | "A1 đã merge dev" + lệnh kiểm SPEC §8               |
| **Đợt 1b** BM-10 + sàn đệm FB-07                     | `d1b-bm10-fb07-2026-12-13/`                         | 1.1                  | EGM gọn (1.0) + sửa                             | "Đợt 1 đã merge dev" + `git grep carriedOverRowsOf` |
| **Đợt 2** thu hồi                                    | `d2-thu-hoi-2026-12-13/`                            | SPEC/PLAN 0.1        | **chưa** review; còn O-1 → O-9 (§8 SPEC)        | sau Đợt 1                                           |

Nhánh `docs/coordinator-2026-12-13` có 10 commit tài liệu (PR #201). `origin/dev` = `24416dd7f` lúc viết. Docs repo không có commit điều phối mới.

## 3. Việc của chat sau (thứ tự)

1. Kiểm PR #201 (`gh pr view 201`), `D:/FPT/FALL2026/NOTE MD/logs.txt` (Neon A1 tới đâu), nhánh `origin/chore/don-code-a1`.
2. Khi Neon báo A1 xong: Owner review/verify ở chat khác (theo D12 handoff: review gói code do Owner làm) ⟹ merge ⟹ giao **Đợt 1** và **A2** (song song; nhánh merge sau rebase).
   Nhắc Owner câu bắt đầu đúng nguyên văn trong prompt.
3. **Trước merge A2 và B: kiểm VPS chỉ đọc** (SSH 13/12 hết thời gian chờ, chưa làm): 14 bảng còn 0 dòng; 0 dòng giá trị enum bị xóa; quét `pg_proc.prosrc` + `pg_trigger` tìm 30 tên cột chết
   (đã biết 3 hàm, DDL-APPENDIX §F); giá trị đã đặt của `SHARED_POOL_RESERVE_CAP_PERCENT` (Đợt 1 E); số 62.005.000 / 54.996.000 (Đợt 1 §3 B).
4. Cân nhắc một lượt EGM gọn (Neon/Codex) đọc lại Đợt 1 bản 1.4 và Đợt 1b bản 1.1 (bản sửa sau review, chưa ai đọc lại) — hỏi Owner.
5. **Đợt 2**: hỏi Owner O-1 → O-9 (SPEC `d2-thu-hoi-2026-12-13/SPEC.md` §8), viết PROMPT, EGM gọn.
6. Sau mỗi gói merge: tài liệu API cho FE (`Docs/Figma UI-UX/API-Integration/changes/`) — A1: route X-4 404, bỏ `debt`, bỏ `loginEmail`, bớt 4 tham số, bớt mã lỗi; Đợt 1: `moneyBack`,
   `grantStage`, `grantSummary`, `pendingCarriedOver`, route đối chiếu, `termUntilYearEnd`, `ceilingWarning`; Đợt 1b: `formAttachmentId` **breaking**, `form-check`, `formLines`, `warnings`.
   **Trước deploy A1**: FE xác nhận ngừng gửi `debt`/`loginEmail`, không gọi route X-4. **Trước deploy Đợt 1**: báo Owner/IT — quyền K1/K2 cũ không hạn hết hạn 31/12/2026.
7. Tài liệu Docs (Đợt 8): QĐ mới D12-1 → D12-42, D13-1 → D13-43 vào `Docs/Decisions/project-decisions.md`; sửa BRD FR-2.5, FR-8.2, QĐ-62j/121f/121l/104a/111as; ERD sau A2/B;
   BACKLOG: 12 hàm `TEST-ONLY` "chưa thấy bản chạy thật" (SPEC dọn code §3.2).

## 4. Câu hỏi Owner còn treo

| Mã              | Câu                                                                                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đợt 2 O-1 → O-9 | Mã thông báo nhắc quá hạn, migration hạn cho 6 tác vụ cũ, gắn việc thu máy với điều chuyển, route kế nhiệm, lý do thu hồi ở kho, đơn vị SLA, audit job tự nghỉ việc, QĐ, hạn 1 ngày thu máy |
| FB-10           | Quá hạn nộp đề xuất: Finance nộp thay rồi gửi Người duyệt chi, hay khóa                                                                                                                     |
| D12-26          | `VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE`: luật còn không                                                                                                                  |

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 13/12. Trả lời tiếng Việt, Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/CLAUDE.md`
> (EGM: reviewer Sonnet, từng gói một, mặc định EGM gọn). Đọc trước: BE `docs/reviews/coordinator/2026-12-13/HANDOFF-CHAT.md` trong worktree `D:/FPT/FALL2026/Code/coord-1204`
> (nhánh `docs/coordinator-2026-12-13`, PR #201 — nếu đã merge thì đọc trên `origin/dev`), rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`. Kiểm bằng git/gh: PR #201,
> nhánh `chore/don-code-a1` của Neon, `D:/FPT/FALL2026/NOTE MD/logs.txt`, Docs `git status`. Vai trò: SPEC/PLAN/PROMPT, tài liệu, kiểm DB VPS chỉ đọc; **không code**; **không tự quyết
> lựa chọn nào** — verify rồi hỏi Owner; review gói code do Owner làm ở chat khác; hỏi trước khi push/merge. Không đổi nhánh worktree `coord-1204` khi Neon còn đọc SPEC trên đó.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 theo thứ tự.
