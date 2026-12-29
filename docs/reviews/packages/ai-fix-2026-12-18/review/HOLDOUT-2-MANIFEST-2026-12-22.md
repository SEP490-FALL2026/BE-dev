# Bộ giữ kín Gói 4 — công bố hash (G4-H) — 22/12/2026

Người dựng và điều phối: chat 23. SPEC-G4 0.2.6 §4.1, §4.2. Nội dung bộ nằm ngoài mọi repo; coder không được đọc. Tệp này chỉ công bố hash và số lượng.

| Bộ | Vai trò | SHA-256 của `MANIFEST-ALL.sha256` |
| --- | --- | --- |
| `holdout-2/` | Bộ chấm G4-S | `2259c64c9ae8a8a316f323d629f04fd39840e5cc20dfa136a4b8ddd3e2b5dd60` |
| `holdout-3/` | Dự phòng, dùng khi `holdout-2/` đã lộ | `40c7e40b97c5e488986fd3ed9b3fd7044af62ef5183647a30fc41d0eae1b8a63` |

`MANIFEST-ALL.sha256` gồm ba dòng, mỗi dòng là SHA-256 của `MANIFEST.sha256` ở `invoice/`, `ceiling/`, `access_request/`; mỗi tệp đó phủ `labels.json`, sidecar và mọi PDF của tính năng.

| Tính năng | Mẫu mỗi bộ | NEW HAPPY | NEW ERROR | REUSED HAPPY | REUSED ERROR |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hóa đơn | 60 | 40 | 5 | 10 | 5 |
| Trần | 40 | 24 | 4 | 9 | 3 |
| Phân tích | 78 | 52 | 3 | 20 | 3 |

## Đã kiểm

- `check_set.py`: sáu phần đều thoát 0, gồm tái sinh đúng từng byte, số học, ngưỡng §4.2 và không trùng nội dung với hai bộ chỉnh.
- Phân tích: 156/156 mẫu cho cùng payload khi chạy `composeAnalysisContext` của BE `92e03ab4c`, và cùng kết quả `TERM` với `termReadingOf`. Sau lượt đó chỉ sửa chữ của sáu mẫu, `check_set.py` đã chạy lại.
- Soát nhãn vòng 1 (Codex `gpt-6.3-astra` high, khác bên sinh): đọc 324/324 mẫu của bản trước khi sửa; các điểm Required đã sửa.
- Soát nhãn vòng 2 (Opus, `D22-38`): đọc 59 mẫu Phân tích mới hoặc đã sửa câu, nhãn khớp 100 %; hai câu còn hai nghĩa ở `holdout-3/` đã sửa.

## Chưa kiểm

- Phần vẽ lại của Hóa đơn và Trần sau vòng 1 (khung dòng kỳ dịch vụ, vách cột, số thứ tự thẻ, vị trí ngày ký) chỉ có điều phối xem ảnh và `check_set.py`; giá trị nhãn không đổi.
- Chưa chạy bộ chấm hay AI thật trên hai bộ này.

Sửa bất kỳ tệp nào của bộ sau thời điểm này ⟹ hash đổi, phải công bố lại trước khi coder nhận G4-FIX.
