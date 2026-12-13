# Dọn code thừa và luồng phụ đã bỏ (BUG-11, phần B của Prompt 4) — kế hoạch 12/12/2026

> Owner 12/12/2026: làm ngay (không chờ Đ6), để `src` gọn, không còn code chết. **Giữ nguyên code, chỉ ẩn khỏi phạm vi và tài liệu** hai nhóm
> dưới đây — sau này GVHD muốn thêm thì rà lại, sửa ít rồi cập nhật tài liệu.

## 1. Danh sách giữ (không xóa, chỉ ghi "ẩn khỏi phạm vi" trong Docs)

| Nhóm | Code chính | Ghi chú |
| --- | --- | --- |
| Rà soát tài khoản ngoài quy trình (`SBF-07a`, hồ sơ ngoài quy trình) **và** nguồn Shadow IT `COLLECTOR_UNLISTED` (Owner D12-9) | `usage/vendor-account-review*`, bảng `out_of_process_cases`, quyết định `OUT_OF_PROCESS`, nhãn `COLLECTOR_UNLISTED`, phần hóa đơn của hồ sơ ở `budgets/invoice`, ô dashboard IT | Trước đây sổ nợ BL-#54 (PD-6) ghi "gỡ SBF-07a" — **đảo lại theo Owner 12/12**: giữ |
| Khai báo hồ sơ thuế nhà cung cấp của Finance | `finance/tax-profile/*`, bảng `vendor_tax_profile*` | Giữ |

**Seed (Owner D12-9):** seed **không** sinh dữ liệu cho các luồng giữ ở trên. Điều phối phải verify: code của các luồng này còn chạy (job, listener,
màn dashboard, tính thuế hóa đơn khi không có hồ sơ thuế…) thì có làm lệch số liệu/luồng khác khi không có dữ liệu không — ảnh hưởng dù nhỏ cũng
báo Owner kèm phương án. Kết quả ở `INVENTORY.md` mục "Luồng giữ — ảnh hưởng khi không seed".

## 2. Cách làm

1. **Kiểm kê (điều phối tự làm, chỉ đọc)** theo luật Prompt 4+6 (`../../coordinator/2026-11-30/PROMPT-4-6-TASKS.md` §1): mỗi mục ứng viên ghi
   đường kích hoạt (route/job/listener/CLI ⟹ hàm), nhãn `HIỆN TẠI` / `DỮ LIỆU CŨ` / `LÝ THUYẾT`, số dòng DB VPS liên quan (chỉ đọc), test đang khóa
   nó, và đề xuất *xóa / giữ / ẩn*. Đi lần lượt 19 module, mỗi module một mục trong `INVENTORY.md`; mục giữ ở §1 không đưa vào danh sách xóa.
2. **Owner duyệt** từng nhóm xóa (AskUserQuestion, có khuyến nghị). Mục đổi DB (bỏ cột/enum/bảng) tách riêng, cần migration.
3. **Prompt Neon** dọn theo danh sách đã duyệt: mỗi nhóm một commit, liệt kê route/mã lỗi/audit action/OpenAPI bị gỡ; `openapi.json` sinh lại; test
   chỉ khóa code đã gỡ thì gỡ theo, mọi test khác giữ. Chạy **sau khi Đ1 merge** (Đ1 sửa `requests` thời hạn, `personnel` điều chuyển, `budgets`
   phiên bản/đề xuất) để không xung đột; kiểm kê chạy song song ngay.
4. Điều phối review diff, chạy lại CI, cập nhật Docs (phạm vi, BRD "ẩn khỏi phạm vi") và tài liệu API cho FE.

## 3. Ứng viên đã biết (đầu vào kiểm kê — chưa phải kết luận)

| Nguồn | Ứng viên | Kiểm sơ bộ 12/12 |
| --- | --- | --- |
| BL-#54 (PD-6) | `ACCOUNT_COUNT`, `RE_EXECUTION` | `ACCOUNT_COUNT`: 0 tệp `src`; `RE_EXECUTION`: còn 1 tệp (`licensing/public/licensing.types.ts`) |
| BL-#55 (PD-7) | SBF-09 báo lỗi quyền gắn máy, SBF-11 chi phí phần mềm nội bộ, cột `QĐ-116z`, tóm tắt tháng cho Người duyệt chi, `ROLE_RIGHT` cũ | `ROLE_RIGHT` còn dùng ở `plan-switch` (có thể là nghĩa mới — phải đọc) |
| BL-#50 (SD-22) | `DEBT_AFTER_DAYS` (mục nợ 7 ngày của quyền hết hạn) | 1 tệp: `licensing/expiry/expiry.policy.ts` |
| Prompt 4+6 §B | Luồng ma: vòng nhiều bước nhu cầu của Request nhóm (`group-request-writer.service.ts`), trạng thái `AWAITING_BUDGET`, `AWAITING_FINANCE_REVIEW` (`QĐ-97c`) | còn ở `access-request.policy.ts`, `notifications` |
| bugsBE BUG-09 | "Luồng ngoài quy trình của các vai" cần ẩn | Owner liệt kê màn/vai khi duyệt kiểm kê |
| Gốc repo | `FLOWS-V4-REPORT.md`; `docs/guides/quy-trinh-code-ai.md` còn ghi Sonnet/Gemini code | Tài liệu — điều phối sửa |
