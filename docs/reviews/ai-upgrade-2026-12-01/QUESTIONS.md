# QUESTIONS — Nhánh AI eval + nâng cấp (01/12/2026, bản 1.1)

## Trạng thái — Owner trả lời 01/12

| Câu | Trả lời | Còn mở |
|---|---|---|
| Q1 | **A** — 9B chỉ thành mặc định khi đạt đủ mọi tiêu chí | — |
| Q2 | **A** — spike OCR trước; bật chỉ khi đủ điều kiện + BE nhận cờ (B11 = W8-Q-AI9) | quyết bật/không sau báo cáo G7 |
| Q3 | **A** — GPU ấm 30 phút trước buổi demo | **ngày/giờ demo** (Owner báo sau); có ghim L4 trong buổi demo không |
| Q4 | **A** — 120 ca phân tích / 60 hóa đơn | — |
| Q5 | Hóa đơn thật **ngoài git** — `$EVAL_PRIVATE_DIR` (mặc định `NOTE MD/ai-eval/private/`, thư mục này không thuộc repo git nào) | — |
| Q6 | **$18** cho test, dừng hỏi ở **$15**, **giữ $12** cho demo | — |
| Q7 | **A** — khoảng bắt đầu ngày 1 ⟹ tháng đó, còn lại `NEEDS_CHECK`; luật đã ghi ở tài liệu đợt 8 (W8-Q-AI8) | — |
| Q8 | E2E ≥ 90 % + tầng thô ≥ 85 % | — |
| — | Lời gọi model phân tích **luôn tiếng Việt**; BE chỉ dịch nhãn cố định hiển thị theo `Accept-Language` | — |

Phần dưới giữ nguyên nội dung câu hỏi bản 1.0 làm lịch sử.

---

Mỗi câu có đề xuất; Owner trả lời theo mã (vd. "Q1 = A"). Câu chưa trả lời ⟹ agent làm theo đề xuất **trừ** các chỗ ghi "chặn".

## Q1. Tiêu chí nhận Qwen3.5-9B làm model mặc định

| Phương án | Nội dung |
|---|---|
| **A (đề xuất)** | Nhận 9B chỉ khi **đủ cả**: (1) có nhóm mà 4B + prompt tốt nhất vẫn < 90 % và 9B đưa nhóm đó lên ≥ 90 % (hoặc +5 điểm); (2) không nhóm nào tụt > 2 điểm; (3) VERIFIED sai vẫn 0; (4) khởi động lạnh + lần gọi đầu < 105 s (hạn dịch vụ) trên L4; (5) p90 ấm ≤ 2× 4B; (6) chi phí một E2E ≤ $2; (7) chạy được trên GPU 24 GB với `--ctx-size 32768` (O1); (8) giấy phép Apache-2.0 đã kiểm trên model card. |
| B | Nhận 9B nếu tổng điểm cao hơn, bất kể chi phí/độ trễ. |
| C | Giữ 4B, không thử 9B (tiết kiệm ≈ $4). |

Lý do A: 4B đã 90,5 % relation khi bỏ TERM và TERM chuyển sang code ở đợt 8; 9B chỉ đáng khi giải được thứ prompt không giải được.

## Q2. OCR cho PDF quét — có hay không

| Phương án | Nội dung |
|---|---|
| **A (đề xuất)** | Làm **spike đo** (G7, ≈ $0,2) rồi mới quyết. Chỉ bật khi: giá trị đề xuất đúng ≥ 90 % trên INV-SCAN, thêm ≤ 10 s/trang trên CPU, ảnh container thêm ≤ 300 MB, **và** BE đã nhận cờ "chữ từ OCR" (B11, mọi ô tối đa `NEEDS_CHECK`). Trước khi có B11: OCR chỉ trên app dev, mặc định tắt. |
| B | Không OCR: PDF quét giữ 422 → `NOT_READABLE`, UI nói "tệp quét, hãy nhập tay"; nhóm INV-SCAN đo "xử lý đúng" = 100 %. |
| C | Bật OCR ngay không cần cờ BE (rủi ro VERIFIED sai — **không khuyến nghị**). |

Ghi chú: thêm trường vào trả lời là phá vỡ (BE `strictObject`) ⟹ B11 cần một đợt BE nhận trường tùy chọn trước.

## Q3. GPU ấm cho ngày demo

