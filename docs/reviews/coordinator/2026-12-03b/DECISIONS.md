# Quyết định điều phối 03/12/2026 (chat điều phối thứ hai trong ngày)

> Quyết định của chat điều phối 03/12/2026 lượt 2 (thư mục cũ `coordinator-2026-12-04` đổi tên thành `coordinator-2026-12-03b` cho đúng ngày).

## Thứ tự gói (Owner 03/12)

`#133` (đã merge) ⟹ `no-price-zero` ⟹ F-1 (Bảo) ⟹ bằng chứng IT có tệp (Bảo) ⟹ hóa đơn một chạm (đang sửa lượt 1) ⟹ đổi gói (chỉ giao sau khi hóa đơn merge) ⟹
**hai gói cuối: tool-vendor/MF-5 (Owner) + flow phụ (Bảo)** ⟹ Prompt 4+6 ⟹ đồng bộ tài liệu QĐ-121+.

Gói của Bảo: review và mở PR **riêng từng gói**; thời điểm merge có thể gộp.

## PR #134 nhắc quá SLA cấp (đã merge, review bù 03/12)

- Giữ trên `dev`; sửa sau merge theo `NEON-PROMPT-pr134-fix.md` (Neon).
- **M-6:** không nhắc IT khi phần đang chờ là của nhân viên.
- **M-7:** không backfill `due_on` cho tác vụ cấp tạo trước 02/12 (seed reset khi deploy).
- **Bỏ tính năng nhắc/thu lời mời chưa chấp nhận** (nhắc sau 3 ngày, thu sau 14 ngày; việc #8 phần lời mời của flow phụ) — lý do: thời gian. Không đổi schema
  "chờ chấp nhận"; PR #134 và mọi code đã làm giữ nguyên. Thống nhất với ghi chú TC-1005 trong spec `grant-sla-overdue`.

## Mục tiêu chất lượng trước demo (Owner 03/12)

- Phạm vi: **5 main flow (MF-1…MF-5) + các flow phụ đã chốt**; không thêm tính năng mới ngoài danh sách này.
- Chất lượng: **100 % happy case** và **≥ 90 % exception case** của phạm vi trên xử lý đúng.
- Cần phân tích/brainstorm/research kỹ bộ ca (happy + exception) cho từng flow — làm **trước** hoặc như phần đầu của Prompt 4+6, để Prompt 4+6 audit code theo bộ ca đó.

## Owner 03/12 (chat điều phối 03/12 lượt 3)

- **Q-A1 = A:** Người duyệt chi **không** gửi Request (giữ `QĐ-103b`, `QĐ-104g`, `QĐ-93d`; code `dev` đã chặn `REQUEST_PARTY.INELIGIBLE`). Đã sửa gói đổi gói lên **SPEC/PLAN 2.2**
  (§1.1, §3.6, AC-18 ⟹ 422) và prompt `coordinator/2026-12-03/NEON-PROMPT-plan-switch.md`.
- PR #138 (no-price-zero) và #137 (grant-sla-followup) đã merge (`dev` `c788d6d2f`); Docs `9086745` đã push.
- **Mô tả API**: viết **sau khi xong hết các gói Neon** (gộp một lượt), không viết theo từng PR.
- **Gói tool-vendor/MF-5 (Owner)**: làm sau khi các gói Neon đang chạy xong.
- **Câu hỏi exception case** (Q-A3…A7, Q-B04…B15 trừ B01/B13, M-A, R2-M1 dùng mặc định A của prompt): **tạm hoãn** tới khi xong các gói, hỏi lại trước Prompt 4+6.
- Q-B01 (thu máy PC khi điều chuyển) và Q-B13 (hồ sơ bẫy TC-2): Owner yêu cầu phân tích lại nghiệp vụ trước khi chọn — chưa chốt.
- Bảo: chưa xong F-1 và bằng chứng IT.
- **Q-B13 = A:** gói tool-vendor/MF-5 thêm 3 hồ sơ bẫy `TC-2` vào seed (seat cờ _tài khoản máy_ không hoạt động ≥ 90 ngày; một người **đã ghi** nghỉ dài có seat ≥ 90 ngày
  không hoạt động; một quyền cấp sau khi cửa sổ dữ liệu bắt đầu, đủ 14 ngày, bao phủ dưới ngưỡng) và sửa lời kể demo về ENG5 (hoặc Super Admin xác minh thông báo N01 trong demo).
  Mỗi bẫy phải ra **0 khuyến nghị**; code lọc sai ⟹ lỗi của gói.
- Q-B01: Owner yêu cầu nghiên cứu thực tế doanh nghiệp (PC khi điều chuyển) — Opus đang nghiên cứu, kết quả ở Docs `Research-AI/device-transfer-2026-12-03/`.
- **O-2 = A:** bỏ bản tóm tắt hằng tháng cho Người duyệt chi (`FR-5.14`, `SBF-11` §4.5) khỏi phạm vi; Người duyệt chi xem số qua ảnh chụp tháng + biên bản quý.
- **Bỏ `SBF-11` C2 — khoản chi phí phần mềm nội bộ do Finance ghi** (`QĐ-49g`, việc #9 của `SBF-REMAINING`): ra khỏi gói flow phụ của Bảo và khỏi mẫu số
  (`SBF11-H-009`). Phần mềm nội bộ vẫn là đối tượng quản lý (`QĐ-49a`: danh mục, cấp/thu hồi, `NOT_APPLICABLE` ở ước tính chi phí) nhưng không có chi phí trong
  ngân sách/ảnh chụp tháng. Đồng bộ tài liệu ở lượt QĐ-121+: `QĐ-49g`, `QĐ-99h`, BRD `FR-5.14` và mục chi phí nội bộ, `SBF-11` §4.2/§4.5, `PP`/`KPI` nếu nhắc tới.
- **Q-B01 = B (Owner 03/12, sau nghiên cứu Docs `Research-AI/device-transfer-2026-12-03/`):** điều chuyển phòng ⟹ hệ thống kiểm máy người đó đang giữ, báo và
  **tạo việc thu máy cho IT Admin** (việc #4 vào gói flow phụ; cần `QĐ-121` sửa `QĐ-115x`). Chi tiết (loại máy, thời điểm, IT nào, hạn, quyền gắn máy) — chờ Owner.
- Ngân sách: Owner mô tả mô hình mới (Trần ⟹ chia phòng, không chia kho; cơ sở + dự phòng nhập số; "vượt 20 % không cho vì còn thuế"; kho chỉ lưu bằng chứng;
  thu hồi gói dài hạn/gói hủy được; rà soát tháng/quý Manager + Finance cùng rà). Opus đang làm gap analysis ở Docs `Research-AI/budget-owner-model-2026-12-03/`.
- **Q-B01 chi tiết = A hết (Owner 03/12):** (1) chỉ máy `PC` sinh việc thu; `LAP`/`OTH` đi theo người, chỉ liệt kê trong thông báo; (2) sinh việc ở **ngày điều
  chuyển có hiệu lực** (hủy/đổi ngày trước hiệu lực ⟹ không sinh/đổi hạn); (3) **IT Admin phụ trách phòng cũ** thu (ngoại lệ `QĐ-118i`); (4) hạn 1 ngày làm việc
  sau ngày hiệu lực, quá hạn cảnh báo; (5) quyền gắn máy ở lại trên máy, về kho cùng máy (`QĐ-115v`). Kết quả _Đã nhận_ / _Không thu được_, không chặn đóng điều
  chuyển (như `QĐ-115w`). ⟹ `QĐ-121` sửa `QĐ-115x`; SPEC flow phụ việc #4.
- **Trần dự phòng mỗi Request (Owner 03/12):** Request trả phí (giá **chưa thuế**) mà phần phải lấy từ dự phòng (cơ sở đã hết) **vượt 20 % dự phòng của phòng** ⟹
  **chặn** và báo, vì thuế còn trừ thêm khi có hóa đơn. Chi tiết cách tính (phần lấy từ dự phòng hay cả Request; 20 % dự phòng gốc hay còn lại) — đề xuất mặc định
  ở chat, chờ Owner; gộp vào gói ngân sách sau gap analysis.
