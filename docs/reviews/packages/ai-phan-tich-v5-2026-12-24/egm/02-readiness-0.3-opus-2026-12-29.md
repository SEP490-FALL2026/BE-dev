# Soát xác nhận — SPEC-ARA-V5 0.3, PLAN-ARA-V5 0.3

- **Người soát:** Opus thay Codex (`D25-24`), 29/12/2026. Chỉ đọc.
- **Mã đối chiếu:** AI-module `origin/main` `402b1e6`; BE `origin/dev` `80d0bea44`; công cụ chấm `origin/tests/ai-fix-audit-1218`.
- **Cách kiểm:** đọc mã, in toàn bộ mục quan hệ của ba bộ đã lộ (33 + 35 + 100) và dò tay theo bảng 3.2, 3.3. Không chạy test, không gọi AI, không mở `holdout-3/`.

**Kết luận: CHƯA ĐẠT, còn gần. 0 Critical, 3 Required**, đều sửa bằng chữ trong tài liệu. T1, T2 và sáu test BE giao được ngay. P2, T3 (viết prompt) chờ A-2, A-3. Bước đo chờ A-1.

## 1. Required

| id  | Chỗ                                              | Vấn đề và bằng chứng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Sửa nhỏ nhất                                                                                                                                                                                                                                                  |
| --- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-1 | SPEC mục 1 và 5; PLAN mục 4 (K-4 đóng nửa chừng) | Bảng ghi "ca thuận" nhưng `tune/`, `tune-2/` **tính cả ca lỗi**. `case-map.json` đánh dấu `ERROR` cho `TN-ARA-04`, `TN-ARA-22`, `HO-ARA-20`; `labels.json` của hai bộ không có trường này nên `cham-moc.ts` không bỏ ra. Công cụ chấm ở chế độ `REPORT` đọc `case-map.json`, nên mẫu số ca thuận là **31** và **34**, không phải 33 và 35. PLAN lại bắt công cụ "ra đúng bảng SPEC mục 1", nên bước 0c sẽ báo lệch dù không có lỗi, và ngưỡng `≥ 27/30`, `≥ 29/30` không khớp số công cụ in ra.                                                             | Viết lại theo ca thuận. Tính tay, nếu ba mẫu lỗi đó đang đúng sau BE: v4 `tune/` 25/31, `tune-2/` 28/34; ngưỡng thành **≥ 25/28** (bỏ thêm ba mục nhãn cũ) và **≥ 28/29** (bỏ thêm năm mục `TERM`). Chạy lại `cham-moc.ts` có đọc `case-map.json` để chốt số. |
| A-2 | SPEC 3.2, ô `claim`; PLAN P2 mục 3               | **Một câu nói cả hai điều** thì chọn gì? `TN-ARA-17` _khong dung BackupBox va chua duoc cap tai khoan_, `TN-ARA-21` _never used ChartPulse and do not hold an active license_, nhãn đều `CONTRADICTS`. `NONE` "gồm _không dùng_", PLAN nói _không dùng_ ⟹ `SILENT`; luật ưu tiên chỉ nói về **nhiều câu**. Đọc theo hướng đó thì hai mẫu sai nhãn, trong khi `tune/` không được giảm. BE giữ `CONTRADICTS` cho dạng này (`analysis-holding.policy.ts:342-346`). `H2-ARA-13`, `-14`, `-15` cùng dạng (_không cần_ + _đã bị xóa / thu hồi_), nhưng BE vẫn bỏ. | Thêm vào 3.2 và P2: "trong cùng một câu, vế có / không có thắng vế không dùng, không cần". Đưa một ví dụ vào prompt.                                                                                                                                          |
| A-3 | PLAN P2 mục 1 và phần ví dụ (K-3 đóng nửa chừng) | Chỉ nêu hai dạng nhãn `Tên (plan: Gói)` và _Đang giữ Tên_. Nhãn BE gửi thật do `modelToolLabel` dựng (`analysis-tool-names.policy.ts:162`): **tên trần** khi không có gói, và có thể kèm `(aliases: …)`. Mọi mục `DEPT_HAS_EQUIVALENT` của `holdout-2/` là tên trần (`Velnori 203`). Các bộ cũ còn _Phòng có …_, _Department has …_, _Đã đánh giá gói tương đương …_. Prompt theo PLAN không dạy AI rằng với tên trần, nghĩa của fact nằm ở `code`.                                                                                                         | Liệt kê đủ: tên trần, `(plan: …)`, `(aliases: …)`, các tiền tố cũ. Ghi "nghĩa lấy từ `code`, không từ nhãn". Ít nhất một ví dụ `DEPT_HAS_EQUIVALENT` với tên trần.                                                                                            |

