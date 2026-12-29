# EGM 7 vòng — SPEC/PLAN 0.2 sửa AI — tổng hợp (18/12/2026)

| Tệp                                  | Vai                      | Model                  | Kết luận                                    |
| ------------------------------------ | ------------------------ | ---------------------- | ------------------------------------------- |
| 01-design-codex.md                   | design                   | Codex gpt-6.2-sol high | 3 Critical, 12 Required                     |
| 02-codebase-details-codex.md         | codebase-details         | Codex gpt-6.2-sol high | 3 Critical, 12 Required, bảng VD/MUT        |
| 03-implementation-readiness-codex.md | implementation-readiness | Codex gpt-6.2-sol high | **Chưa** giao code: 4 Critical, 11 Required |
| 04-comprehension-sonnet.md           | comprehension            | Sonnet                 | 5 Critical, 13 Required                     |
| 05-zoom-out-sonnet.md                | zoom-out                 | Sonnet                 | 1 Critical (mốc thời gian), 7 Required      |
| 06-inventive-catalyst-sonnet.md      | inventive-catalyst       | Sonnet                 | 3 Critical, 8 Required                      |
| 07-structural-style-sonnet.md        | structural + style       | Sonnet                 | 5 Critical, 14 Required                     |

## Điểm nhiều vòng cùng nêu (đã tự kiểm trên code khi ghi chú "đúng")

1. **Dấu âm (#1):** hạ trạng thái chưa đủ — prefill đọc `.value` cả khi `NEEDS_CHECK` (01 C1, 02 C3, 03 R1). ⟹ `value: null` + chặn suy lại. Không cần Owner chọn.
2. **VD-19 `EXPIRED` không có trong enum** — `expire` ghi `FAILED` + `AI.PROVIDER_TIMEOUT`; `stuckOf` theo người gọi ⟹ cần sweep theo tính năng (02 C2, 03 C4, 01 R8). Sửa VD.
3. **Điểm chấm "đầu ra cuối"** chưa duy nhất; scorer cũ gọi `mapInvoice` trực tiếp, bỏ chọn lượt, `factPeople`, `toStoredReadings`, thẻ (01 C3, 02 R11, 03 C1). ⟹ chấm qua đường production.
4. **Cổng có thể lách bằng hạ hàng loạt** (06 C1, 01 C3) ⟹ thêm trục "độ phủ `VERIFIED`" — **cần Owner chốt ngưỡng**.
5. **Bộ giữ kín không độc lập** (03 C2, 06 C2, 01 R12, 07 R10, 05 R7) ⟹ quy trình khóa, dùng một lần — **cần Owner chốt người giữ**.
6. **Số hóa đơn / mô tả:** luật "không chữ số" có vế thừa; `Hóa đơn số 0000123` lọt nguyên cụm; `Gói 5 người dùng` bị hạ nhầm (mọi vòng) ⟹ neo theo nhãn + vị trí cột.
7. **Năm / ngày ký Trần:** cần neo ngữ nghĩa (điều khoản giao Trần, dòng ký), nhiều ứng viên ⟹ `NEEDS_CHECK` (01 R7, 02 R7, 03 R4, 06 R3).
8. **Quan hệ Phân tích:** quote nguyên văn vẫn có thể chứng minh enum ngược (`chưa được cấp Figma` + `CONSISTENT`) ⟹ kiểm phủ định (01 R9, 02 C1, 06 C3) — **cần Owner chốt**.
9. **`D18-L` bản ghi cũ `null`** ⟹ coi như chưa tin cậy (fail-closed) (01 C2, 06 R6).
10. **Câu mẫu `DUP_HELD_UNUSED` giả định sẵn** "chưa dùng được" (01 R10) ⟹ sửa câu mẫu.
11. **Breaker:** trial kẹt cả khi provider trả 400/413 (`recordCallError` bỏ qua `AiServiceContextRejectedError`); `cancelTrial` xóa cờ chung ⟹ chỉ request giữ trial được nhả (01 R8, 02 R8, 03 R5).
12. **#13:** `busy_is_unavailable` đổi cả timeout subprocess ⟹ test 422 hiện có sẽ đổi (02 R5).
13. **#14:** `_read` dừng ở 12 000 ký tự trước trang ảnh (02 R6, 03 R9).
14. **Locale hai lượt:** `completedReading` bỏ cả `parsed` khi locale lệch ⟹ "giữ lượt một" chưa xác định (01 R4, 02 R4, 03 C3).
15. **Mốc thời gian + tách gói** (05 C1, R8): hạn 30/12 — **cần Owner chốt**.
16. Cấu trúc/văn phong (04, 07): bảng tra mã, bảng truy vết #1–#16 → § → VD → MUT → task, thuật ngữ, PLAN là nguồn duy nhất người làm/thứ tự.

## Bị gạt / hoãn (lý do)

- 05 #12 hoãn luân phiên hàng đợi: **giữ** — 01/02/03 xác nhận kẹt thật khi tồn đọng hóa đơn, sửa nhỏ.
- 05 #12 bỏ `D18-L`: **giữ** — Owner đã chốt; seed demo có dữ liệu mô phỏng thật.
- 06 R5 câu mẫu có khe `{tool}`: hoãn backlog (Owner đã chốt câu mẫu; chỉ sửa câu giả định sẵn).
- 06 O1 nguồn theo trang (`MIXED`): ngoài phạm vi (đổi hợp đồng).
- 01 R7 neo số tiền Trần vs dự phòng: kiểm định bản 4 có 0 `VERIFIED` sai ở AU-4 ⟹ thêm mẫu vào bộ giữ kín, không thêm luật trừ khi trượt.

## Lượt 25 — SPEC-G4-FIX 0.6 §9 (23/12/2026, Codex `gpt-6.2-sol` high, readiness)

Báo cáo: [25](25-g4fix-readiness-0.6-codex-sol.md). 5 Critical, 14 Required, 1 Optional. Điều phối thử từng điểm trên bản thử, đo lại 154 ca cũ, 79 ca mới và bộ chấm: các số ở SPEC §9.4 không đổi.

| Điểm | Xử lý |
| --- | --- |
| 1 → 6, 8 → 17, 20 | Nhận, ghi vào §9, thêm ca hoặc sửa MUT |
| 7 (`của` + chủ sở hữu) | Nhận phần làm rõ và ca đối chứng `R11s`. Không đối chiếu chủ sở hữu với dữ kiện: không khớp thì đã là `SILENT` |
| 18 (lên v8) | Không nhận: `analysis-context-v7` chưa từng vào `dev` hay `main`, nên không có bản lưu v7 nào để đọc nhầm |
| 19 (SPEC trên `origin/dev` còn 0.5) | Không phải lỗi SPEC: prompt đã đòi bản 0.6 trên `origin/dev`; chỉ giao sau khi PR tài liệu merge |
