# HANDOFF 3 — chat điều phối 13–14/12/2026 → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ [`../2026-12-13/DECISIONS.md`](../2026-12-13/DECISIONS.md) (phần cuối: D13-79 → D13-82, **D14-1 → D14-13**) ⟹
> [`../../audits/bo-an-han-2026-12-14/IMPACT.md`](../../audits/bo-an-han-2026-12-14/IMPACT.md) ⟹ [`../../backlog/TONG-HOP-VIEC.md`](../../backlog/TONG-HOP-VIEC.md) ⟹
> memory `MEMORY.md` (mục `project_coordinator_2026_12_13c`). Cách làm chung: [`../2026-12-13/HANDOFF-CHAT-2.md`](../2026-12-13/HANDOFF-CHAT-2.md) §1 (vẫn đúng).

## 1. Cách làm (bổ sung)

- Tiếng Việt; Skill Preflight; **không tự quyết** — verify code/DB rồi hỏi Owner (AskUserQuestion, có khuyến nghị); ghi quyết định vào `DECISIONS.md`.
- Điều phối không code; review = đọc diff thật + đối chiếu SPEC/QĐ + **tự chạy 3–5 đột biến** tiền/quyền/thu hồi (trên máy: `git switch --detach <nhánh>` trong `coord-1204`,
  `pnpm prisma:generate`, `pnpm exec jest <spec>`, sửa tạm rồi hoàn tác; nhớ đột biến tương đương — đã gặp K-1 Đợt 1).