| Phương án | Nội dung |
|---|---|
| **A (đề xuất)** | Redeploy app demo với `AI_DEMO_WARM=1` (`min_containers=1`) **~30 phút trước** buổi demo, gọi `/v1/warmup`, kiểm `/healthz` + một lượt phân tích và một F4 mẫu; xong buổi redeploy không cờ. Chi phí = số giờ GPU ấm × giá L4 (xem `uv run modal billing rates`), dự kiến vài đô cho 2–3 giờ. Ghi vào runbook G10. |
| B | Không ấm, chấp nhận lần đầu lạnh (~10–110 s; có thể `AI.PROVIDER_TIMEOUT` rồi tự thử lại). |
| C | Ấm cả ngày (đắt, không cần). |

Cần Owner cho biết: ngày/giờ demo, và có cho phép ghim GPU L4 (không rơi sang L40S đắt hơn) trong buổi demo không.

## Q4. Cỡ bộ dữ liệu

| Phương án | Nội dung |
|---|---|
| **A (đề xuất)** | ≥ 120 ca phân tích (đủ N tối thiểu từng nhóm SPEC §3.1, ≈ 300 nhiệm vụ relation, ≥ 30 cặp, ≥ 80 khe hỏi) và ≥ 60 hóa đơn (24 tổng hợp cũ + 9 công khai + ≥ 10 thật + ≥ 15 GTGT VN + ≥ 8 quét + ≥ 12 âm tính). Một E2E ≈ $1,3. |
| B | Đúng mức tối thiểu đề bài: 100 ca + 40 hóa đơn (nhiều nhóm sẽ "chưa đủ mẫu", 90 % trên 10 ca dao động ±10 điểm). |
| C | Lớn hơn (200 ca + 100 hóa đơn): chắc số hơn nhưng E2E ≈ $2,5, ít vòng hơn trong $18. |

## Q5. Nơi giữ hóa đơn thật và dữ liệu thật

**Đề xuất:** để ngoài git ở `NOTE MD/ai-eval/private/` (trỏ bằng `EVAL_PRIVATE_DIR`); chỉ gửi tới model tự vận hành trên app dev; báo cáo
chỉ ghi mã tệp + số tổng. Không commit kể cả repo private. Owner xác nhận hoặc chọn nơi khác.

## Q6. Trần chi phí nhánh

**Đề xuất:** $18 trong tháng 12 (dừng hỏi ở $15), phần còn lại của $30 cho app demo và E2E đợt 8. Owner xác nhận, hoặc cho biết dự kiến
dùng app demo bao nhiêu trong tháng 12 để chỉnh.

## Q7. Kỳ dịch vụ dạng khoảng ngày (biên lai SaaS thật: "Nov 1 – Dec 1, 2026", "01/11/2026 – 30/11/2026") — **luật nghiệp vụ**

| Phương án | Nội dung |
|---|---|
| **A (đề xuất)** | Khoảng bắt đầu ngày 1 ⟹ tháng của ngày bắt đầu; khoảng khác ⟹ `NEEDS_CHECK`. Là việc BE (B10), đợt 8 hoặc sau. |
| B | Mọi khoảng ⟹ `NEEDS_CHECK` (giữ như hiện tại); khi đó INV-PER tính khoảng là "đúng khi NEEDS_CHECK". |

## Q8. Tầng nào là tầng nghiệm thu

**Đề xuất:** ngưỡng 90 % tính ở **E2E sau hậu kiểm BE** (đúng thứ người dùng thấy), đồng thời yêu cầu tầng thô của model ≥ 85 % mỗi nhóm
(trừ TERM đã sang code) để BE không gánh lỗi model âm thầm. Phương án khác: 90 % ở cả hai tầng (khó hơn, có thể phải lên 9B).

## Tự chốt (không cần Owner, ghi để biết)

- `schemaVersion` giữ nguyên; tinh chỉnh grammar đi theo `promptVersion` (BE kiểm `schemaVersion` bằng `z.literal`).
- Nhiệt độ 0 hay 0,2 chọn theo số đo G4.
- Harness để trong repo AI `eval/harness/` (Node, không npm dep), chấm một chỗ cho cả hai vòng.
- Vòng nháp prompt có thể chạy llama-server local CPU (miễn phí); số chính thức chỉ đo trên GPU Modal.
- (1.1) Người/phòng eval tạo qua API trên **DB local** (không đụng môi trường dùng chung); `REQUEST_OPEN_NEW_LIMIT` nâng lên 20 kèm lý do
  trong lượt chạy rồi trả về; mỗi lượt E2E seed lại DB.
- (1.1) Ngữ cảnh ghi trước R0' không phát lại sau R0' (TERM rời `relationTasks` ⟹ dấu vân tay đổi); vòng nhanh dùng bộ ghi ở R0'.
- (1.1) Few-shot không có ví dụ TERM (đợt 8 không gửi TERM cho model).
