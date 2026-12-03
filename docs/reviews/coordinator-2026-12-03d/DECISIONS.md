# Quyết định điều phối 03/12/2026 (lượt 4)

Tiếp theo `../coordinator-2026-12-03c/DECISIONS.md`.

## Owner chọn (03/12 tối)

- **I-2 (AI hóa đơn) = A:** chấp nhận cho demo 07/12. R2 hạ ô mô tả khi hóa đơn GTGT VN có cột "Đơn vị tính" giữa tên và số lượng ⟹ mất gợi ý dòng thuê bao, IT chọn tay;
  không ra số sai. Không sửa R2 trước demo; sửa sau demo (backlog).
- **I-1 sàn độ phủ = A:** chỉ thêm `droppedByLocale.length === 0` vào cổng; không thêm sàn độ phủ.
- **D-6 (đổi gói) = A:** giữ SPEC 2.2 §3.2 — Request tiếp tục gửi lại sau _Trả về_ vẫn kiểm GH-4; người giữ ≥ 2 gói cùng ứng dụng (chỉ có ở dữ liệu cũ, trước
  GH-4) rút rồi gửi Request đổi gói mới. 0 code; ghi 1 dòng `DOCS-CHANGES.md`.
  Owner hỏi: "1 tài khoản không thể có 2 gói" — đúng, đó chính là luật GH-4 (một người một gói `K1`/`K2` của một ứng dụng, vd không vừa Figma Professional vừa
  Figma Organization); ca D-6 chỉ là dữ liệu nhập trước khi có luật.
- **D-7 (đổi gói) = A:** nhãn "đổi từ gói X" chỉ ở màn chi tiết Request cho demo; thêm vào 4 danh sách (phương án B, nạp lô qua facade) vào backlog sau demo.

## Rà soát ngân sách v2 — câu sau review SPEC 1.0 (`budget-review-v2-2026-12-03/REVIEW-SPEC-opus.md` §4)

- **O-1 = A:** đóng kỳ quý tính lại seat-tháng **cả 3 tháng** của quý (giữ bảo đảm cũ khi bỏ đóng tháng — I-11).
- **O-2 = A:** rà soát kho + việc kho cho IT (gói gọn C) giữ **hằng tháng**, không gắn kỳ quý.
- **O-3 = A:** giữ D-37 (seed v5 không chạy bước rà soát); demo đóng quý 9 + ký OTP trực tiếp.
- **O-4 = A:** phòng **chưa có** ngân sách hiện hành **được** gửi đề nghị `ASK` (xin nhận phần dư); Finance quyết và _Chuyển_ như thường; vẫn chặn khi phiên bản đang làm.
- **O-5 = B:** bỏ D-12 sau R1 — seed không tạo thông báo rà soát quý; demo giải thích bằng lời.

- **Dự phòng kho = A (giữ như code hiện tại):** Finance nhập Dự phòng kho cùng Trần năm khi mở kỳ, sửa được (kèm lý do) tới hạn nộp, sau khóa kỳ không sửa;
  Người duyệt chi chỉ duyệt phiên bản ngân sách **phòng**; R5 (Finance ký OTP ban hành) chỉ áp phiên bản phòng. Không thêm duyệt/ký cho số kho.

## Việc giao

- Codex: `pre-demo-audit-2026-12-03/PROMPT-codex-fix-I1.md` (Phần 1 sửa I-1 + CI; Phần 2 sau khi BE merge: chấm lại trên `dev` + deploy app demo AI từ `d3f6db1`).
- Bảo: `MSG-bao-evidence-r2.md` (gộp `dev`, sinh lại `module-graph.md`, CI + nightly, log). Review lượt 2: `REVIEW-BAO-EVIDENCE-R2.md`.
