# PROMPT cho coder — `ci-do-1.2`: `seed-rerun` VD-4/VD-5 đỏ theo ngày (đọc chữ PDF bỏ sót luồng kết thúc bằng `\r`)

> 14/12/2026. Điều phối đã tìm nguyên nhân (đọc log + thử trên máy). Nhánh riêng `fix/pdf-text-stream-end` từ `origin/dev`, **không** làm trong nhánh Đợt 1 / Đợt 1b.
> Lệnh kiểm, mục bỏ, dừng phiên, CI đỏ: như SPEC dọn code 3.1 §7–§8 (`docs/reviews/packages/don-code-2026-12-12/SPEC.md`).

## Hiện trạng (đã kiểm)

- CI `integration (2)` đỏ ở `dev` `dc0e4786a` và `main` `c0cab601a` (chạy 00:16–00:24 giờ VN 14/12), cùng code đã xanh ở `be783e13e` (23:05 VN 13/12):
  `seed-rerun.integration-spec.ts` › `VD-4 & VD-5` — `Expected substring: "Hóa đơn giá trị gia tăng"`, `Received string: ""`.
- `extractPdfText` (`src/cli/seed/steps/pdf-builders.ts:94`) cắt luồng bằng regex `/stream\r?\n([\s\S]*?)\r?\nendstream/g`. Khi byte cuối của dữ liệu nén **là `\r`** (0x0D),
  regex nuốt byte đó làm dấu kết thúc ⟹ dữ liệu thiếu 1 byte ⟹ `inflateSync` lỗi ⟹ `decodePdfStream` trả chuỗi thô ⟹ luồng chữ hoặc CMap bị bỏ ⟹ chữ rỗng.
  Dữ liệu nén đổi theo ngày in trên PDF (`issuedOn = ctx.today`) nên đỏ theo ngày.
- Thử trên máy (`invoicePdf` 372 tổ hợp ngày tháng 12/2026 × mã × kỳ): **3/372 rỗng**, cả 3 đều có luồng kết thúc bằng `\r`:
  `2026-12-01 W9-INV-FIGMA-202609`, `2026-12-10 W9-INV-FIGMA-202609`, `2026-12-26 W9-INV-GITHUB-202609` (vendorName `Atlassian`, productName `Jira Standard`, quantity 8,
  unitPrice `212000`, netAmount `1696000`, servicePeriodMonth theo mã).
- `extractPdfText` chỉ được test dùng (`pdf-builders.spec.ts`, `test/support/seed-v6-queries.ts`) — sản phẩm không bị ảnh hưởng.

## Việc

- **V1 (TDD).** Thêm vào `src/cli/seed/steps/pdf-builders.spec.ts` một `it.each` với đúng 3 tổ hợp trên: `extractPdfText(pdf.bytes)` chứa `Hóa đơn giá trị gia tăng` và mã hóa đơn.
  Chạy thấy đỏ trước khi sửa.
- **V2.** Sửa `extractPdfText` để lấy dữ liệu luồng **đúng theo `/Length`** của từ điển luồng (số nguyên ngay trước `stream`): bắt đầu sau `stream\r\n` hoặc `stream\n`, lấy đúng
  `Length` byte. Từ điển không có `/Length` dạng số trực tiếp ⟹ giữ cách cũ cho luồng đó. Không đổi `decodePdfStream`, `parseToUnicodeCMap`, `extractTextOperators`, không đổi
  `render`/`invoicePdf`. Không đổi kỳ vọng nào của `seed-rerun` hay `pdf-builders.spec.ts`.
- **V3.** Lệnh máy: `pnpm typecheck`, `pnpm exec eslint src/cli/seed/steps/pdf-builders.ts src/cli/seed/steps/pdf-builders.spec.ts`,
  `pnpm exec jest src/cli/seed/steps/pdf-builders.spec.ts` (xanh), `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`.
- **V4.** Push nhánh; `gh workflow run ci.yml --ref fix/pdf-text-stream-end` và `gh workflow run nightly.yml --ref fix/pdf-text-stream-end -f ref=$(git rev-parse HEAD)`.
  Đạt = CI 8/8 + nightly 6/6.

## LUẬT CỨNG

Chỉ sửa 2 tệp `pdf-builders.ts`, `pdf-builders.spec.ts` (+ `PROGRESS-1.2.md` dưới `docs/reviews/packages/ci-do-2026-12-13/`). Không nới test. Push chỉ nhánh này; không mở PR,
không merge. Commit không attribution AI. Báo cáo: `PROGRESS-1.2.md` (commit, lệnh, link CI + nightly) + một dòng `logs.txt` `<dd/mm hh:mm> fix/pdf-text-stream-end <SHA 7> <CI> <nightly x/6> <số D-n>`.
