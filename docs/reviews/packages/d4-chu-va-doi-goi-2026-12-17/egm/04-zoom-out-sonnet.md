# EGM Đợt 4 — 04-zoom-out (Sonnet, SPEC/PLAN 0.2) — nguyên văn

> Ghi chú điều phối: lượt này đọc bản 0.2 khi các dòng bảng R5 (§1, VD-13, MUT-6/7, làn T, PLAN T5) **chưa** được ghi do lỗi thay chuỗi của điều phối; đã ghi bổ sung ngay sau. Điểm Blocker 1 dưới đây là do lỗi đó.

**Kết luận chung:** phạm vi chữ (R1–R4) hợp lý, trừ vài chỗ làm rộng. R9 đúng nhu cầu nhưng R9.5 và vài điều kiện phụ có thể bỏ hoặc gọn lại. PLAN thiếu R5, đó là lỗi nghiêm trọng nhất. Đã đọc SPEC và PLAN, rồi đối chiếu `usage-overview.policy.ts`, các chỗ dùng `SWITCH_SAME_SUBSCRIPTION` và nhãn audit. Không có `LICENSE_ASSIGNMENT.REOPENED` trong code, tức là phải thêm mới.

## Blocker

**1. PLAN không có task cho R5, và tham chiếu sai**

- Vị trí: PLAN Làn T (T1–T4) và dòng "Mốc CI".
- SPEC §3 có R5 (khoảng ngày 1 năm theo lịch), nhưng bảng §1 không liệt kê R5 và PLAN không có task nào cho nó.
- PLAN viết "sau T5" (không tồn tại) và "MUT-6, MUT-7 (R5)". SPEC §6 chỉ có MUT-1 đến MUT-5, không có MUT cho R5.
- VD cho R5 cũng không có: VD-11 và VD-12 chỉ phủ R1–R4.
- Đề xuất: thêm R5 vào bảng §1. Thêm task T5 (`usage-overview.policy.ts` và test). Thêm VD cho R5 (01/01–31/12 và 29/02 hợp lệ, cộng một ca vượt giới hạn). Định nghĩa MUT-6 và MUT-7, hoặc bỏ đoạn đó khỏi PLAN. Nếu không sửa, coder bỏ sót R5 và bên review khó kiểm.

## Major

**2. R9.5 (mở lại `L` khi cấp thất bại hoặc bị hủy): đề xuất bỏ, thay bằng cách rẻ hơn**

- Vị trí: SPEC §3 R9.5, D4-8, VD-6/7/8, MUT-3, PLAN S3.
- Lý do chưa đáng làm:
  - Đây là phần lớn nhất của R9 sau phần cốt lõi. Nó thêm một action audit mới, một mã lỗi 409 mới (`SWITCH_RESTORE_NO_SEAT`), một nhánh lỗi mà tác vụ kẹt ở trạng thái cũ, và một điều kiện nhận diện "đúng hàng" qua audit.
  - Nó đụng thêm hai luồng ngoài vùng chính: `assignment.service.ts` (thất bại) và `provisioning-cancellation.service.ts` (hủy).
  - Nó đảo ngược một thao tác mà guard DB cố ý chặn (đặt lại `valid_until = NULL`, SPEC §2). Rủi ro "mở lại sai hàng" cũng nằm trong bảng rủi ro của chính PLAN.
- Hậu quả nếu không làm: người dùng mất quyền ở dòng cũ từ hôm nay trong khi gói mới chưa cấp được. Rủi ro này có thật nhưng chỉ xảy ra khi tác vụ cấp thất bại hoặc bị hủy, nên hiếm.
- Hai phương án thay thế:
  - (a) Khi thất bại hoặc hủy, IT cấp lại thủ công trên gói cũ qua luồng cấp thường. Không cần mã mới.
  - (b) Đổi thứ tự: chỉ kết thúc `L` khi hoàn tất cấp (`afterGrantCompleted`), không kết thúc lúc mở tác vụ. Cách này có thể bị chặn bởi EXCLUDE chồng ngày (SPEC §2) và trigger sức chứa. Tôi chưa xác nhận được tính khả thi.
- Khuyến nghị: bỏ R9.5, VD-6/7/8, MUT-3 và S3. Ghi "thất bại thì IT cấp lại thủ công, quyền cũ đã kết thúc" vào mục rủi ro đã chấp nhận, trình Owner chốt lại D4-8. Nếu Owner vẫn muốn giữ, hạ phạm vi xuống đường thất bại, bỏ đường hủy và bỏ nhánh `SWITCH_RESTORE_NO_SEAT`.

**3. Điều kiện R9.2 nhiều hơn mức cần**

