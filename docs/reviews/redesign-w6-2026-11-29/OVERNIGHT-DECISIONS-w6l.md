# OVERNIGHT-DECISIONS — Đợt 6 rút gọn (`feat/redesign-w6l`)

> Ghi mọi tự chốt (`D-n`) không trái sổ QĐ hay `W6A-*`. `OQ-W6-20` đã đóng (Owner: shape A, thiếu `Accept-Language` ⟹ `vi`), không ghi `D-n`.

| D-n | Gói | file:line | Câu hỏi | Phương án A/B/C | Chọn + căn cứ | Cách đảo lại | Mức |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D-1 | G0 | `test/support/openapi-example-manifest.ts:1-2` | Khi thêm `BODYLESS_RESPONSES_REDESIGN_W6` + `ROUTE_ERROR_CODES_REDESIGN_PARTS` vào `openapi-example-manifest.ts` (398 dòng), tổng dòng tăng lên 399 (> 398, trái điều kiện G0 "sau ≤ trước") | A: giữ 399 (≤ 400); B: gộp dòng 1–2 JSDoc (`/**` + `The literal...`) để giữ nguyên **398 dòng** không xóa chữ; C: gộp thêm file manifest khác | **Chọn B** — giữ đúng tên export PLAN G0 (`BODYLESS_RESPONSES_REDESIGN_W6`, `SUCCESS_MESSAGES_REDESIGN`, `ROUTE_ERROR_CODES_REDESIGN_PARTS`) và giữ đúng 398 dòng (≤ 398) mà không đổi nội dung | Tách lại dòng `/**` nếu cần | tự chốt |