## 2. Các mã của báo cáo 01

| Mã                                    | Trạng thái                                                         |
| ------------------------------------- | ------------------------------------------------------------------ |
| D-1, D-2 (Critical)                   | **Đóng.** Bảng 3.3 khớp BE; ngoại lệ phủ định chung có ở 3.2 và P2 |
| D-3, D-5, D-6, D-7                    | Đóng                                                               |
| D-4                                   | Đóng bốn ý cũ; còn ca một câu hai vế (A-2)                         |
| K-1, K-2, K-5                         | Đóng; tệp và dòng test đều có thật                                 |
| K-3                                   | Ba ví dụ sai đã nêu đúng; dạng nhãn còn thiếu (A-3)                |
| K-4                                   | Có script và mốc; mẫu số còn lệch (A-1)                            |
| R-1 → R-6                             | Đóng                                                               |
| Nit (D-8 → D-11, K-6 → K-8, R-7, R-8) | Đã xử lý hoặc không cần làm                                        |

## 3. Bảng 3.2, 3.3 so với luật BE và nhãn

**Với BE:** 90 tổ hợp không còn ô nào lệch chiều. `SAME_GROUP_HELD` theo `analysis-postcheck.policy.ts:138-143`, `:153`; `DEPT_HAS_EQUIVALENT` theo `:141`; `EQUIVALENT_ASSESSED` theo `:154-155` và chặn người ngoài ở `:133`, `:167`.

**Các mẫu khó:**

| Mẫu                                        | `about` + `claim`                                                                | Ra                                    | Nhãn |
| ------------------------------------------ | -------------------------------------------------------------------------------- | ------------------------------------- | ---- |
| `HO-ARA-02`, `13`, `16`                    | `DEPARTMENT` + `HAS_NOT` (phủ định chung)                                        | `CONTRADICTS`                         | khớp |
| `HO-ARA-09` (fact phòng)                   | `DEPARTMENT` + `HAS_NOT` (phủ định chung)                                        | `CONTRADICTS`                         | khớp |
| `HO-ARA-07`, `12`, `27`, `28`; `TN-ARA-13` | `DEPARTMENT` + `HAS`                                                             | `CONSISTENT`                          | khớp |
| `TN-ARA-20`                                | `SELF` + `HAS_NOT` (người được xin cho)                                          | `CONTRADICTS`                         | khớp |
| `H2-ARA-10`                                | `SELF` + `HAS_NOT`                                                               | `CONTRADICTS`                         | khớp |
| `H2-ARA-33`                                | `NOT_A_TOOL`                                                                     | `SILENT`                              | khớp |
| `H2-ARA-37`, `41`                          | mỗi công cụ một kết luận; Dramlo không nhắc                                      | đúng cả ba mục mỗi mẫu                | khớp |
| `H2-ARA-44`                                | Velnori `SELF` + `HAS_NOT`; Kestwin `DEPARTMENT` + `HAS`; Dramlo không nhắc      | `CONTRADICTS`, `CONSISTENT`, `SILENT` | khớp |
| `H2-ARA-45`                                | Kestwin `SELF` + `HAS_NOT`; Dramlo `DEPARTMENT` + `ASSESSED`; Velnori không nhắc | `CONTRADICTS`, `CONSISTENT`, `SILENT` | khớp |

