# HANDOFF — chat điều phối 03/12/2026 (lượt 2) → chat điều phối sau

> Chat này bắt đầu 03/12/2026, kế thừa `../coordinator-2026-12-03/HANDOFF-CHAT.md` (thư mục `coordinator-2026-12-03b` do chat trước **đặt sẵn tên**; mọi
> review/prompt/quyết định của chat này nằm trong đó). Tất cả ở nhánh BE `origin/docs/coordinator-2026-12-03b` (**chưa PR vào `dev`**), worktree `D:/FPT/FALL2026/Code/coord-1204`.
> Đọc theo thứ tự: file này ⟹ `../coordinator-2026-12-03b/DECISIONS.md` ⟹ memory `MEMORY.md` (đã được dọn 03/12, 29 file).

## 1. Cách làm (không đổi)

- **Neon/Bảo code theo prompt; Claude chỉ SPEC/PLAN, review (1 Opus/gói, không fan-out), verify, mở PR khi CI xanh.** PR không chờ FE/Mobile — viết mô tả API kỹ (Docs
  `Figma UI-UX/API-Integration/`, theo `changes/maintenance.md`), commit Docs `main`, Owner push.
- Mỗi phát hiện Critical/Important: **tự kiểm code producer** trước khi báo Owner (nhãn hiện tại/dữ liệu cũ/lý thuyết).
- Không chạy test local; CI GitHub (`gh workflow run ci.yml --ref <nhánh>`).
- Bí mật: không bao giờ lộ IP VPS / tên file key, không đọc file key.

## 2. Trạng thái gói (03/12 tối)

| Gói                  | Nhánh                                                                                                             | Trạng thái                                                                                                                                                            | Việc tiếp                                                                                                                                                                                                                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR #133 hậu kiểm AI  | —                                                                                                                 | **merged** (`36f07b712`)                                                                                                                                              | —                                                                                                                                                                                                                                                                                                                       |
| PR #134 nhắc SLA cấp | `dev` `84282c356`                                                                                                 | merged chưa review ⟹ review bù xong (`REVIEW-CODE-pr134-opus.md`)                                                                                                     | —                                                                                                                                                                                                                                                                                                                       |
| Sửa sau merge #134   | `fix/grant-sla-followup` (Neon, 6 commit tới `cc7fc5317`)                                                         | Neon báo xong (`NOTE MD/logs-pr134.txt`), CI `46991313980` xanh trừ `seed-rerun`                                                                                      | **1 Opus review** — chú ý: I-1 thêm migration `20261217000000_requests_not_required_decided_at` **nới CHECK `access_request_steps_holder_check`** cho `NOT_REQUIRED` có `decided_at` (cân nhắc có cách không nới ràng buộc); `merged-migrations.txt` cập nhật tới `20261216000000`; M-6 guard SQL "chờ nhân viên" (D-1) |
| `fix/no-price-zero`  | HEAD `ab95451d5`                                                                                                  | review logic OK; đã thêm assert ca biên + sửa fixture `spendApprovalGet`; CI mới **`47018955160`** đang chạy lúc handoff                                              | xanh (trừ `seed-rerun` nợ giờ) ⟹ **mở PR vào `dev`** với mô tả API (mục "Sắp có" đã có ở Docs `9086745`)                                                                                                                                                                                                                |
| Hóa đơn một chạm     | `feat/invoice-one-touch` HEAD `4b2b9511e` (22 commit sửa sau `300e93609`); AI `feat/inv-prompt-v3` HEAD `5eea548` | Neon báo sửa lượt 1 xong (`NOTE MD/logs-invoice.txt`), CI `47014026688` **8/8 xanh**; D-9, D-10 mới                                                                   | **1 Opus review lượt 2** (brief mẫu ở §6) ⟹ sửa nếu cần ⟹ PR. Sau merge: Owner chạy eval AI v3 trên Modal + AI4 `modal deploy`; thêm `MAIL_ALLOWED_RECIPIENTS` vào `.env.app` **trước** deploy BE                                                                                                                       |
| F-1 tháng ranh giới  | `fix/f1-boundary-month` (Bảo, tới T11)                                                                            | chờ Bảo báo                                                                                                                                                           | review khi có báo cáo                                                                                                                                                                                                                                                                                                   |
| Bằng chứng IT có tệp | — (Bảo)                                                                                                           | chưa bắt đầu                                                                                                                                                          | —                                                                                                                                                                                                                                                                                                                       |
| Đổi gói (SPEC 2.1)   | —                                                                                                                 | **chỉ giao sau khi hóa đơn merge**; **phải sửa AC-18 trước** nếu Owner chốt Q-A1 = A (Người duyệt chi không gửi Request — code `dev` chặn `REQUEST_PARTY.INELIGIBLE`) | —                                                                                                                                                                                                                                                                                                                       |
| 2 gói cuối           | tool-vendor/MF-5 (Owner) + flow phụ (Bảo)                                                                         | flow phụ chưa có SPEC; bỏ nhắc/thu lời mời; việc #4 chờ Q-B01                                                                                                         | SPEC/PLAN flow phụ cho Bảo                                                                                                                                                                                                                                                                                              |
| Prompt 4+6           | —                                                                                                                 | sau mọi gói; chạy tuần tự theo flow trên ma trận ca                                                                                                                   | —                                                                                                                                                                                                                                                                                                                       |

