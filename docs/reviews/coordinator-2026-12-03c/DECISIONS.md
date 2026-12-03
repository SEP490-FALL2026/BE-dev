# Quyết định điều phối 03/12/2026 (lượt 3, sau PR #140)

Tiếp theo `../coordinator-2026-12-03b/DECISIONS.md`. Nghiên cứu: Docs `Research-AI/device-transfer-2026-12-03/`, `budget-stock-contingency-2026-12-03/`,
`budget-owner-model-2026-12-03/` (`GAP-ANALYSIS.md`, `IMPACT.md`).

## Ngân sách (Owner 03/12)

- **Giữ flow cũ** để kịp lịch: `QĐ-104i` (thu hồi seat `K2` ⟹ giải phóng cam kết phòng, seat Trống vào kho), tháng thu hồi tính theo ngày, Dự phòng kho dùng chung
  giữ như hiện hành. **Bỏ** gói "tiền seat" (phòng cũ chịu tới hết kỳ, trọn tháng).
- **Gói ngân sách gọn (gói mới):**
  1. Dự phòng của phòng Finance **nhập số tự do**, bỏ mặc định 10 % và bỏ bắt lý do khi khác mặc định (MF-4 B4).
  2. **Trần 20 % dự phòng mỗi Request** (MF-1, SBF-03): cơ sở đã hết, **phần Request (giá chưa thuế) phải lấy từ dự phòng** vượt **20 % dự phòng ban đầu** của
     phòng (số Finance chốt) ⟹ **chặn** và báo; Request nhóm / phiếu nhiều mục **cộng cả Request**. (Mặc định điều phối đề xuất; Owner chưa phản đối.)
  3. Hằng tháng hệ thống **báo cả Manager và Finance** rà ngân sách; **Manager gửi đề nghị điều chỉnh** (số + lý do) ⟹ Finance lập điều chỉnh ⟹ Người duyệt chi
     duyệt (SBF-11). Rà soát quý giữ như hiện hành.
  4. **Rà soát kho** trong kỳ chốt tháng/quý: mỗi thuê bao/lô — số seat Trống, số ngày trống, chi phí, nhãn, điểm điều chỉnh kế, seat đến từ phòng nào.
  5. **Ngưỡng kho = A:** thuê bao có seat Trống **> 30 ngày** hoặc tỷ lệ chi phí seat Trống **> 10 %** ⟹ **tạo việc cho IT Admin phụ trách thuê bao** (cấp lại
     hoặc giảm ở điểm điều chỉnh kế), có hạn, nhắc khi quá hạn, đóng khi IT ghi kết quả; cảnh báo Finance giữ nguyên. Không chặn mua (giữ `QĐ-116bg`).

## Lịch (Owner 03/12) — demo 07/12/2026

- **Trước demo:** Neon gói đổi gói (plan-switch 2.2); Bảo F-1 + bằng chứng IT có tệp; gói ngân sách gọn; gói tool-vendor/MF-5 (gồm 3 hồ sơ bẫy TC-2 — Q-B13);
  **đồng bộ toàn bộ tài liệu** (QĐ-121+).
- **Sau demo:** gói flow phụ (Bảo, gồm thu PC khi điều chuyển — Q-B01), gói xử lý exception case (các câu Q-A3…, Q-B04…), Prompt 4+6.

## Gói rà soát trước demo (Owner 03/12)

- Thêm **gói Opus rà toàn bộ flow + dữ liệu seed hiện có** để tìm và sửa lỗi logic ngầm **trước demo**, chạy **sau khi gói tool-vendor/MF-5 xong** (và sau các gói
  trước demo đã merge). Khác Prompt 4+6 (sau demo, audit đủ ma trận ca): gói này tập trung **đường demo** (happy case của MF-1…MF-5 + flow phụ dùng trong demo)
  và **tính nhất quán seed `shared-demo-v5`** với code `dev` sau merge. Lỗi tìm được ⟹ prompt sửa cho coder ⟹ CI ⟹ PR ⟹ deploy + `seed:reset`.
- Lane coder: Neon = đổi gói; Codex hoặc Claude Code Sonnet = ngân sách gọn; lane còn lại dự phòng.
- **Ngân sách gọn — sửa (Owner 03/12):** H5 **bỏ điều kiện seat Trống > 30 ngày**; việc kho cho IT chỉ sinh khi **tỷ lệ chi phí seat/khóa Trống > 10 %**
  (`QĐ-103k`), giữ cảnh báo Finance khi dòng kho vượt Dự phòng kho. **Không cắt khối lượng SPEC**: Owner chạy 2–3 chat Neon song song ⟹ PLAN chia lane không
  trùng file.
