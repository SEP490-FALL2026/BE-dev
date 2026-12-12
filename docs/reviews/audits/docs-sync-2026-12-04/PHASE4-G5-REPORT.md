# PHASE4-G5-REPORT — vẽ lại ERD (nhóm G5, 04/12/2026)

Skill dùng: `drawio:drawio` (quy ước vẽ, PNG), `superpowers:verification-before-completion` (chạy checker thật và mở PNG trước khi báo), `docs-sync-check` (đối chiếu QĐ-135l với README/mô tả). Không commit, không push, không xóa file.

## Căn cứ
`QĐ-135l`, `OWNER-ANSWERS.md` M-14 và M-15, `DOCS-SYNC-PLAN.md` §3.8, Luật vẽ 6 điểm. Quan hệ, bội số, tên bảng, cột, kiểu, nullable, loại FK kiểm với Prisma thật (`Code/coord-1204/prisma/models`, = `origin/dev`).

## File sửa (tất cả trong `Docs/ERD/`)
- Hình/tài liệu sinh: `SaaS-Sentry-Conceptual-ERD.drawio` + `.drawio.png` + `.export-manifest.json`; `CONCEPTUAL ERD - DANH SÁCH ENTITY.md`; `logical/LOGICAL-ERD.drawio` + `.drawio.png` + `.export-manifest.json`; `logical/LOGICAL-ERD.md`, `-ENTITY-DESCRIPTIONS.md`, `-MAPPING.md`; `README.md`.
- Nguồn/bộ công cụ viết lại: `tools/generate-conceptual-erd.py` (mô hình 24 thực thể + 40 quan hệ, bố cục lưới chọn bằng ủ mô phỏng), `tools/conceptual_text.py`, `tools/conceptual_template.md`, `tools/build-conceptual-md.py`, `tools/check-erd-consistency.py`, `tools/logical_erd_model.py` (35 bảng + 57 quan hệ + `GRID`), `tools/generate-logical-erd.py` (dựng hình bằng `erd_drawio.Router`, bỏ ROUTES tay cũ), `tools/check-logical-erd.py` (gate 28–35 bảng, 40–70 quan hệ), `tools/check-logical-erd-prisma.py` (nay đọc Prisma thật trong `Code/coord-1204`, không còn dùng inventory/`git show`), `tools/export-erd-png.py` (thêm target `logical`), `tools/test_check_erd_consistency.py`, `tools/test_check_logical_erd.py` (mutation test viết lại).
- Không tạo file mới nào ngoài báo cáo này.

