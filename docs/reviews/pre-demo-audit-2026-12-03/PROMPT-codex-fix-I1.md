# Prompt Codex — sửa I-1 (cổng chấm eval hóa đơn) trên `fix/inv-span-guards`

> Phiên bản 1.0 — 03/12/2026. Căn cứ: `REVIEW-CODE-ai-inv-gate-opus.md` mục **I-1**. Owner dán nguyên khối dưới vào Codex.

---

Bạn sửa một lỗi nhỏ trong script dev của repo BE SaaS-Sentry (`D:/FPT/FALL2026/Code/BE-dev-software-license-management` hoặc worktree của nhánh). Trả lời tiếng Việt.

**Nhánh:** `fix/inv-span-guards` (tip hiện tại `1b107f24c`). `git fetch origin && git checkout fix/inv-span-guards && git pull --ff-only`. Không tạo nhánh khác, không merge `dev`.

**Lỗi (I-1):** `scripts/dev/score-invoice-eval.ts` — ca bị loại cả bài vì lệch locale (`droppedByLocale`) được map thành hóa đơn rỗng ⟹ không vào `verifiedWrong`, không vào `downgradedCorrect` ⟹ `gate.passed` vẫn `true`. Đã xảy ra thật (run1 cũ: `droppedByLocale: EV-11` mà cổng PASS).

**Việc (chỉ đúng hai thay đổi):**

1. Trong biểu thức `passed` (khoảng dòng 173–180) thêm điều kiện `droppedByLocale.length === 0`. Không đổi điều kiện nào khác, không thêm sàn độ phủ.
2. Trong `scripts/verify/score-invoice-eval.test.mjs` thêm **một** ca: đầu vào đủ 17 ca hợp lệ, đúng thuế, không sai, nhưng có đúng 1 ca bị `droppedByLocale` ⟹ assert `gate.passed === false`, `droppedByLocale.length === 1`, và exit code khác 0 (theo cách các ca hiện có trong file đang kiểm). Dựng dữ liệu theo đúng helper/fixture các ca hiện có dùng; không sửa ca cũ.

**LUẬT CỨNG**

- Không đổi file nào khác ngoài hai file trên (không đụng `src/`, `openapi.json`, prompt AI, fixture eval).
- Không nới/xóa test có sẵn.
- Không chạy full test local. Chỉ chạy: `pnpm test:scripts`, `pnpm lint`, `pnpm format:check` (nếu format lỗi: `pnpm prettier --write` đúng hai file).
- Commit 1 lần: `fix(invoice-eval): gate fails when a case is dropped by locale (I-1)`. Không ghi dòng attribution AI. Push `origin fix/inv-span-guards` (không force). Không push `dev`/`main`.
- Sau push: `gh workflow run ci.yml --ref fix/inv-span-guards` rồi chờ xong (`gh run watch`); báo run id + kết luận từng job.

**Báo cáo** vào `D:/FPT/FALL2026/NOTE MD/logs-codex-fix-I1.txt`: SHA mới, diff stat, output `pnpm test:scripts` (dòng tổng pass/fail), run id CI + kết quả.

Xong Phần 1 thì **dừng, chờ Owner báo "BE đã merge + deploy"** rồi mới làm Phần 2.

---

## Phần 2 — chỉ làm khi Owner báo PR `fix/inv-span-guards` đã merge vào `dev` và BE đã deploy

Owner đã quyết (03/12): **I-2 = chấp nhận cho demo** (không sửa R2), **không thêm sàn độ phủ**. Owner cho phép deploy app demo AI ở bước 2 dưới đây.

1. **Chấm lại trên SHA `dev`:** trong một worktree BE sạch ở `origin/dev` (ghi SHA): `pnpm install --frozen-lockfile`, `pnpm prisma:generate`, rồi chạy
   `scripts/dev/score-invoice-eval.ts` (như README §5a của AI) trên hai file
   `D:/FPT/FALL2026/Code/ai-inv-v4/eval/reports/2026-12-03-inv-v4-gate-run1.cases.jsonl` và `…-gate-run2.cases.jsonl`.
   Đạt = cả hai: `gate.passed === true`, `droppedByLocale = []`, `verifiedWrong = 0`, `downgradedCorrect = 0`. **Một file không đạt ⟹ dừng, không deploy, báo Owner.**
2. **Deploy app demo AI từ commit v4 `d3f6db1`** (KHÔNG từ AI `main` — `main` đang trỏ v3 đã trượt cổng):
   - `cd D:/FPT/FALL2026/Code/ai-inv-v4 && git fetch origin && git checkout --detach d3f6db1 && git status` (cây sạch).
   - `modal billing summary` (ghi trước).
   - `uv run modal deploy modal_app.py` — **không** đặt `AI_APP_NAME` (để trúng app demo `saas-sentry-ai`), **không** đặt `AI_DEMO_WARM`.
   - Gọi `/healthz` của app demo ⟹ phải thấy `inv-prompt-v4`. Gọi `/v1/warmup` một lần, rồi 1 hóa đơn mẫu bất kỳ trong eval (ghi HTTP status + thời gian).
   - `modal billing summary` (ghi sau). Vượt **$2** ⟹ dừng, báo.
3. Không sửa code, không commit ở Phần 2. Không in token/secret/URL có token ra log.

**Báo cáo Phần 2** nối vào cùng file log: SHA `dev` đã chấm, JSON rút gọn (`gate`, `droppedByLocale`, `verifiedWrong`, `downgradedCorrect`, `coverage.ratio`) của 2 file,
ID deployment Modal của app demo, kết quả `/healthz`, ca thử, chi phí trước/sau.