- **Q-9 = B (Owner 03/12):** trần 20 % dự phòng chỉ kiểm ở **lần kiểm đầu** (gửi / trình lô / Request tiếp tục / đổi gói); các lần **kiểm lại** (duyệt, duyệt hàng loạt,
  xác nhận dự phòng, `QĐ-82l(12)`) không kiểm lại trần, vẫn kiểm vượt dự phòng/thiếu ngân sách. Đồng thời: lần kiểm đầu chạy trong khóa `pg_advisory_xact_lock` theo
  (Cost Center, năm) sẵn có ⟹ hai Request gửi cùng lúc của một phòng được tuần tự hóa; có test integration.
- **E2E AI + BE trước demo (Owner 03/12):** một agent Sonnet chạy eval AI v3 trên Modal, `modal deploy` bản mới (AI-SERVICE `main` sau #6), rồi chạy đủ bộ E2E AI + BE với dữ
  liệu thật (hóa đơn thật, Request thật) — harness `NOTE MD/e2e-w5/w8/`; mục tiêu ≥ 90 % mỗi nhóm; ngân sách Modal theo `project_ai_service` (hỏi Owner khi tới $15).
- **MF-4 giữ như hiện hành (Owner 03/12):** (1) trưởng phòng không xem/phản hồi phiên bản Finance chốt trước khi Người duyệt chi duyệt — trao đổi ngoài hệ thống ở B4;
  (2) Finance chỉ trả lại đề xuất `BM-10` trước hạn nộp, sau khóa kỳ Finance tự chốt số; (3) Người duyệt chi chỉ _Duyệt_ / _Trả về sửa_, không _Từ chối_.
- **Q-10 = B (mặc định điều phối, Owner giao "đề xuất nào ổn thì lấy"):** Request đã từng qua trần 20 % ở lần kiểm `SUBMISSION` không bị kiểm trần lại khi trình lại
  sau _Trả về_; Request từng bị chặn vì trần thì mỗi lần gửi/trình lại vẫn kiểm trần.
- **F-1 I-2 = C (Owner 03/12):** giữ F-3 cho cả `K1` và sửa luôn lỗi chung lượt 01/01 giữ thừa 1 tháng `K1`: seat `K1` không có số năm sau đã lưu ⟹ đếm tháng cuốn neo theo
  ngày bắt đầu tính tiền của seat, chỉ tháng cuốn bắt đầu trong năm mới. Không có ngày neo trong dữ liệu ⟹ dừng, làm A, báo. Prompt `PROMPT-bao-fix-r1.md` mục B2.

## Rà soát ngân sách v2 (Owner 03/12 tối) — gói `budget-review-v2`

- **Theo mặc định** 7 câu của 3 lane ngân sách gọn: lane 1 D-12 seed gọi `noticeDue(now)`, D-17 chỉ báo trưởng phòng hiện tại; lane 2 D-1 (tính cả mục chờ cấp), D-2, D-3
  theo đề xuất lane; lane 3 D-8, D-9 giữ cho demo. D-6 (POL-MF4 "mặc định 10 %") sửa ở lượt đồng bộ tài liệu.
- **R1 Bỏ rà soát tháng, chỉ còn rà soát quý** (kỳ quý tháng 3/6/9; tháng 12 thay bằng đóng năm 01/01 — mặc định điều phối, Owner không đổi). Seat-tháng, đèn, cảnh báo
  80/100 % vẫn tính liên tục. Thông báo rà soát cho Finance + trưởng phòng theo **quý**.
- **R2 Đề nghị của trưởng phòng chỉ là đề nghị**, Finance quyết; đề nghị **chuyển** theo hai chiều: chuyển phần dư của phòng mình sang phòng khác, hoặc xin nhận phần dư
  (Finance chọn phòng nguồn).
- **R3 Điều chỉnh chỉ còn *Chuyển*** (kể cả chuyển do đổi Cost Center); bỏ *Bổ sung*, *Trả lại*, *Giảm Trần năm* (giữ giá trị enum cho dữ liệu cũ). Tổng ngân sách không đổi.
- **R4 Finance ký bằng OTP** cho **cả** ký biên bản quý **và** mỗi lần thực hiện chuyển. **Người duyệt chi bỏ hẳn quyền duyệt điều chỉnh**, chỉ xem và nhận thông báo.
- **R5 MF-4:** sau khi Người duyệt chi duyệt phiên bản ngân sách phòng, **Finance ký ban hành bằng OTP** thì phiên bản mới thành hiện hành (đề xuất điều phối: ký được nhiều phiên
  bản một lần OTP).
- Gói ngân sách gọn: ghép và merge **B1, A, C** trước; **giữ B2** để làm lại theo R1–R4 trong gói v2. Owner: code xong trong đêm 03/12, nhiều chat song song.
