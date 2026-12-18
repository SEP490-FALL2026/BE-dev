# HANDOFF — chat điều phối 03–04/12/2026 (lượt 4) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ `../2026-12-03d/DECISIONS.md` (mọi quyết định Owner 03/12 tối – 04/12, gồm Tool-vendor v2) ⟹
> `../2026-12-03c/DECISIONS.md` ⟹ `../../audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md` ⟹ memory `MEMORY.md` (mọi `feedback_*`).
> Worktree điều phối: `D:/FPT/FALL2026/Code/coord-1204`. Demo hội đồng **07/12/2026 (thứ Hai)**.

## 1. Cách làm (không đổi)

- Coder: Neon / Codex / Claude Code Sonnet (Owner dán prompt) và Bảo. Claude chỉ SPEC/PLAN, review (1 Opus/gói; Fable khi luật tiền + chữ ký + quyền), verify, mở PR khi CI xanh,
  mô tả API, đồng bộ tài liệu. Mọi SPEC/PLAN/prompt qua 1 review Opus trước khi giao; phát hiện Critical/Important tự kiểm code trước khi báo Owner.
- Không chạy test local; CI GitHub. Không push `dev`/`main`; Owner merge. **CI trên `main` tự chạy job "Deploy to VPS"** (deploy = merge `dev` ⟹ `main`).
- PR tài liệu: tách nhánh mới từ `origin/dev` mỗi lần (squash ⟹ nhánh cũ xung đột). Commit đẩy **sau** khi PR đã merge sẽ bị sót (#150 → #153).
- Gói lớn giao **một chat điều phối + subagent song song** (Owner 03/12), không 4 prompt lane rời. Phối hợp chat khác qua `ListAgents` + `SendMessage` (chat khác cần Owner gõ
  trực tiếp khi là phê duyệt — lời chuyển của điều phối không thay được).
- Không lộ IP VPS / tên file key (luật tuyệt đối). SSH đọc VPS bị hệ thống quyền chặn — nhờ Owner.
- Câu hỏi Owner: dùng `AskUserQuestion`, mỗi câu tự giải thích đủ, có phương án + khuyến nghị (Owner muốn "show ra tui chọn chứ không phải để tui đọc").

## 2. Trạng thái (04/12 sáng)

| Gói                                                                                | Trạng thái                                                                                                                                                                                                               | Ghi chú                                                                                                |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| #151 AI span guards + cổng eval (Codex)                                            | merged, **deployed**                                                                                                                                                                                                     | App demo AI Modal v8 từ `d3f6db1` (= AI `main` `b695749`, PR AI #7); 17/17 hóa đơn mẫu live đạt cổng   |
| #152 ngân sách gọn (B1 dự phòng nhập số, A trần 20 %, C rà soát kho + việc kho IT) | merged, deployed                                                                                                                                                                                                         | Review toàn gói 0 Critical; I-1 `POL-MF4` sửa trong v2 L4-T4                                           |
| #157 bằng chứng IT bắt buộc tệp (Bảo)                                              | merged                                                                                                                                                                                                                   | CI 8/8; nightly flows 7 ca đỏ cũ                                                                       |
| #158 rà soát ngân sách v2 (R1–R5 + R-3 OTP)                                        | merged                                                                                                                                                                                                                   | Review Fable 0 C/I; audit sau merge 0 C/I (`packages/budget-review-v2-2026-12-03/AUDIT-POST-MERGE.md`) |
| #160 đổi gói (plan-switch, Neon Đợt 1 + Bảo Đợt 2)                                 | merged                                                                                                                                                                                                                   | Review vòng 3 0 C/I; R3-M1 ⟹ lượt 2                                                                    |
| #162 `dev` ⟹ `main` (`39be2d8d5`)                                                  | **deployed** — run `47254388043` 8/8 + Build & Push + Deploy over SSH xanh                                                                                                                                               | VPS chạy #157/#158/#160; dữ liệu demo mới chỉ có sau `seed:reset`                                      |
| `fix/invoice-r2` (Codex: I-2, M-1…M-4, OTP hóa đơn như R-3)                        | nhánh, CI 8/8, **chưa PR**                                                                                                                                                                                               | Đo hóa đơn thật: 6 `verifiedWrong` (2 đơn giá, 4 nhãn thuế) — xem §3.3                                 |
| Tài liệu API FE (Docs repo)                                                        | bản `main` `b658d81b7` đã push (2 lượt Opus review). Lượt #157/#158 xong: BE `0b8cbe79c`, 491 → 503 op (+12, đổi 52), test 71/71, `--check` sạch; Docs commit `e99774b`, `1d94a0d`, `d71f1a7` **chưa push, chưa review** | §3.2                                                                                                   |

## 3. Việc của chat sau (thứ tự)

1. **Deploy:** xong (§2). `.env.app` VPS đã có `MAIL_ALLOWED_RECIPIENTS` (FIN + IT), `SEED_DEMO_FINANCE_EMAIL`, `SEED_DEMO_IT_EMAIL` — lần deploy 03/12 đỏ vì thiếu biến này.
   Lần deploy sau: merge `dev` ⟹ `main` sau khi CI `dev` xanh.
2. **Tài liệu API:** lượt #157/#158 đã commit (chưa push). Trang chung mới: `flows/provisioning-evidence-files.md` (tệp bằng chứng IT, viết lại), `flows/confirmation-code-otp.md` (OTP email,
   có mục khác biệt với OTP ký hóa đơn). Phần viết tay do 3 subagent viết, agent chính chỉ đọc mẫu ⟹ **1 Opus review** (theo 6 tiêu chí Owner, như `changes/REVIEW-2026-12-04-*.md`) ⟹
   Sonnet sửa ⟹ Owner push. Việc kèm: bảng revision README nay phải ghi #157/#158/#160 **đã deploy** (`main` `39be2d8d5`); thêm lượt đổi gói #160; `fix/invoice-r2` khi merge.
   Agent ghi "chưa xác minh": bản `APPROVED` trước #158 có cần ban hành lại không; đọc tệp theo `ownerKind`; `outOfProcessCaseClose` bỏ `.min(1)`; vài hàng audit giữ `file:line` cũ;
   BE còn "Only Finance closes a month" trong mô tả OpenAPI ⟹ thêm vào INPUT-BACKLOG lượt 2.
