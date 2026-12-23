# Tổng hợp EGM và readiness — SPEC-5A

| Tệp | Bản đọc | Ai đọc | Kết quả | Xử lý |
| --- | --- | --- | --- | --- |
| `01` | 0.2 | Codex sol, 4 vòng nhẹ | có Critical | 0.3 |
| `02`, `02a`–`02c` | 0.3 | Codex astra, 3 vòng chính | có Critical | 0.4 |
| `03`, `04`, `05` | 0.4, 0.5, 0.6 | Codex sol, readiness lượt 1–3 | có Critical | 0.5, 0.6, 0.7 |
| `06` | 0.7 | Codex sol, lượt 4 | 2 Critical, 5 Required | 0.8 |
| `07` | 0.8 | Codex sol, lượt 5 | 2 Critical, 7 Required; cùng gốc: Tool phải đoán số BE đang giữ | Owner chọn `D22-36`: BE giữ mức lớn nhất ⟹ 0.9 |
| `08` | 0.9 | Opus, lượt 6 (`D22-38`) | 0 Critical, 6 Required | 0.9.1, `D22-39` |
| `09` | 0.9.1 | Opus, lượt 7 | 0 Critical, 3 Required (làn T); làn B bắt đầu được | 0.9.2 |
| `10` | PLAN 1.0 | Codex sol, readiness PLAN | chưa đạt | PLAN 1.1 |
| `11` | PLAN 1.2 | Codex astra, 3 vòng chính | 5 Critical, 10 Required, 1 Nit; điều phối đối chiếu mã, đều đúng | SPEC 0.9.4, PLAN 1.3 |
| `12` | PLAN 1.3, SPEC 0.9.4 | Codex sol, 4 vai nhẹ + readiness lượt 1 | 3 Critical, còn Required; điều phối kiểm mã, nhận trừ phần `agy_invocation_steps.py` | SPEC 0.9.5, PLAN 1.4 |
| `13` | PLAN 1.4, SPEC 0.9.5 | Codex sol, readiness lượt 2 | 5 Critical, 3 Required quanh khóa và ghi kết quả; làn B không có điểm nào | SPEC 0.9.6, PLAN 1.5 |
| `14` | PLAN 1.5, SPEC 0.9.6 | Codex sol, readiness lượt 3 (cuối) | **làn B đạt**; làn T chưa: 5 Critical, 1 Required, đều là tranh chấp hẹp lúc đổi người giữ | SPEC 0.9.7, PLAN 1.6; phần sửa này chỉ điều phối soát |
| `15` | PLAN 1.6, SPEC 0.9.7, làn T | Codex sol, readiness lượt 4 (`D22-51`) | 0 Critical, 5 Required | SPEC 0.9.8, PLAN 1.7; giao Neon |

**Chưa có người thứ hai đọc:** phần sửa 0.9.1 ⟹ 0.9.2 (ba câu theo đúng câu sửa của `09`) và 0.9.7 ⟹ 0.9.8, PLAN 1.6 ⟹ 1.7 (theo `15`) chỉ có điều phối soát; phần theo `14` đã được `15` đọc lại. Chưa có dòng nào được chạy thử trên mã; mọi kết luận dựa vào đọc mã.

## Lượt 16 — SPEC-5A 0.9.9 §10 (23/12/2026, Codex `gpt-6.2-sol` high, readiness)

Báo cáo: [16](16-readiness-spec-0.9.9-codex-sol.md). 4 Critical, 19 Required, 1 Optional. Điều phối đối chiếu từng điểm với mã rồi viết lại §10.1, §10.2.

| Điểm | Xử lý |
| --- | --- |
| 2, 5 → 24 | Nhận. Đ.23 (SPEC trên `origin/dev` còn 0.9.8) hết khi PR tài liệu merge; phần tệp luật của Tool và lệnh CI đã sửa trong prompt |
| 4 (ghi danh ở luồng nền) | Nhận lo ngại, chọn cách khác: chỉ kiểm phiên định kỳ chạy nền; ghi danh, gỡ, gắn lại vẫn ở luồng giao diện, nên không có tranh chấp mới |
| 1 (gỡ xóa credential đang chờ của lần sau) | Không nhận. Mã chỉ gửi mã ghi danh **sau khi** cả ba tệp đã ghi xong dưới một lần giữ khóa. Dừng giữa chừng thì chưa có gì gửi lên máy chủ, xóa credential chờ không mất gì |
| 3 (hết đĩa lúc ghi `STOPPED`) | Lượt 16 không nhận với lý do ledger cũng không ghi được. **Lý do đó sai** khi `R` ở ổ khác; đã nhận ở lượt 17 |

## Lượt 17 — xác nhận hẹp §10.1 (23/12/2026, Codex `gpt-6.2-sol` high)

Báo cáo: [17](17-readiness-confirm-0.9.9-codex-sol.md). 5 Critical, 6 Required. Điều phối kiểm từng điểm trên mã, **nhận tất cả** và sửa vào §10.1:

- bỏ qua `R` thiếu hoặc hỏng binding thay vì dọn;
- phục hồi `INVALID` và xác nhận loại credential ghi trong một lần, có đối chiếu `epoch`;
- ghi `STOPPED` lỗi thì đổi tên tệp trạng thái để mọi cổng nhanh từ chối;
- báo cáo nằm trong thư mục bộ cài vẫn là dữ liệu;
- tách ba nghĩa của lựa chọn công cụ rỗng; bộ ghi nền kiểm cả lựa chọn;
- thao tác gỡ, ghi danh xếp chờ thay vì chờ đồng bộ.

**Chưa có người thứ hai đọc** phần sửa sau lượt 17. Đây là lượt thứ hai trên tối đa ba; phần này được kiểm lại khi review mã R1.
