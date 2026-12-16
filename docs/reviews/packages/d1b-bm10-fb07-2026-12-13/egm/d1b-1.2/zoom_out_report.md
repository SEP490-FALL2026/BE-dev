# Stage 5 — Initial Zoom Out — Đợt 1b SPEC 1.2 (13/12/2026)

Target: `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1b-1.2.md`. Reviewer Sonnet, Goldfish riêng.

## egm-inventive-catalyst (REVIEW)

Không mâu thuẫn với quyết định Owner. Đã kiểm khớp: `send` khóa năm (`version.service.ts:80`) rồi `requireWithinAnnualCeiling` (`:81`); `issue` khóa phiên bản + năm
(`version-issuance.service.ts:113-114`); `ObjectStoragePort` chỉ có `readPrefix`; `HTTP_TOO_MANY_REQUESTS` có (`common-errors.messages.ts:51`); binder `target === 'PROPOSAL'`;
tệp tối đa `DOCUMENT_MAX_SIZE_MB` 10 (`budget-attachment-declaration.service.ts:55`), zip guard 20 MB.

1. **Major — đọc tệp hai lần (`form-check` rồi nộp); khóa "một lần đọc mỗi người" chỉ trong bộ nhớ, chỉ cho `form-check`:** nhiều instance thì không giữ được; nộp/nộp lại không
   giới hạn, trái chữ D13-43 "1 lần đọc/người". Đề xuất: khóa tư vấn Postgres theo người phủ cả ba đường, hoặc ghi rõ khóa trong bộ nhớ là bảo vệ tốt nhất cho một instance.
2. **Nit — §3.1.6:** nói rõ dòng `formLines` lấy từ khóa tệp bất biến (không có khe kiểm-rồi-dùng).
3. **Nit — §3.1.1:** `assertZipUncompressedSize` hiện nhận `Buffer` (`employee-import-xlsx.service.ts:119`); đổi sang `Uint8Array` không phải dời thuần — `Buffer.from` ở biên.
4. **Nit — §3.2:** thêm mô tả OpenAPI của route `issue` nói chặn ở gửi, chỉ cảnh báo ở ký, có `warnings`.

## egm-zoom-out

Kết luận: **PASS có sửa** — 0 Blocker, 3 Major, 4 Nit.

- **M1 — `readObject` + HeadObject trùng `readPrefix`:** port đã có `readPrefix(key, length)` (`object-storage.port.ts:43`, adapter `:93-106`); `catalog/contract/document.service.ts:412`
  đọc cả tệp bằng `readPrefix(key, Math.min(sizeBytes, maxBytes))`; `sizeBytes` đã bị chặn ở khai báo (`DOCUMENT_MAX_SIZE_MB`). Đề xuất dùng `readPrefix(finalObjectKey, sizeBytes)`,
  bỏ `readObject`, `ObjectTooLargeError`, sửa fake/mock/spec ⟹ U2 bỏ.
- **M2 — danh sách `formTotalMinor`, `formLineCount` chưa thiết kế:** `form_lines` JSONB, Prisma không chiếu trường lồng ⟹ danh sách phải tải 200 dòng mỗi hàng. Đề xuất (a) thêm
  2 cột vô hướng `form_total_minor BIGINT`, `form_line_count INT` cùng migration (khuyến nghị), (b) biểu thức `jsonb_array_length`. SPEC phải chọn — **hỏi Owner**.
- **M3 — khóa trong bộ nhớ + 429 ném tay là cơ chế riêng:** repo đã dùng `@Throttle({ default: { limit, ttl } })` (`auth.controller.ts:174,206`, `device-enrollment.controller.ts:27`);
  bản đồ trong tiến trình sai khi nhiều instance, nộp/nộp lại không có khóa. D13-43 là quyết định Owner ⟹ đổi cơ chế, không đổi quyết định — **hỏi Owner**.
- **N1:** zip guard nhận `Buffer`; nêu chỗ chuyển `Buffer.from`. **N2:** dời thuần code + test; data-import bọc bằng một `catch`; U1 "xong khi" thêm kỳ vọng `reason`.
  **N3:** ngữ pháp ô ở §3.1.4 trùng VD-38/39 — để ở spec của policy. **N4:** ba kiểu lệch cùng lúc (VD-33) — ghi tài liệu FE là lỗi dây chuyền.
- **Dùng lại:** sàn ở `budget.policy.ts` mở rộng `belowCarriedOver`/`carriedOverShortfall` thêm khoản chờ (không viết hàm song song); `CarriedOverContributions` đã inject ở
  `version-figures.service.ts:20`, `baseline-flags.service.ts:24`; nhãn Tổng lấy từ `BUDGET_PROPOSAL_TEMPLATE`.
