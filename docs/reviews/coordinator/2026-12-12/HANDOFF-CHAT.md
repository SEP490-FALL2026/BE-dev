# HANDOFF — chat điều phối 12/12/2026 → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ [`DECISIONS.md`](DECISIONS.md) (D12-1 → D12-41, mọi lựa chọn Owner chốt) ⟹
> [`../../backlog/TONG-HOP-VIEC.md`](../../backlog/TONG-HOP-VIEC.md) (mọi việc còn mở, 9 đợt) ⟹
> [`../../backlog/REVIEW3-DOI-CHIEU.md`](../../backlog/REVIEW3-DOI-CHIEU.md) (4 nguồn góp ý review 3) ⟹ memory `MEMORY.md`.
> Worktree điều phối `D:/FPT/FALL2026/Code/coord-1204`, nhánh **`docs/coordinator-2026-12-12b`** (PR #199, chờ Owner merge).

## 1. Cách làm (Owner, hiện hành — thay phần tương ứng của các handoff trước)

- **Không tự quyết bất cứ lựa chọn nào** (Owner 12/12, memory `feedback_open_business_decisions`): mọi QĐ, câu hỏi, cả lựa chọn kỹ thuật (route mới,
  giữ/bỏ trường, mã lỗi, luật đọc tệp, chi tiết migration) phải **review, verify với code/DB thật**, rồi đưa Owner chọn bằng AskUserQuestion — giải
  thích lời thường, có ví dụ số, có khuyến nghị. SPEC không giao coder khi còn lựa chọn chưa chốt. Ghi kết quả vào `DECISIONS.md` của chat.
- **API theo SOLID** (memory `feedback_api_solid_single_purpose`): route mới một việc; không nhồi luồng vào route nhiều luồng (API nộp hóa đơn sẽ tách
  sau, trước đó sửa lỗi nghiệp vụ và rà luồng workspace/gói).
- Điều phối **không code** (Neon code theo prompt); điều phối viết SPEC/PLAN/PROMPT, tài liệu, kiểm DB VPS **chỉ đọc**. Hỏi trước khi push/merge.
- **Review / verify / audit các gói khi giao code: Owner làm ở chat khác (skill mới)** — chat điều phối không làm phần này trừ khi Owner giao lại.
- Thư mục `docs/reviews/` đã sắp lại theo loại (README chỉ mục): `coordinator/<ngày>/`, `packages/`, `audits/`, `backlog/`, `redesign/`,
  `foundation-oct/`. Không tạo thư mục mới ngay dưới `docs/reviews/`.
- Hội đồng (D12-34): Thầy 1 = Chủ tịch Thầy Đặng Ngọc Minh Đức; Thầy 2 = Ủy viên Thầy Lê Vũ Trường; Cô = Thư ký Cô Thân Thị Ngọc Vân. Kết quả
  07/12: **Sửa lại để bảo vệ lần 2** (dự kiến tuần 19–20). Nguồn góp ý chính thức: PDF biên bản; mã việc `FB-01 … FB-30` (xlsx của Neon).

> **Owner 12/12 (D12-42): làm HẾT mọi đợt Đ1 → Đ9 trước buổi bảo vệ lần 2, không bỏ sót mục nào** — buổi bảo vệ là kết thúc dự án;
> không còn "để sau bảo vệ". Đ9 trong `TONG-HOP-VIEC.md` thành việc phải làm, xếp sau Đ7 nhưng xong trước vòng test cuối.

## 2. Trạng thái (12/12/2026 cuối ngày)

| Việc                                                                                        | Trạng thái                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deploy OTP → Redis (`main` `2fd0c5cd9`)                                                     | Xong, đã kiểm VPS (2 bảng OTP cũ đã xóa, `confirmation_uses` 18 dòng, API chạy)                                                                                                                                                                                                                                      |
| PR #198 (tổng hợp việc, D12-1 → D12-7, sắp `docs/reviews`)                                  | **Đã merge** `dev`                                                                                                                                                                                                                                                                                                   |
| PR #199 (Đợt 1 SPEC 1.2, gói dọn code 2.0, đối chiếu review 3, kiểm kê 0.4, D12-8 → D12-41) | **Mở** — Owner merge                                                                                                                                                                                                                                                                                                 |
| Docs                                                                                        | Đã push tới `76618817` (link theo cấu trúc mới). Thư mục `Requiments/REVIEW 3/` có xlsx/NoteGhiAm của Owner chưa commit — của Owner                                                                                                                                                                                  |
| **Thứ tự (D12-39)**                                                                         | **Dọn code pha A trước ⟹ Đợt 1 sau ⟹ dọn code pha B** (pha B chỉ sau khi pha A đã deploy)                                                                                                                                                                                                                            |
| **Gói dọn code** `packages/don-code-2026-12-12/`                                            | SPEC/PLAN/PROMPT **2.0**: pha A `PROMPT-NEON.md` (nhánh `chore/don-code`, 13 task: code chết X-1 → X-14, 65 export, 5 migration xóa 14 bảng, migration giá trị enum, `@ignore` ~30 cột chết); pha B `PROMPT-NEON-PHA-B.md` (nhánh `chore/don-code-drop-columns`, `DROP COLUMN`, chỉ sau khi pha A deploy). 16 `VD-n` |
| **Gói Đợt 1** `packages/d1-so-lieu-2026-12-12/`                                             | SPEC/PLAN/PROMPT **1.2**, 55 `VD-n`, 22 `MUT-n`; nhánh `feat/d1-so-lieu` tách từ `dev` **sau** khi pha A merge. Phủ FB-04, FB-05, FB-06, FB-07, FB-11, FB-19, FB-20 + bugsBE BUG-03, BUG-10                                                                                                                          |
| Kiểm kê code thừa `audits/dead-code-2026-12-12/INVENTORY.md`                                | Bản 0.4 xong ở mức: danh mục thông báo/audit/câu lỗi, route/job, export, lớp lỗi, tệp mồ côi, tham số, tầng DB. **Không** gồm đọc từng dòng (nhánh không tới được trong hàm còn dùng) — thuộc review Prompt 4 ở chat khác                                                                                            |
| Giữ, chỉ ẩn khỏi tài liệu (D12-9, D12-10)                                                   | SBF-07a hồ sơ ngoài quy trình, nguồn `COLLECTOR_UNLISTED`, hồ sơ thuế nhà cung cấp của Finance; seed không sinh dữ liệu; FE ẩn lựa chọn `OUT_OF_PROCESS` và khối `taxEstimate` (D12-31, D12-32)                                                                                                                      |

## 3. Việc của chat sau (thứ tự)

1. Kiểm PR #199 đã merge chưa (`gh pr view 199`). Đọc `D:/FPT/FALL2026/NOTE MD/logs.txt` xem Neon đang ở gói nào.
2. Thứ tự: dọn code **pha A** (`chore/don-code`) ⟹ Owner review (chat khác) + merge ⟹ giao **Đợt 1** (`feat/d1-so-lieu`, prompt đã ghi điều kiện bắt đầu)
   ⟹ khi pha A đã **deploy** lên VPS thì giao **pha B** (`PROMPT-NEON-PHA-B.md`). Nhắc Owner: pha B chỉ deploy khi bản đang chạy là pha A trở lên.
3. Sau mỗi gói merge: viết tài liệu API cho FE (`Docs/Figma UI-UX/API-Integration/changes/`): route/trường bỏ của dọn code (route duyệt điều chỉnh,
   `debt`, `loginEmail`, FE ẩn `OUT_OF_PROCESS` và `taxEstimate`), thay đổi của Đợt 1 (`moneyBack`, `grantStage`, chuyển năm, BM-10, thời hạn).
4. Đợt 2 (thu hồi khi nghỉ việc/điều chuyển: FB-12, FB-15, FB-16, FB-21, FB-22, FB-23, BL-#47, #56, #99, #46, NEW-02) — hiểu luồng, verify code/DB,
   hỏi Owner từng điểm, rồi SPEC có `VD-n`/`MUT-n`. Tiếp Đợt 3, 4 theo `TONG-HOP-VIEC.md`.
5. Tài liệu song song (Đợt 8): ghi QĐ mới vào sổ Docs cho D12-1 → D12-41 (gồm bỏ nhắc lời mời — D12-37, đóng SD-19/BL-#48; ẩn SBF-07a/`COLLECTOR_UNLISTED`/
   hồ sơ thuế khỏi phạm vi); sơ đồ Context + Feature Tree (FB-25), System Architecture (FB-26), Use Case (FB-27); tài liệu API cho FE sau mỗi gói merge;
   kịch bản demo không nói "phòng xác nhận ngân sách nhận" (D12-33); sửa ERD sau pha A/B dọn code.

## 4. Câu hỏi Owner còn treo

| Mã         | Câu hỏi                                                                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-10      | Quá hạn nộp đề xuất mà phòng chưa nộp: Finance nộp thay rồi vẫn gửi Người duyệt chi, hay khóa? (biên bản ghi "tự duyệt luôn" khác lời nhóm trong ghi âm)         |
| xlsx cũ    | Mục "nút Lịch sử điều chuyển dễ thấy" không còn trong xlsx mới — giữ hay bỏ                                                                                      |
| D12-26     | 4 loại thông báo giữ để kiểm luật: `VENDOR_ADMINS_BELOW_MINIMUM`, `SUBSCRIPTION_RENEWAL_LATE`, `HANDOVER_CONFIRMATION_DUE/OVERDUE` — luật còn không, làm hay xóa |
| Q-6 → Q-23 | Các câu còn lại ở `TONG-HOP-VIEC.md` §5 (Đợt 2–9), hỏi khi tới đợt                                                                                               |

## 5. Chưa push / chưa merge

- BE: nhánh `docs/coordinator-2026-12-12b` đã push, PR #199 mở (gồm file này).
- Docs: không có commit điều phối chưa push.

## 6. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 12/12. Trả lời tiếng Việt, Skill Preflight trước khi hành động (bảng skill ở
> `D:/FPT/FALL2026/CLAUDE.md`). Đọc trước: BE `docs/reviews/coordinator/2026-12-12/HANDOFF-CHAT.md` (worktree `D:/FPT/FALL2026/Code/coord-1204`; nếu
> PR #199 chưa merge thì ở nhánh `docs/coordinator-2026-12-12b`), rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`. Kiểm bằng git/gh: PR #199,
> nhánh `chore/don-code` và `feat/d1-so-lieu` của Neon, `D:/FPT/FALL2026/NOTE MD/logs.txt`, Docs `git status`. Vai trò: SPEC/PLAN/PROMPT, tài liệu,
> kiểm DB VPS chỉ đọc; **không code**; **không tự quyết lựa chọn nào** — verify rồi hỏi Owner; review/verify/audit gói code do Owner làm ở chat khác;
> hỏi trước khi push/merge. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 theo thứ tự.
