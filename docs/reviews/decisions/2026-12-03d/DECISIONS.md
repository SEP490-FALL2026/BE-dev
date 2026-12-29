# Quyết định điều phối 03/12/2026 (lượt 4)

Tiếp theo `../2026-12-03c/DECISIONS.md`.

## Owner chọn (03/12 tối)

- **I-2 (AI hóa đơn) = A:** chấp nhận cho demo 07/12. R2 hạ ô mô tả khi hóa đơn GTGT VN có cột "Đơn vị tính" giữa tên và số lượng ⟹ mất gợi ý dòng thuê bao, IT chọn tay;
  không ra số sai. Không sửa R2 trước demo; sửa sau demo (backlog).
- **I-1 sàn độ phủ = A:** chỉ thêm `droppedByLocale.length === 0` vào cổng; không thêm sàn độ phủ.
- **D-6 (đổi gói) = A:** giữ SPEC 2.2 §3.2 — Request tiếp tục gửi lại sau _Trả về_ vẫn kiểm GH-4; người giữ ≥ 2 gói cùng ứng dụng (chỉ có ở dữ liệu cũ, trước
  GH-4) rút rồi gửi Request đổi gói mới. 0 code; ghi 1 dòng `DOCS-CHANGES.md`.
  Owner hỏi: "1 tài khoản không thể có 2 gói" — đúng, đó chính là luật GH-4 (một người một gói `K1`/`K2` của một ứng dụng, vd không vừa Figma Professional vừa
  Figma Organization); ca D-6 chỉ là dữ liệu nhập trước khi có luật.
- **D-7 (đổi gói) = A:** nhãn "đổi từ gói X" chỉ ở màn chi tiết Request cho demo; thêm vào 4 danh sách (phương án B, nạp lô qua facade) vào backlog sau demo.

## Rà soát ngân sách v2 — câu sau review SPEC 1.0 (`packages/budget-review-v2-2026-12-03/REVIEW-SPEC-opus.md` §4)

- **O-1 = A:** đóng kỳ quý tính lại seat-tháng **cả 3 tháng** của quý (giữ bảo đảm cũ khi bỏ đóng tháng — I-11).
- **O-2 = A:** rà soát kho + việc kho cho IT (gói gọn C) giữ **hằng tháng**, không gắn kỳ quý.
- **O-3 = A:** giữ D-37 (seed v5 không chạy bước rà soát); demo đóng quý 9 + ký OTP trực tiếp.
- **O-4 = A:** phòng **chưa có** ngân sách hiện hành **được** gửi đề nghị `ASK` (xin nhận phần dư); Finance quyết và _Chuyển_ như thường; vẫn chặn khi phiên bản đang làm.
- **O-5 = B:** bỏ D-12 sau R1 — seed không tạo thông báo rà soát quý; demo giải thích bằng lời.

- **Dự phòng kho = A (giữ như code hiện tại):** Finance nhập Dự phòng kho cùng Trần năm khi mở kỳ, sửa được (kèm lý do) tới hạn nộp, sau khóa kỳ không sửa;
  Người duyệt chi chỉ duyệt phiên bản ngân sách **phòng**; R5 (Finance ký OTP ban hành) chỉ áp phiên bản phòng. Không thêm duyệt/ký cho số kho.

## Tool-vendor / MF-5 v2 (Owner 03/12 khuya, trả lời `packages/tool-vendor-2026-12-02/v2/REVIEW-READINESS-opus.md` §2)

- **Q-T1 = B có điều kiện:** làm **đủ** SPEC 2.0 trước demo (không cắt P0/P1/P2), nhưng **hỏi đáp từng phần với Owner trước** rồi mới viết SPEC 2.1 và giao code.
- **Q-T2 = A:** giữ N01 của ENG5 chờ xác minh; lời kể demo "nghỉ dài chưa ghi ⟹ luật vẫn xét"; bẫy nghỉ dài **đã ghi** là người khác.
- **Q-2' = A:** ghế ChatGPT Team demo G4 = người ngoài ENG có ghế nền, G3 = người chưa vào workspace; mua thêm để còn 1 ghế dư sau R55.
- **Q-1 = A:** cho Leaderboard P&N khi ghép Members cùng ngày (LOOSE, định nghĩa ghi rõ); dữ liệu thật chỉ bật sau thử U15.
- **Q-7 = A:** sửa ngay trong gói (ghế K1 không nhận kết luận vắng từ nguồn `ACTIVE_IN_WINDOW`).
- **Q-6 = A:** không cột cửa sổ mới; FE ghi chú theo `rowMeaning`.
- **Q-B08 = A:** không code job đối soát connector; ghi giới hạn "đối soát qua file nhập tay".
- **Phần C (#5, QĐ-116k) = A:** giữ thiết kế SPEC (ô số tài khoản ở hãng + gợi ý từ Members + hồ sơ `ACCOUNT_COUNT` SBF-08 mức dòng).
- **Q-9 = A:** phát hành thông báo có cờ `includesAccountIdentity` cùng đợt deploy; chấp nhận mọi máy dừng tới khi xác nhận lại.
- **Q-5 = A:** cho Tool lưu thêm `workspace_ref`, `user_ref` của Codex (ngoại lệ hẹp của "không sửa phần bắt usage").
- **Q-8 = A:** tín hiệu SBF-08 từ kênh tài khoản để sau demo.
- Còn hỏi: #6 `RE_EXECUTION`, #10 tạm dừng khuyến nghị khi nghỉ dài, #11a checklist usage SBF-01 bước 5, phần MF-5 của #7, Q-3, Q-4, Phần E (Tool) và F (seed); hóa đơn từng kỳ (tác vụ IT mỗi kỳ).

## AI hóa đơn lượt 2 → 3 (Owner 04/12, `audits/pre-demo-audit-2026-12-03/REVIEW-CODE-invoice-r2-opus.md`)

- **C-1 = A:** sửa guard cột tiền (đơn giá và thành tiền thành cặp trên chính dòng mô tả) trong `fix/invoice-r2` trước PR.
- **Đo thêm = A:** gửi hóa đơn mẫu công khai "chưa rõ quyền" lên app dev để đo; loại file có dữ liệu cá nhân.
- **Nhãn thuế = A:** chuẩn hóa dấu câu khi so; `incl. GST` là giới hạn đã biết (nhãn chỉ hiển thị).
- **Hạ nhầm = A:** sửa I-1; `pcs.` + cột thuế suất ⟹ backlog.
- **R3-M1 (đổi gói) ⟹ lượt 2 rà soát; seed demo làm lại gọn sau các gói hôm nay; `seed:reset` sáng 07/12 ≥ 1 giờ trước thuyết trình.**

## Việc giao

- Codex: `audits/pre-demo-audit-2026-12-03/PROMPT-codex-fix-I1.md` (Phần 1 sửa I-1 + CI; Phần 2 sau khi BE merge: chấm lại trên `dev` + deploy app demo AI từ `d3f6db1`).
- Bảo: `MSG-bao-evidence-r2.md` (gộp `dev`, sinh lại `module-graph.md`, CI + nightly, log). Review lượt 2: `REVIEW-BAO-EVIDENCE-R2.md`.