**Mẫu bảng ra sai nhãn:** trong các mục BE có gửi, chỉ ba mục nhãn cũ SPEC đã loại: `TN-ARA-06`, `-11`, `-19`. `TN-ARA-17`, `-21` chỉ đúng khi đọc theo A-2.

## 4. Coder làm được chưa

| Task      | Kết quả                                                                                                                                                                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1        | Được. `quote` đứng trước trong dict của `schema_v2.py:33-36`                                                                                                                                                                                                                                  |
| P2, T3    | Chờ A-2, A-3                                                                                                                                                                                                                                                                                  |
| P3        | Được. README dòng 30, 84 đúng; `v2`, `v3` không nơi nào nhập                                                                                                                                                                                                                                  |
| T1, T2    | Được. `Quote`, `RequestRef`, `RelationKey`, `PairRef`, `QuestionSlot`, `Reading`, `PairReading` đều có trong `contract_v2.py`; `_stub_analysis` đúng chỗ. BE không gửi `TERM` ở cả đường cá nhân lẫn nhóm; yêu cầu mẫu của hợp đồng có một fact `TERM`, và luật "mã khác ⟹ `SILENT`" phủ được |
| G-1 → G-6 | Được. Hàm và chỗ sửa có thật; lần theo mã, G-1, G-2, G-3 ra đúng kết quả và đột biến đổi kết quả                                                                                                                                                                                              |

## 5. MUT ↔ VD

MUT-1 → MUT-6 đều đỏ ở VD đã ghi. "Mười một ô khác `SILENT`" đúng: 4 + 3 + 4. 3 × 5 × 6 = 90 đúng.

## 6. Ngưỡng mục 5

Không tự mâu thuẫn, trừ A-1. Đã kiểm: `NEW` 67/74 = 90,5 %, trần 69; `REUSED` 18/20; `holdout-2/` ca thuận có 74 + 20 = 94 mục.

## 7. Góp ý nhỏ

- Trần `check-1/` ≥ 95 % nên đo **từng tầng**: cổng là 90 % từng tầng, tầng nhỏ có thể có trần thấp hơn cổng.
- Recall ≥ 80 % nên ghi "từng tầng" như SPEC-G4 §1.1. `REUSED` chỉ có 5 `CONSISTENT` và 5 `CONTRADICTS`: hụt hai mục cùng loại là trượt dù đạt 18/20.
- `NOT_MENTIONED` nên ghi "không câu nào nhắc, kể cả phủ định chung", để không lệch với ô `quote`.
- `quote = ""` ra `SCHEMA_MISMATCH` do kiểu `Quote` (`min_length=1`), không ra `SILENT` như 3.3 viết. Chỉ `null` và toàn khoảng trắng mới tới luật.
- `test_analysis_app.py`, hai ca `SCHEMA_MISMATCH` dựng từ golden (`extra`, `pairs` rỗng): ở T vẫn xanh nhưng vì lý do khác. Nên dựng lại từ câu trả lời của model.
- `tests/test_prompts.py:10` cũng phải đổi import; PLAN chỉ nêu dòng 150.
- Bảng G nên ghi tệp test đích và ô AI trả. Ví dụ G-4: mô tả _Team reporting seat_, số lượng 3, đơn giá 20.00, thành tiền 60.00.
- Test "ví dụ không trùng câu" nên nêu chiều so: tách câu của `labels.json`, kiểm từng câu không nằm trong `SYSTEM_PROMPT`.

## Chưa kiểm được

- Số "qua BE" và "trần" ở SPEC mục 1: không chạy lại. Các số 25/31 và 28/34 ở A-1 là phép trừ, dựa trên giả định ba mẫu lỗi đang đúng sau BE.
- G-4, G-5, G-6 và mọi đột biến ở BE: dựa vào lượt chạy của điều phối.
- Prompt mới chưa có nên chưa soát được chữ.
