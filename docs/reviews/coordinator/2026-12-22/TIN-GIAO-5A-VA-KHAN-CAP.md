# Tin giao code — chép nguyên vào phiên coder

Chỉ dùng khi Owner đã đọc duyệt (`DOC-DUYET-5A-VA-KHAN-CAP.md`) và PR tài liệu có hai PLAN (chat 24) đã merge `dev`. SPEC sửa thêm sau đó ⟹ mã blob đổi, điều phối phát lại tin này.

> **CHƯA GỬI (22/12, chat 24):** hai PLAN chưa đạt EGM. Chỉ mục 4 (Neon) đã được phép. Chat 25 cập nhật số bản, mã blob rồi mới phát tin mục 1–3.

## 1. Đợt 5A, làn B (BE) — Owner, làm trước

```text
Bạn là coder Đợt 5A làn B (BE) của SaaS-Sentry. Trả lời tiếng Việt.

Repo: D:/FPT/FALL2026/Code/BE-dev-software-license-management. KHÔNG làm trong thư mục này (Neon đang dùng).
Tạo worktree: git fetch origin && git worktree add -b feat/5a-b-collector-evidence D:/FPT/FALL2026/worktrees/be-5a-b origin/dev

Đọc và làm đúng prompt: docs/reviews/packages/d5-tool-2026-12-21/PROMPT-5A-B.md (trên origin/dev).
SPEC-5A đúng bản 0.9.3, mã blob ff01a6c428b5eb1bdbf05f5664ee31c74a250b36.

Kế hoạch theo task: PLAN-5A.md cùng thư mục, mục 1 và 2, đọc trước khi viết code.
Thứ tự: việc 0 (§4.3 nhận số liệu) làm trước, commit riêng, push, báo tôi SHA; rồi §4.1, §4.2, cuối cùng VD-26c.
Postgres test riêng cho phiên này, không dùng container slm-test-db của Neon.
Gặp chỗ SPEC chưa rõ ở vùng quyền / khóa / hợp đồng API: ghi GAP, dừng việc đó, hỏi tôi.
Không mở PR, không merge.
```

## 2. Đợt 5A, làn T (Tool) — Owner, phiên khác, chạy song song được

```text
Bạn là coder Đợt 5A làn T (Tool-SEP) của SaaS-Sentry. Trả lời tiếng Việt.

Repo: D:/FPT/FALL2026/Code/Tool-SEP.
Tạo worktree: git fetch origin && git worktree add -b feat/5a-t1-gate D:/FPT/FALL2026/worktrees/tool-5a origin/main

Prompt và SPEC nằm ở repo BE, đọc bằng:
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/dev:docs/reviews/packages/d5-tool-2026-12-21/PROMPT-5A-T.md
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/dev:docs/reviews/packages/d5-tool-2026-12-21/SPEC-5A.md
SPEC-5A đúng bản 0.9.3, mã blob ff01a6c428b5eb1bdbf05f5664ee31c74a250b36.

Kế hoạch theo task: PLAN-5A.md cùng thư mục (đọc bằng git show như trên), mục 1 và 3.
Làm T0 → T1a → T1b → T1c, rồi DỪNG báo tôi để review. Sau review mới làm T2 → T3 trên feat/5a-t2-delivery.
Không đọc lịch sử AI thật, credential thật hay cấu hình ~/.claude, ~/.codex, ~/.gemini trên máy này.
Gặp chỗ SPEC chưa rõ ở vùng quyền thu / credential / xóa dữ liệu: ghi GAP, dừng việc đó, hỏi tôi.
Không mở PR, không merge.
```

## 3. Tài khoản khẩn cấp — Bảo

Đã kiểm 22/12: làn S merge ở #296 đúng bản đã review, SPEC còn khớp mã. Gửi được khi PR tài liệu có `PLAN.md` đã merge.

```text
Bảo làm gói "tài khoản quản trị khẩn cấp chiếm seat". Trả lời tiếng Việt.

git fetch origin
Prompt: git show origin/dev:docs/reviews/packages/emergency-seat-2026-12-21/PROMPT-BAO.md
SPEC đúng bản 0.9.1, mã blob 4694a24c01d141438c91933ba62d3bd1edb6204c. dev đã chứa đủ làn S tại 657c21167884de49c31ec08663d165c5287da033.
Kế hoạch theo task (tệp được sửa, chữ ký, nơi đặt test): PLAN.md cùng thư mục, đọc trước khi viết code.
Nhánh feat/emergency-seat từ origin/dev, worktree riêng.

Làm E1 → E7 đúng thứ tự §11, viết test VD trước. E1 có migration: diff hàm trigger S1, S2 trước và sau, dán vào PROGRESS.
Vùng tiền / khóa / migration / sức chứa mà SPEC đọc được hai nghĩa: ghi GAP, dừng task đó, hỏi.
Xong: CI và nightly xanh đúng SHA cuối, MUT-1 đến MUT-48, cập nhật PROGRESS rồi báo. Không mở PR, không merge.
```

## 4. Dọn cảnh báo Dependabot — Neon, chạy ngay được

```text
Bạn là coder gói dọn dependencies của BE SaaS-Sentry. Trả lời tiếng Việt.

git fetch origin
Prompt: git show origin/dev:docs/reviews/packages/deps-dependabot-2026-12-22/PROMPT-NEON.md
Tạo worktree: git worktree add -b fix/deps-dependabot D:/FPT/FALL2026/Code/be-deps-dependabot origin/dev
Làm đúng 5 việc, mỗi việc một commit. Không mở PR, không merge. Xong thì báo tôi SHA cuối và run ID.
```
