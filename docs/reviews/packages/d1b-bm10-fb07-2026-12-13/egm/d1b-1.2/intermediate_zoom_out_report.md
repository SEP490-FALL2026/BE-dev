# Stage 8 — Intermediate Zoom Out — Đợt 1b SPEC 1.2 (13/12/2026)

Reviewer `egm-zoom-out` (Sonnet). Kết luận: **PASS nếu áp các sửa**, 0 Blocker mới. Phần lớn phát hiện Stage 5–7 quy về 3 gốc; một thay đổi mỗi gốc là đủ.

## Thiết kế gọn hơn (đề xuất áp)

1. **Đọc qua `readPrefix` + trần BM-10 thấp** — bỏ `readObject`, `ObjectTooLargeError`, task U2. `readPrefix(key, length)` có sẵn (`object-storage.port.ts:43`, adapter `:93-106`);
   `document.service.ts:412` đọc cả tệp như vậy; `sizeBytes` đáng tin vì lúc hoàn tất `upload-inspection.ts:61` kiểm `contentLength === sizeBytes`. Hằng số `BM10_MAX_BYTES` ~1 MB
   (`sizeBytes` lớn hơn ⟹ `FILE_UNREADABLE` trước khi đọc); zip guard truyền `maxBytes` ~5 MB (tham số có sẵn). Xử lý B2, B3 của Stage 7, M1 của Stage 5.
2. **U1 nhỏ:** chỉ dời zip guard + hằng số + `openWorkbook`; data-import bọc một `catch`, giữ `reason`. Seed đã dùng exceljs (`file-builders.ts`, `bm10-template.fake.ts`).
3. **Một hàm sàn thuần cho cờ, `send`, `issue`:** `budget.policy.ts:204-214` có `belowCarriedOver`/`carriedOverShortfall(version, floor)`; cờ giữ `carriedOver` (Đợt 1),
   `send` + `warnings` truyền `carriedOver + pending` (`CarriedOverContributions.pendingOf/pendingMany`, `budgets.extension-points.ts:16-17`); sửa mô tả cờ "chỉ tính carriedOver; gửi còn
   tính khoản chờ". Không đụng `BaselineFlags.of`. Gỡ Stage 7 B1 **không cần hỏi Owner**.
4. **Khóa:** giữ khóa trong bộ nhớ theo người cho `form-check` (D13-43 đúng chữ), nhả trong `finally`, ghi "một instance". `@Throttle` đếm theo IP
   (`credential-throttler.guard.ts:17-22`), không thay được — chỉ là tùy chọn thêm cho nộp/nộp lại.
5. **Một service kiểm chung** cho nộp và `form-check` (`check(actor, attachmentId, amount?)`); không đọc kho trong `runner.run`; `form-check` 404 cố ý giấu tồn tại.
6. **Sửa VD tại chỗ:** VD-33, VD-34 thêm số đề nghị + đủ `problems` (chỉ VD-34 sửa mới giết MUT-2; VD-32 không giết); VD-49 thêm `carriedOver`; thêm 3 VD: `finalObjectKey`
   null, tệp > `BM10_MAX_BYTES`, `warnings: []`.

## Không đáng làm

Khóa tư vấn Postgres, semaphore, worker thread; 2 cột vô hướng (danh sách tính `formTotalMinor`/`formLineCount` từ JSON trong mapper — dữ liệu rất nhỏ); VD cho mọi yêu cầu,
mục mới dài; định nghĩa mọi thuật ngữ (chỉ 6 dòng chú giải); lọc tiêm công thức (không có đường xuất).

## Bỏ sót của các reviewer trước

- **Major:** áp nửa vời mục 1 thì mock `upload-inspection.spec.ts:12-20` và fake đổi vô ích — áp trọn.
- **Major:** `formLines` lưu tiền dạng chuỗi thập phân, DTO dùng kiểu tiền chuỗi có sẵn (`budget.dto.ts:236`).
- **Major:** `warnings` dùng `pendingMany(pairs, tx)` một lần cho cả lô.
- **Major:** test: chỉ sửa builder trung tâm (`budget-harness.ts`, `builders/budget.builder.ts`, `flows/flow-budget.ts`, `budget-files.ts`), danh sách còn lại là "kiểm nếu đỏ".
- **Nit:** tài liệu FE nói ba kiểu lệch có thể dây chuyền; U1 giữ `reason`; prompt không mở rộng.
