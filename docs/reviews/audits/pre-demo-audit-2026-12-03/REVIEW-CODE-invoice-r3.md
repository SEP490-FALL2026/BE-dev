# Review lượt 3 — AI hóa đơn `fix/invoice-r2` (điều phối, 04/12/2026)

**Skill:** `agent-skills:code-review-and-quality` (5 trục, nhãn mức), `superpowers:verification-before-completion` (CI và diff kiểm trong lượt này).
**Đối tượng:** BE `fix/invoice-r2` `284af8325..274b91ea0` (6 commit, 9 file, +373/−19); AI `feat/inv-r2` `2f496f4` (công cụ đo, không đổi `src/`/prompt).
**Căn cứ:** `REVIEW-CODE-invoice-r2-opus.md` (C-1, I-1, M-1, M-2), `PROMPT-codex-ai-invoice-r3.md`, Owner 04/12 (A × 4), log `NOTE MD/logs-codex-ai-invoice-r2.txt` mục LƯỢT 3.
**Cách review:** đọc toàn bộ diff code sản xuất (`invoice-money-role.policy.ts` mới, `invoice-tax-label.policy.ts` mới, `invoice-span.policy.ts`,
`invoice-description-evidence.policy.ts`) và tên/assert của test mới. Không chạy test local (CI làm). CI `47266462028` trên `274b91ea0`: 8/8 job xanh
(select, quality, http-contract, integration-inband, integration ×3, e2e-smoke), Deploy skipped — điều phối kiểm bằng `gh run view`.

## Kết luận

**0 Critical · 0 Important · 3 Minor (đều đã biết/lý thuyết). Mở PR được.**

| Mục review r2 | Đã sửa? | Kiểm |
| --- | --- | --- |
| C-1 vai trò cột tiền | **Đạt**, đúng phương án A | `applyMoneyRoleEvidence`: chỉ chạy khi `unitPrice` `VERIFIED` và chữ đơn giá ≠ chữ thành tiền; tìm dòng in chứa mô tả; cần cặp (đơn giá trước thành tiền) **trên chính dòng đó**, không có ⟹ `unitPrice` `AMBIGUOUS`; thành tiền `VERIFIED` mà không in trên dòng nào chứa mô tả ⟹ `amount` `AMBIGUOUS` (đóng ca trùng số TOTAL). Không có `amount` + số lượng `VERIFIED 1` ⟹ giữ. Không tìm thấy dòng ⟹ bỏ qua (hàng xuống dòng — như spec). **Chỉ hạ, không nâng.** Test: 4 ca bảng r2 + đối chứng (cặp đúng, mô tả lặp, số âm 3 dạng, guard cũ cùng chữ, OCR giữ `OCR`) + test xuôi dòng `reconciliation` |
| I-1 kỳ in ở dòng khác | **Đạt** | `isPeriod`: `remaining.length === 0 ∥ (periodText ≠ '' ∧ …)`. So với cũ: kỳ `null` + phần còn lại rỗng vẫn như cũ; chỉ thêm ca kỳ `VERIFIED` in dòng khác ⟹ đúng chữ "và/hoặc" của prompt |
| M-1 `stripMarks` hai phía | **Đạt** | Cụm đơn vị lưu có dấu; khớp khi bằng nhau **hoặc** token không dấu và từ bỏ dấu bằng token ⟹ `Cài/Nằm/Bỏ` không còn khớp, `Nguoi dung`/`TAI KHOAN` vẫn khớp |
| M-2 khe đơn giá ↔ thành tiền | **Đạt** | `firstLineMoney`: mọi token nội dung trong khe phải là mã tiền ⟹ tương đương bộ lọc trước B5; B5 chỉ còn ở khe mô tả. Probe r2 `Plan 50.00 2 5.00 all 50.00` có test giữ `AMBIGUOUS` |
| Nhãn thuế (Owner A) | **Đạt** | `taxLabelOf` tách file, chỉ chuẩn hóa dấu câu cuối và nối `at`/`@`; không đổi `status`/`reason`/tiền; `incl.` không suy diễn (test) |

Đo (theo log, điều phối không chạy lại): gate 17 mẫu 3/3 PASS, `verifiedWrong` 0, `downgradedCorrect` 0, `droppedByLocale` rỗng; chấm lại run1 offline
`verifiedWrong` 6 ⟹ 1 (`incl. GST`, đã biết). Lượt dev live 37 file được phép: 0 cờ sai vai trò cột tiền.

## Minor

| Mã | Mức | Reachability | Nội dung | Đề xuất |
| --- | --- | --- | --- | --- |
| R3-M1 | Minor | lý thuyết (IT phải tải **mẫu trống**) | Mẫu hóa đơn trống: ô giữ chỗ `$000.00` ⟹ `subtotal/taxTotal/total` `VERIFIED 0`; số/ngày in sẵn của mẫu `VERIFIED` (giá trị đúng chữ in, nhưng hợp đồng chấm coi mẫu trống là sai). 7 cờ ở 2 file mới được phép đo — **không phải hồi quy** của lượt 3 | Sau demo: guard "tài liệu giữ chỗ" (mọi số tiền = 0 hoặc toàn chữ số 0 ⟹ `NEEDS_CHECK`) + oracle phân biệt ô in sẵn. Không chặn PR |
| R3-M2 | Minor | hiện hành, chỉ hiển thị | `incl. GST` ⟹ AI trả `GST`, nhãn `VERIFIED` thiếu chữ `incl.` | Giới hạn đã biết (Owner A); backlog |
| R3-M3 | Minor | hiện hành, chiều hạ (an toàn) | 2 ô đúng bị hạ (`pcs.`, cột thuế suất `7%`) ở Casoon | Backlog `pcs.` + cột thuế suất (Owner A) |

Ghi chú kỹ thuật (không phải lỗi): `moneyRows` dùng lần xuất hiện **đầu** của mô tả trên mỗi dòng; mô tả rất ngắn trùng chữ ở dòng khác chỉ làm guard
bỏ qua (giữ hành vi cũ), không nâng. Hàng có đơn giá trên dòng mô tả còn thành tiền xuống dòng sau ⟹ đơn giá bị hạ (đúng spec, chiều an toàn).

## Việc tiếp

1. PR BE `fix/invoice-r2` ⟹ `dev` (squash), mô tả gồm lượt 2 + lượt 3; PR AI `feat/inv-r2` ⟹ `main` (chỉ công cụ đo, không đổi dịch vụ ⟹ không cần deploy AI).
2. Sau merge: tài liệu API phần đọc hóa đơn (`ai-integration-guide.md`, nhãn/`reason` của ô đơn giá/thành tiền) — một lượt nhỏ.
3. Owner quyết R3-M1 (khuyến nghị sau demo).