Thứ tự merge: no-price-zero ⟹ grant-sla-followup ⟹ F-1 ⟹ bằng chứng IT ⟹ hóa đơn ⟹ đổi gói ⟹ tool-vendor/MF-5 + flow phụ ⟹ Prompt 4+6 ⟹ đồng bộ tài liệu QĐ-121+.
**Migration:** `grant-sla-followup` (`20261217…`) và hóa đơn (`20261221…`) — ai merge sau rebase, cập nhật `scripts/verify/merged-migrations.txt`.
**`seed-rerun.integration-spec.ts`** đỏ `EXCLUDED 20→22 / INACTIVE 5→3` trên nhiều nhánh = job MF-5 chạy sau 5 phút giữa test (nợ test theo giờ) — không chặn PR; xử lý ở Prompt 4+6.

## 3. Đã xong trong chat này

- Review code: PR #133 lượt 2, no-price-zero, hóa đơn lượt 1, review bù #134 ⟹ file `REVIEW-CODE-*.md` + prompt sửa `NEON-PROMPT-invoice-fix-r1.md`, `NEON-PROMPT-pr134-fix.md`.
- Mô tả API: Docs `9086745` (dev `84282c356`: #132 `NO_PROFILE`, #134 `GRANT_SLA_REMINDER`/`dueOn`; mục "Sắp có" NO_PRICE) — **Owner chưa push Docs**. Chưa viết: hóa đơn (chờ review lượt 2), grant-sla-followup (không đổi contract, kiểm lại).
- Memory dọn 51 ⟹ 29 file (backup `~/.claude/projects/d--FPT-FALL2026/memory-backup-2026-12-03/`).
- **Giai đoạn 0 — ma trận ca** `../case-matrix-2026-12-03/CASE-MATRIX-A.md` (MF-1, MF-4, 9 SBF: 146 happy / 341 exc) và `CASE-MATRIX-B.md` (MF-2, MF-3, MF-5, 13 SBF: 181 / 277; 15 ca TV2 đếm riêng), mỗi nửa 1 Opus viết + 1 Opus review. Mục tiêu Owner: **100 % happy, ≥ 90 % exception**. Còn thiếu đọc: `mainflows.md` toàn văn, EP-12, `giai-thich-kho-gia-han-chi-phi-ngan-sach.md`, AC gốc EP-02/08/14 ⟹ soát bù đầu Prompt 4+6.

## 4. Câu hỏi Owner CHƯA trả lời (đã giải thích kỹ kèm phương án ở chat 03/12 — hỏi lại, mỗi câu A/B)

Ảnh hưởng gói: **Q-A1** Người duyệt chi gửi Request (A cấm — sửa AC-18 SPEC đổi gói) · **Q-B01** thu máy PC khi điều chuyển (A bỏ việc #4, giữ `QĐ-115x`; B ra QĐ-121 sáu điểm) ·
**Q-B13** seed thiếu 3 hồ sơ bẫy TC-2 + ENG5 báo động giả (A thêm vào seed trong gói tool-vendor/MF-5 — **chưa tự kiểm ENG5**) · **Q-A4/A5** F-1 và flow phụ có kịp trước demo.
Luật: **Q-A3** ai rút Request chờ ở bước chi (A: không ai) · **Q-A6** tuần GH-2 = T2–CN múi giờ tổ chức · **Q-A7** IT chỉnh _Thời gian dùng_ case B (A theo `QĐ-116h` sửa code; B giữ API từ chối + QĐ mới — điều phối nghiêng B) ·
**Q-B05** ghi nghỉ việc ngày cuối quá khứ (A từ chối theo `QĐ-48a`(1)) · **Q-B07** khóa hộp thư riêng lẻ khi checklist K1 chưa xong (A **chặn**) · **Q-B09** hoạt động mới sau quyết Thu hồi (A giữ quyết định + báo) ·
**Q-B10** "mở thu hồi trước hạn" `QĐ-120n` (A = trước hạn hoàn tất, sau chặn) · **Q-B11** hai IT cùng hoàn tất (A một thành công, 409) · **Q-B15** kết thúc K1 người vẫn làm việc (A theo `QĐ-77l` tới hết kỳ).
Chỉ xác nhận: Q-A2, Q-6, Q-7, Q-9, Q-10. Để gói tool-vendor: Q-B04, Q-B08.
Chi tiết nguồn hai bên: mục "Câu hỏi Owner" + "Review độc lập" cuối hai file ma trận. Trả lời xong ⟹ ghi `DECISIONS.md`, cập nhật ma trận, sửa SPEC đổi gói, phạm vi flow phụ.

## 5. Việc của chat sau (thứ tự)

1. Kiểm CI `47018955160` (no-price-zero) ⟹ mở PR.
2. 1 Opus review hóa đơn lượt 2 (§6) và 1 Opus review `fix/grant-sla-followup` (đọc `NOTE MD/logs-pr134.txt`, diff `origin/dev...origin/fix/grant-sla-followup`, review cũ `REVIEW-CODE-pr134-opus.md`) — tự kiểm phát hiện ⟹ prompt sửa hoặc PR.
3. Hỏi Owner các câu §4 ⟹ ghi quyết định.
4. Mô tả API cho hóa đơn + grant-sla-followup khi merge.
5. SPEC/PLAN gói flow phụ cho Bảo (trừ SLA cấp đã làm ở #134, bỏ lời mời, việc #4 theo Q-B01).
6. Mở PR nhánh `docs/coordinator-2026-12-03b` vào `dev` (tài liệu điều phối + ma trận ca) khi Owner đồng ý.

## 6. Brief mẫu review hóa đơn lượt 2 (Owner dừng trước khi chạy — dùng lại)

Reviewer Opus độc lập, tự làm, không chạy test. Diff sửa `git diff 300e93609..origin/feat/invoice-one-touch` (BE, HEAD `4b2b9511e`) và `f60b30f..origin/feat/inv-prompt-v3` (AI, `5eea548`).
Nguồn: `REVIEW-CODE-invoice-one-touch-opus.md`, `NEON-PROMPT-invoice-fix-r1.md`, SPEC/PLAN 2.4, DECISIONS 03/12, báo cáo `NOTE MD/logs-invoice.txt` (lời khai). Kiểm: từng I-1…I-3, M-1…M-12 sửa thật
và đúng SPEC (I-1 truy đường production từ `WorkerModule`/timer — job chạy ở worker hay api, có chạy hai nơi không); D-9, D-10 (tier `finance` ↔ `operating-parameters`, config dependency-cruiser có bị nới
không); `setTimeout` dài và ném lỗi có chặn shutdown/làm sập worker không; test có bị nới; SHA-256 `samples.json` BE = AI; thứ tự migration với `20261217…` của `grant-sla-followup`; OTP vẫn an toàn;
thay đổi contract (hình `confirmation.by{…role}`). Đầu ra `REVIEW-CODE-invoice-r2-opus.md` (kết luận, bảng lượt 1 ⟹ trạng thái, phát hiện mới, contract).

## 7. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 03/12 lượt 2. Trả lời tiếng Việt, Skill Preflight trước khi hành động (bảng skill ở `D:/FPT/FALL2026/CLAUDE.md`).
> Đọc trước: BE `docs/reviews/coordinator-2026-12-03b/HANDOFF-CHAT.md` trên nhánh `origin/docs/coordinator-2026-12-03b` (worktree `D:/FPT/FALL2026/Code/coord-1204`; chưa vào `dev`),
> rồi `docs/reviews/coordinator-2026-12-03b/DECISIONS.md` cùng nhánh, rồi memory `MEMORY.md` (mọi `feedback_*`). Kiểm bằng git/gh: `origin/dev`, CI `47018955160` (no-price-zero),
> nhánh `feat/invoice-one-touch`, `fix/grant-sla-followup`, `fix/f1-boundary-month`. Vai trò: **chỉ review/verify/audit code + SPEC/PLAN + đồng bộ tài liệu; code giao Neon/Bảo bằng prompt**;
> PR không chờ FE. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §5 theo thứ tự: mở PR no-price-zero nếu CI xanh, chạy 2 review Opus (hóa đơn lượt 2, grant-sla-followup),
> và hỏi Owner các câu §4 (mỗi câu giải thích ngắn + phương án A/B).
