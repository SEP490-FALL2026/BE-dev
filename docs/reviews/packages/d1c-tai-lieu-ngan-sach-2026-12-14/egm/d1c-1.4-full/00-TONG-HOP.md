# Tổng hợp EGM đầy đủ — D1c 1.4 (10/10 vòng) — 15/12/2026

Kết luận: chưa giao code. Điều phối đã kiểm trên `origin/dev`: `BudgetAttachmentTarget = 'PROPOSAL' | 'VERSION'` + `repo.ts:300 target: row.target` (N1 vỡ typecheck — đúng); luật `group-is-private` / `group-entry-from-capability` trong `.dependency-cruiser.cjs` (đúng); `AiFeature` enum chỉ 3 giá trị (đúng); `max-params` 8, `VersionService` 8 tham số (đúng); `budget/` 25 mục; `budget-harness.ts` 398 dòng (đúng).

## Cần Owner chọn
- Q1 Nơi đặt hàm đọc ô dùng chung: (a) `src/infrastructure/spreadsheet/` [khuyến nghị] / (b) tách capability BM-10.
- Q2 Nơi đặt route tệp kỳ / mẫu chung / BM-13: controller không prefix của `attachment` + đọc `budget_attachments` qua `VersionRepo`/`CycleRepo` [khuyến nghị] / capability mới.
- Q3 N2 viết test khóa kho bằng gửi cũ, Bảo chuyển sang form ở P1-5 [khuyến nghị].
- Q4 Lưu `requestedMinor` trong `form_lines` lúc gửi [khuyến nghị].
- Q5 Đổi hợp đồng API (gửi phiên bản cần body, `ASK` cần tệp) làm FE cũ hỏng khi deploy — phối hợp FE.
- Q6 Tên migration DB-15 (`…005300`… thay `…6200/6300/7000/7100`).
- Q7 Thu gọn phạm vi (zoom-out A1–A5: mẫu chung, BM-13 pha 1, 3 cột, gộp mã lỗi) — Owner đã chốt D14-58/60; chỉ hỏi lại nếu muốn.
- Q8 Mã lỗi khóa kho khi mọi phòng duyệt + 1 phòng chờ ký: `RESERVE_LOCKED_BY_REVIEW` (D15-7) trước `LOCKED`.
- Q9 Pha 2: tách 422 tệp không đọc được vs 503 hết slot (AI-module).

## Sửa kỹ thuật (không đổi nghiệp vụ, điều phối áp vào 1.5)
N1 thêm `budget-attachment.types/dto/mapper`; constructor dùng `@Inject` thuộc tính; tên tệp điểm vào nhóm; bảng tệp chung đủ; tên tệp test cho mọi VD; `clearForm` thêm completion/removal; tệp `openapi-example-*-brv2.ts`; codec `ceiling_document_check`; lỗi miền cho 422 `formAttachmentId`; registry mảng lồng; mẫu chung loại bản đã tách/`REVISION`, chọn sheet theo `Phiên bản:`; PDF kiểm lại dưới khóa kỳ; pha 2 migration enum + 3 tệp client + hợp đồng v2; C-15 gửi `{}`; C-13 luật Σ; test đồng thời + hàng khóa `budget_attachments`; nhãn PLAN 1.5, listener BM-13 bỏ, thuật ngữ, VD/MUT gộp một bảng.