- Vị trí: SPEC §3 R9.2 (a)–(d).
- Các điều kiện này kéo theo ba mã lỗi mới, trong đó (c) phụ thuộc Đợt 3b (`role_right`).
- Đề xuất: giữ việc gộp (a) và (c) vào `SWITCH_IN_PLACE_NOT_READY` với `reason`. Bỏ (d), vì chính SPEC ghi GH-1 đã bảo đảm. (c) chỉ giữ nếu Đợt 3b thật sự tạo cột `role_right`. `STARTED_TODAY` (`valid_from < hôm nay`) hợp lý vì tránh quyền dài 0 ngày, nên giữ.

**4. R9.8 (gỡ `SWITCH_SAME_SUBSCRIPTION`) kéo theo nhiều chỗ**

- Vị trí: SPEC R9.8, D4-9, PLAN S5.
- Mã này xuất hiện ở 28 tệp: `licensing.errors.ts`, `provisioning.http-errors.ts`, `provisioning-tasks.controller.ts`, `provisioning-replacement.service.ts`, `src/app/messages/requests-spend.messages.ts`, `openapi.json`, `test/support/openapi-example-route-codes-licensing.ts`, README, nhiều spec và test integration.
- Gỡ hẳn là một đợt dọn dẹp riêng, không phải việc đổi gói tại chỗ.
- Đề xuất: S1 chỉ chuyển nhánh mới và không ném lỗi nữa. Việc gỡ hẳn mã và class lỗi tách thành task cuối, làm sau khi CI xanh. Chốt ngay trong SPEC câu "nếu EGM kiểm có ca ngoài R9.1" thay vì để lơ lửng. PLAN S5 chỉ nhắc `provisioning-switch-same-sub.service.spec.ts`, cần liệt kê đủ các tệp trên.

## Minor

**5. R5 có chi tiết triển khai quá sâu**

- Vị trí: SPEC §3 R5.
- Hàm `lastDayOfYearSpan` và ca 29/02 là chi tiết triển khai. Chỉ cần ghi luật "ngày kết thúc không vượt `from` + 1 năm − 1 ngày", và kiểm `core/business-date.ts` xem đã có hàm cộng năm hoặc tháng chưa trước khi viết hàm mới.
- Về D4-4: luật hiện tại cho phép 366 ngày gồm cả hai đầu. Luật mới cho 365 ngày (năm thường) hoặc 366 (năm nhuận), khác biệt rất nhỏ. Cách ít rủi ro nhất là giữ 366 và đổi mô tả thành "tối đa 366 ngày". Nhưng Owner đã chọn C, nên làm theo C.

**6. Bảng R2 (19 dòng): #19 và #17 làm rộng**

- Vị trí: SPEC §3 R2.
- #19 ("ghế/chỗ" ⟹ "seat" trong mọi chữ thông báo) là thay thế hàng loạt, rộng hơn mọi mục khác, và dễ làm lệch spec chữ thông báo ngoài phạm vi. Giới hạn vào danh sách tệp và dòng đã liệt kê, nơi khác đưa vào `GAP`.
- #17 (thêm hậu tố "(dữ liệu cũ)") là phần trình bày, không phải sửa chữ dịch máy, nên có thể để FE tự thêm.
- #11 và #18 đổi nghĩa ("cửa sổ" ⟹ "thời gian được gửi") nhiều hơn một sửa lỗi dịch. Cần Owner xác nhận cách nói.

**7. R3 viết lại toàn bộ mô tả tham số có thể phình**

- Vị trí: SPEC §3 R3, D4-2.
- "Mọi `label` và `description` theo mẫu 4 vế" áp lên toàn bộ tệp định nghĩa, dễ trượt phạm vi. Nguồn FB-18/22 chỉ nhắc vài nhãn.
- Đề xuất: giới hạn vào các tham số có mô tả tiếng Anh và các nhãn đã liệt kê. Mẫu 4 vế là "nên", không phải điều kiện nghiệm thu.

**8. Đoạn "Không có phần BE" (FE) trong SPEC BE**

- Vị trí: SPEC §1.
- Có ích làm ngữ cảnh nhưng dài. Rút còn một dòng "FE: xem §8".

**9. VD-10 và MUT-5 kiểm cùng một điểm**

- Giữ MUT-5 vì nó chặn lỗi biên ngày kết thúc.

## Tóm tắt khuyến nghị

1. Sửa PLAN cho khớp SPEC (R5, task, MUT, VD). Bắt buộc.
2. Bỏ R9.5 và S3 (hoặc giảm còn đường thất bại), trình Owner chốt lại D4-8.
3. Tách việc gỡ mã `SWITCH_SAME_SUBSCRIPTION` thành task cuối, liệt kê đủ tệp.
4. Giới hạn R2 #19 và R3 vào danh sách đã nêu.

Tệp đã đọc:

- `D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/SPEC.md`
- `D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PLAN.md`
- `D:/FPT/FALL2026/Code/_docs-1217/src/modules/usage/usage-overview/usage-overview.policy.ts`