## Conceptual ERD v6.0 — 24 thực thể, 40 quan hệ
- 24 hộp đúng danh sách `QĐ-135l`, **không Contract**, có hộp **AI Analysis**; không cột, không bảng nối. Tên hiển thị tiếng Anh (`QĐ-105d`); mô tả tiếng Việt ở `.md` (thực thể, ma trận quan hệ có Crow's Foot, ánh xạ Prisma, quan hệ cố ý không vẽ).
- Quan hệ đã đối chiếu Prisma (nguồn ghi ở cột "Nguồn Prisma" của ma trận). Đã bỏ khỏi bản nháp đầu các quan hệ dư (Plan–LicenseAssignment, Plan–CompanyDevice, AccessRequest–Department, CostCenter–BudgetCommitment, PersonnelEvent–Department) để hình gọn; liệt kê ở mục 5 của mô tả và còn ở Logical.
- PNG: `Docs/ERD/SaaS-Sentry-Conceptual-ERD.drawio.png` (5202x1956).
- Tự kiểm 6 luật: (1) dây rõ: đạt — 6 giao điểm (line jump), không cắt hộp; một số dây dài chạy dưới cùng (placed in, headed by, supported by, authenticates as). (2) khối không chồng, căn lưới: đạt. (3) chữ ngắn đúng thuật ngữ: đạt; nhãn đặt trên dây; vài nhãn ("bills for", "observed in") nằm cạnh điểm giao nên hơi chen. (4) ký tự lạ: đạt (checker kiểm; tiêu đề dùng "-" thay "—"). (5) Crow's Foot đúng, bội số: đạt. (6) đã mở PNG xem: đạt.

## Logical ERD v4.0 — 35 bảng, 57 quan hệ
- 29 bảng §3.8 + `contracts`, `license_keys`, `access_request_lines`, `budget_review_periods`, `invoice_tasks`, `policies`; có 3 bảng AI (`ai_invocations`, `request_analyses`, `purchase_invoice_readings`). Bỏ audit/log/history/snapshot/bảng nối phụ/enum nhỏ. Mỗi hộp ≤ 14 dòng cột; mọi PK/FK, cột quan trọng; kiểu theo Prisma (PostgreSQL), cột enum hiện tên enum Prisma.
- **`invoice_tasks` chưa merge `dev`**: tên bảng và cột lấy theo `docs/reviews/packages/invoice-period-2026-12-04/SPEC.md` S1.2 (model `InvoiceTask`, migration dự kiến `20261227000200_invoice_tasks`), đánh dấu `spec=True`, ghi chú trong hộp mô tả, `LOGICAL-ERD.md`, `-MAPPING.md`. Khi lane L1a merge cần đối chiếu lại; checker Prisma in dòng "bỏ qua" cho bảng này.
- Quy ước mới trên hình (ghi ở `LOGICAL-ERD.md` mục 1): đường **liền** = FK thật (check kiểm với `@relation`), đường **đứt** = tham chiếu mềm (Prisma không đặt FK giữa module) hoặc quan hệ đi qua bảng nối không vẽ (`employee_placements`, `device_registrations`, `invoices`, `purchase_invoice_documents`, khớp định danh usage). Cột FK chỉ hiện khi quan hệ được vẽ; `organization_id` không hiện.
- Hai bảng không nối (`budget_review_periods`, `policies`): không có FK thật; ghi nhận.
- PNG: `Docs/ERD/logical/LOGICAL-ERD.drawio.png` (7696x4006; bản xem gốc 3848 px rộng). Tự kiểm: (1) 16 giao điểm do bộ sinh đếm (checker dựng lại đếm 18 do làm tròn cổng), không cắt hộp, đường vuông góc — đạt, nhưng 57 dây trong một trang nên một số dây dài (mức "đạt, còn dày"). (2) hộp không chồng: đạt. (3) chữ: tên cột/kiểu đầy đủ, không bị cắt: đạt. (4) ký tự lạ: đạt. (5) Crow's Foot, PK/FK/N: đạt. (6) đã mở PNG và xem phóng to: đạt. Hình không ghi tên quan hệ trên dây (đủ chỗ hơn); tên ở ma trận mục 4 của `LOGICAL-ERD.md`.

## Output checker thật (chạy tại `Docs/ERD`, `python -X utf8 -I -B`)
```
build-conceptual-md.py --check : khớp nguồn
generate-logical-erd.py --check: khớp nguồn
check-erd-consistency.py       : Conceptual ERD: 24 thực thể, 40 quan hệ — PASS
check-logical-erd.py           : Logical ERD: 35 bảng, 57 quan hệ, 57 connector, 18 giao điểm, bảng không nối: budget_review_periods, policies — PASS
check-logical-erd-prisma.py    : Prisma: 34/35 bảng đối chiếu, 309 cột; bỏ qua (chưa merge dev, theo SPEC): invoice_tasks — PASS
test_check_erd_consistency.py  : 3/3 PASS ; test_check_logical_erd.py: 7/7 PASS (mutation)
```
`check-logical-erd-prisma.py` dùng được: nay trỏ `Code/coord-1204/prisma/models` (tham số `--prisma` đổi đường dẫn).

## Đề xuất xóa trong `ERD/` (chưa xóa — Owner duyệt ở giai đoạn dọn)
| File | Lý do |
| --- | --- |
| `logical/LOGICAL-ERD-INVENTORY.md` | inventory lịch sử 139 bảng (thiết kế 23/10); bộ sinh mới không còn sinh; không khớp Prisma hiện tại |
| `logical/LOGICAL-ERD-S0.md` | Logical S0 0.10 đã superseded từ 23/10/2026 |
| `logical/LOGICAL-ERD.pdf`, `logical/LOGICAL-ERD-REPORT-SECTION.docx` | xuất từ hình 31 thực thể cũ (stale); dựng lại nếu cần đưa 35 bảng vào báo cáo — việc này **chưa làm** (còn mở) |
| `erd-presentation-script.md` | script thuyết trình theo Conceptual 21 thực thể v5.2 — cần viết lại hoặc bỏ |
| `ProvisioningTask.md` | ghi chú riêng theo mô hình v5.2, không còn nằm trong README; nội dung cũ (nhiều `QĐ` đã bị thay) |
| `tools/logical_erd_inventory.py`, `logical_erd_inventory_derive.py`, `logical_erd_inventory_text.py`, `logical_erd_inventory_template.md` | module inventory 139 bảng, không còn module nào import |
| `tools/logical_erd_text.py`, `tools/prisma_inventory.py` | diễn giải/đối chiếu cho Logical cũ; bản mới tự chứa |
| `tools/export-logical-erd.py`, `tools/build-logical-erd-docx.py`, `tools/render-docx-pages.py`, `tools/ooxml_docx.py` | xuất PDF/DOCX cho Logical cũ (import module đã đổi — sẽ lỗi nếu chạy); PNG Logical nay do `export-erd-png.py logical` |
| `tools/__pycache__/` | file sinh |

## Phần còn mở / ghi nhận
- DOCX/PDF báo cáo của Logical chưa dựng lại (xem trên).
- `invoice_tasks` theo SPEC, chưa merge `dev`; sau khi merge phải đối chiếu tên/cột/kiểu.
- Tên quan hệ `ProvisioningTask.request_id`, `purchase_invoices.vendor_id/subscription_id`, các FK usage/ghost/AI là **tham chiếu mềm** trong Prisma hiện tại — vẽ đường đứt; nếu BE đặt FK sau này đổi `kind` trong mô hình.
- `budget_adjustments` ↔ Cost Center: Conceptual ghi `1..*` (một hoặc hai Cost Center: nguồn/đích); chuẩn ký pháp chỉ có bốn bội số nên cận trên 2 ghi ở mô tả.
- Khác biệt sơ đồ ↔ tài liệu: không có chỗ buộc sơ đồ khác sổ QĐ/BRD. `QĐ-65a`/`QĐ-45b` mô tả "21 thực thể" đã được `QĐ-135l` sửa; `Docs/README` hay tài liệu ngoài `ERD/` nếu còn nhắc "21 thực thể", "139 bảng", "v5.2" cần nhóm khác cập nhật (không sửa vì ngoài phạm vi).
- Tệp trong `ERD/` đang ở dòng LF (như bản làm việc ban đầu).