3. **AI hóa đơn (`fix/invoice-r2`):** review `audits/pre-demo-audit-2026-12-03/REVIEW-CODE-invoice-r2-opus.md` (C-1 Critical đơn giá `VERIFIED` sai từ `2 x Masala chai 80.00`; I-1; M-1…M-3;
   nhãn thuế chỉ hiển thị). **Owner 04/12 = A cả 4 câu:** sửa C-1 ngay; được gửi file mẫu công khai lên **app dev** (loại file có dữ liệu cá nhân); nhãn thuế chỉ chuẩn hóa dấu câu,
   `incl.` ghi giới hạn; sửa I-1, `pcs.` ⟹ backlog. Prompt **`audits/pre-demo-audit-2026-12-03/PROMPT-codex-ai-invoice-r3.md`** (chưa review riêng — các sửa là đề xuất của review) ⟹ **Owner đã gửi Codex 04/12** ⟹ khi Codex báo (log mục "LƯỢT 3"): review diff C-1/I-1/M-1/M-2, chấm lại, CI ⟹ PR BE `fix/invoice-r2` + PR AI `feat/inv-r2` (công cụ đo). Prompt AI đổi ⟹ cổng 2 lượt + Owner duyệt.
4. **Chốt 3 gói (Owner 04/12):**
   - **Tool-vendor/MF-5 v2:** Owner chọn **làm đủ SPEC 2.0 trước demo** (~54,5 giờ PLAN + #6/#7/#10/#11a chưa ước) nhưng **hỏi đáp từng phần trước** rồi SPEC 2.1. Đã trả lời
     (DECISIONS 03d): Q-T2, Q-2', Q-1, Q-7, Q-6, Q-B08, Phần C, Q-9, Q-5, Q-8 = A. Còn hỏi: #6 `RE_EXECUTION`, #10 tạm dừng khuyến nghị khi nghỉ dài, #11a checklist usage, phần MF-5
     của #7, Q-3, Q-4, Phần E (Tool) + F (seed). Ước giờ cạnh từng việc. Nêu rủi ro lịch: gói chặn lượt 2.
   - **Hóa đơn từng kỳ + cấu hình kho K2/K4:** rà trọn đường từng kỳ → nộp hóa đơn đúng thuê bao; câu "tác vụ IT mỗi kỳ" (khuyến nghị sau demo).
   - **Gói flow phụ:** rà lại cần gì, bỏ gì theo nghiệp vụ mới; thiết kế + cập nhật toàn bộ tài liệu; **code sau demo**. Đầu vào: `coordinator/2026-12-03/SBF-REMAINING.md`, các mục
     "sau demo" ở INPUT-BACKLOG, câu mở lại `QĐ-118b` (route danh sách lịch sử gọi AI — khuyến nghị sau demo).
5. **Gói làm lại seed gọn (Owner 04/12):** sau các gói trên. Bảng "kịch bản demo" (bước MF-1…MF-5 + luồng rà soát ⟹ màn, ai đăng nhập, dữ liệu trạng thái nào) ⟹ Owner duyệt ⟹ sửa
   seed: chỉ dữ liệu cần cho demo, xóa bớt; luật 2–3 bản ghi/trạng thái, reseed luôn được, ngày tương đối, giữ 3 bẫy TC-2.
6. **Lượt 2 rà soát trước demo** trên seed mới: `audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md` + audit sâu đường demo + test luồng ban đêm xanh hết + gọi API thật trên VPS.
7. **Đồng bộ tài liệu nghiệp vụ:** QĐ-121+ cho mọi quyết định 03–04/12 (ngân sách gọn, v2 `QĐ-122a…e` theo `packages/budget-review-v2-2026-12-03/DOCS-CHANGES.md`, bằng chứng IT,
   đổi gói `packages/plan-switch-2026-12-03/DOCS-CHANGES.md`, AI hóa đơn), BRD FR-5.15/17/18, sơ đồ MF-1/MF-4/SBF-11/SBF-20, ERD.
8. **06/12 deploy; 07/12 sáng `seed:reset`** ≥ 1 giờ trước thuyết trình (không seed tối Chủ nhật 06/12 — D0 lệch). Kiểm hộp thư FIN (Spam) — OTP gửi qua Resend.

## 4. Câu Owner đang mở

- Tool-vendor: các câu còn lại ở §3.4.
- Hóa đơn từng kỳ: tác vụ IT mỗi kỳ.
- Sau demo: R-1 `decider_role = FINANCE` (v2), D-7 `planSwitch` trên danh sách, `QĐ-118b` lịch sử gọi AI, câu `reason` dòng thời gian Request (sửa mô tả hay đổi hành vi).

## 5. Ghi nhớ vận hành

- Repo BE chính `BE-dev-software-license-management` đang checkout `fix/inv-span-guards` (đã merge) — chat nào làm trực tiếp ở đó nên `git checkout dev`; điều phối không tự đổi.
- Worktree còn: `coord-1204` (điều phối), `plan-switch` (đã merge — xóa được bằng `git worktree remove`), `brv2-*` (chat v2, đã merge — xóa được), `inv-r2` + `ai-inv-r2-tools` (Codex,
  còn dùng), `ai-inv-v4` (checkout AI `main` sạch để deploy).
- OTP: 10', chờ 60 s, 5 mã/giờ/việc, 20 mã/giờ/tài khoản (cửa sổ 1 giờ từ mã đầu), 5 lần sai; `seed:reset` dùng ≈ 9 mã Finance; không có API reset hạn mức.
- Resend ~100 mail/ngày (gói miễn phí); seed có thể gửi thật mail OTP — kiểm ở lượt 2.

## 6. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 03–04/12 lượt 4. Trả lời tiếng Việt, Skill Preflight trước khi hành động (bảng skill ở `D:/FPT/FALL2026/CLAUDE.md`).
> Đọc trước: BE `docs/reviews/coordinator/2026-12-04/HANDOFF-CHAT.md` (trên `origin/dev`; worktree `D:/FPT/FALL2026/Code/coord-1204`), rồi `docs/reviews/coordinator/2026-12-03d/DECISIONS.md`,
> `docs/reviews/audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md`, rồi memory `MEMORY.md` (mọi `feedback_*`). Kiểm bằng git/gh: `origin/dev`, `origin/main` + run CI/CD mới nhất trên `main`,
> nhánh `fix/invoice-r2` (BE) và `feat/inv-r2` (AI), repo Docs `main` (commit chưa push), `NOTE MD/logs-codex-ai-invoice-r2.txt`. Vai trò: **chỉ review/verify/audit code + SPEC/PLAN + đồng bộ
> tài liệu; code giao Codex/Sonnet/Neon/Bảo bằng prompt**; PR không chờ FE; câu hỏi Owner dùng AskUserQuestion có phương án + khuyến nghị. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 theo thứ tự.