- Merge PR khi Owner đã cho phép ("review oke thì merge"); dùng `gh pr merge --squash`. Squash làm nhánh xếp chồng phải đặt lại: **không** force-push nhánh của coder
  (auto mode chặn) — tạo nhánh mới `<nhánh>-on-dev` và PR mới (tiền lệ #213 thay #212).
- Coder không có `NOTE MD/logs.txt` (Bảo) ⟹ dòng log nằm cuối `PROGRESS.md` của nhánh.
- Đột biến trên CI (`mut/*`) giữ nguyên như SPEC (Owner 14/12).
- Đỏ CI có sẵn theo ngày đã gặp 3 lần (`exchange-rate-sync`, `seed-rerun` hóa đơn kỳ, `seed-rerun` PDF `\r`): đều đã sửa; gặp đỏ mới ⟹ so run cùng code ở ngày khác trước khi đổ cho nhánh.

## 2. Trạng thái (14/12/2026 chiều)

| Gói                                    | Trạng thái                                                                                                                           | Bước kế                                                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dọn code A1 · A2 · pha B               | **Xong, đã deploy** `main` `c0cab601a` (VPS kiểm chỉ đọc: migration `…2000` chạy, 30 cột + `PaymentFrequency` mất, 4 CHECK có)       | —                                                                                                                                                    |
| Sửa CI (`ci-do` 1.0 → 1.2)             | **Xong** (#209, #217)                                                                                                                | —                                                                                                                                                    |
| **Đợt 1** số liệu (SPEC 1.7 + 1.8-fix) | **Merge `dev`** #219 `abb4e91da`, **chưa deploy** (D14-4: deploy cùng Đợt 1b + Đợt 2)                                                | Trước deploy: báo IT ~44 quyền `K2` trên VPS nhận hạn 31/12/2026 (đếm lại kèm `is_machine_account`)                                                  |
| **Đợt 1b** BM-10 + sàn (SPEC 1.4)      | Nấc 1 xong, điều phối duyệt (`d1-so-lieu-2026-12-12/REVIEW.md`); **Bảo đang làm nấc 2** (U6–U7) trên `feat/d1b-bm10-fb07` sau rebase | Review khi Bảo báo; nhắc thêm `SET LOCAL lock_timeout = '5s';` vào migration `20261231004000`; số route ghim 505 → 506 sau rebase (Đợt 1 thêm route) |
| **Đợt 2** thu hồi                      | **TẠM DỪNG** (D14-5) — SPEC 0.5 xây trên ân hạn                                                                                      | **Việc 1** dưới                                                                                                                                      |
| Đ3                                     | Chưa SPEC; D14-7: gỡ hẳn `REQUEST_OPEN_NEW_LIMIT`                                                                                    | Sau Đợt 2                                                                                                                                            |
| PR mở                                  | #220 (quyết định D14-4 → D14-13 + `IMPACT.md` + handoff này)                                                                         | Owner merge                                                                                                                                          |

`main` = `c0cab601a`; `dev` = `abb4e91da` (+ #220 khi merge). Thứ tự merge theo tên migration: Đợt 1b (`…4000`) ⟹ Đợt 2 (`…5000+`). Deploy một lần sau Đợt 2 (D14-4).

## 3. Việc của chat sau (thứ tự)

1. **Đợt 2 SPEC/PLAN/PROMPT 0.6** (D14-5, D14-8 → D14-11): gộp **gỡ hẳn ân hạn MF-2/MF-3** vào Đợt 2.
   - Hạn IT thu hồi = **chính ngày làm việc cuối / ngày hiệu lực** (quá ngày là trễ); bỏ `TRANSFER_GRACE_WORKING_DAYS`, `TRANSFER_GRACE_REMINDER_WORKING_DAYS`,
     `DEPARTURE_REVOCATION_WORKING_DAYS`; bỏ pha `IN_GRACE`, `graceEndsOn`/`graceReminderOn`, thông báo `TRANSFER_GRACE_*`, `SUPERSEDED` do nghỉ việc trong ân hạn (xem lại);
     **bỏ R-49** (`replacesAssignmentId`, `TransferGraceHoldContributions`, `provisioning-replacement`); bỏ lý do `TRANSFER_GRACE` ở escalation MF-5;
     bỏ `graceEndsOn` ở xem trước điều chuyển của Đợt 1 (tiền trả về vẫn tính từ ngày hiệu lực — không đổi).
   - **D14-12 (sửa 14/12):** ghost seat MF-5 giữ cơ chế ân hạn nhưng **mặc định `GHOST_SEAT_REVOCATION_GRACE_DAYS` = 0** (IT thu hồi ngay ngày trưởng phòng quyết):
     đổi mặc định + test khóa số + test dựa vào mặc định 7; nhớ kiểm `parameter_values` trên VPS có đặt giá trị riêng không.
   - Migration: kết thúc mọi điều chuyển đang `IN_GRACE` lúc deploy (mở tác vụ thu hồi, hạn = ngày deploy); xóa cột ân hạn / R-49 (chốt từng cột với Owner); Owner có thể
     reset dữ liệu VPS + chạy lại seed. Seed MF-3 (ENG1, ENG2, DES1 đang ân hạn) viết lại.
   - Giữ phần cũ của 0.5: hạn 4 nguồn trong `RevocationService.open`, nhắc quá hạn chung, job tự chuyển _đã nghỉ việc_, thu máy `PC` khi điều chuyển, SLA đơn vị `TASK`,
     route ứng viên kế nhiệm; **bỏ** FB-21/22 "hai ngày tách bạch" (nay một ngày). `TRANSFER` trong 4 nguồn: lý do mở ngay ngày hiệu lực, hạn = ngày hiệu lực.
   - Phạm vi lớn (`IMPACT.md` §2: ~106 tệp `src` nhắc `grace`, 43 tệp test) ⟹ đề xuất **chia hai nhánh** cho Owner (Neon) và Bảo với **dải tên migration riêng** và tệp không giao nhau;
     hỏi Owner trước khi chốt chia.
   - Luật cũ của gói: hiểu trước rồi mới viết (đi lại flow, hỏi từng điểm chưa rõ — vd. thông báo cho người bị thu hồi, Request đang chờ cấp của người chuyển phòng),
     bảng `VD-n` → test, `MUT-n`, mục bỏ `D-n`, không "hoặc" trong SPEC.
   - Xong ⟹ **EGM đầy đủ 5 stage** (Owner 14/12): reviewer `egm:*` gọi trực tiếp với `model: "sonnet"`, **một gói**, báo cáo `D:/FPT/FALL2026/.dev/docs/egm-2026-12-14/d2-0.6/`;
     `/egm:egm-resolve` ⟹ 0.7 ⟹ điều phối tự review ⟹ giao code.
2. **Đề xuất quy định tài liệu từng stage của ngân sách** (D14-6b, D14-13), cho Owner duyệt **trước** khi viết SPEC:
   - Đi lại MF-4 (lịch B1 → B7, BRD `FR-5.15` → `FR-5.18`), stage 1 trưởng phòng nộp cho Finance (BM-10 `.xlsx` — Đợt 1b đã đọc + kiểm), stage 2 Finance chốt ngân sách từng phòng
     - dự phòng kho rồi nộp tài liệu (hiện tệp `VERSION` nhận pdf/xlsx/docx/csv/png/jpg, ≤ 20 tệp, **không đọc** — `budgets/attachment/budget-attachment.policy.ts`),
       luồng rà soát / _Chuyển_ ngân sách của Finance (có cần tài liệu không, gồm gì).
   - Mỗi stage: loại tệp, mẫu (cột/ô), trích gì, đối chiếu với số nào trong hệ thống, lỗi gì chặn / chỉ cảnh báo.
   - Owner muốn **đọc cả Excel và PDF (lớp chữ + ảnh scan)**: dịch vụ AI (`Code/AI-module-SEP`, `POST /v2/extractions/invoice`, OCR Tesseract vie+eng) hiện chỉ đọc hóa đơn;
     cần endpoint mới + bộ eval ≥ 90 %; giá trị OCR gắn "cần kiểm". Đưa phân pha (Excel trước, PDF/ảnh sau) + rủi ro hạn 30/12 để Owner chọn.
3. **Review Đợt 1b nấc 2** khi Bảo báo (đột biến tự chạy trên `proposal-form`, sàn FB-07), merge trước Đợt 2.
4. Sau Đợt 2 merge: kiểm VPS chỉ đọc trước/sau deploy (Đợt 1: 44 quyền `K2`; Đợt 2: số lý do không hạn, điều chuyển đang ân hạn); tài liệu API cho FE
   (`Docs/Figma UI-UX/API-Integration/changes/`): Đợt 1 (`moneyBack`, `grantStage`, `pendingCarriedOver`, route đối chiếu, `termUntilYearEnd`, `ceilingWarning`), Đợt 1b, Đợt 2.
5. Đ8 tài liệu: QĐ mới D12-_, D13-_, D14-* vào `Docs/Decisions/project-decisions.md`; BRD (bỏ ân hạn QĐ-110p/q/r, bỏ "dùng lâu dài", giới hạn Request); cập nhật `TONG-HOP-VIEC.md`
   (đóng BUG-11, BL-#54, BL-#50; kiểm lại BL-#55 — `ROLE_RIGHT` còn 15 chỗ).
6. Lộ trình Owner (14/12): xong Đ1 → Đ9 lần lượt (song song chỉ khi đã kiểm tệp + dải migration) ⟹ rà soát lại flow/logic, sửa nhỏ ⟹ Prompt 4+6 ⟹ xong dự án.

## 4. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 13–14/12. Trả lời tiếng Việt, Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/CLAUDE.md`
> (EGM: reviewer Sonnet, từng gói một). Đọc trước: BE `docs/reviews/coordinator/2026-12-14/HANDOFF-CHAT-3.md` (trên `origin/dev` nếu PR #220 đã merge, không thì nhánh
> `docs/coordinator-2026-12-14d`; worktree `D:/FPT/FALL2026/Code/coord-1204`), rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`. Kiểm bằng git/gh: PR mở, `origin/dev`,
> `origin/main`, nhánh `feat/*` của Neon/Bảo (nhất là `feat/d1b-bm10-fb07` nấc 2), `D:/FPT/FALL2026/NOTE MD/logs.txt`. Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code (đọc diff thật,
> đối chiếu SPEC/QĐ, kiểm VPS chỉ đọc, tự chạy 3–5 đột biến tiền/quyền/thu hồi), merge khi Owner cho phép; **không code**; **không tự quyết lựa chọn nào** — verify rồi hỏi Owner;
> hỏi trước khi push. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 theo thứ tự (việc 1: Đợt 2 SPEC 0.6 gỡ ân hạn + EGM đầy đủ; việc 2: đề xuất quy định tài liệu từng stage ngân sách).
