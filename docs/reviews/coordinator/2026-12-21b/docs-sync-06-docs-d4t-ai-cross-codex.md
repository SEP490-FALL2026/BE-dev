## CHƯA COMMIT ĐƯỢC

Đã rà 19 tệp trong `git diff` và đối chiếu với BE `origin/dev` tại `8e28d5dc8`, PR #281, PR #280, SPEC Đợt 4 §3 và SPEC AI §13.

### Required

1. **Thông báo nghỉ việc sai mốc hạn.** Hai nhánh `IT_ADMIN` và `SUPER_ADMIN_AND_IT_ADMIN` ghi “trước `{revocationDueOn:date}`”. BE ghi “chậm nhất trong ngày `{revocationDueOn:date}`”, tức ngày đó vẫn nằm trong hạn. Đồng bộ cả hai mẫu tiếng Việt. [notifications.md:1191](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/notifications.md:1191>) · [notification-texts-org.types.ts:53](D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/notifications/inbox/notification-text/notification-texts-org.types.ts:53)

2. **Quy tắc `quote` trong bảng FE mâu thuẫn với ghi chú mới.** Bảng và phần mô tả `findings[]` vẫn bảo đảm trích dẫn lấy từ lý do. Với `relations`, BE có thể lấy nguyên văn từ `replyNote`, kể cả khi chỉ khớp sau chuẩn hóa nháy. Sửa ngay các mục mô tả field và annotation tương ứng. Giới hạn quy tắc mới ở `relations` để tránh áp sang `readings` hoặc `pairs`. [flows/ai-assist.md:141](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/flows/ai-assist.md:141>) · [reference/ai-assist.md:262](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/reference/ai-assist.md:262>) · [analysis-postcheck.policy.ts:190](D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/ai-assist/decision-analysis-model/analysis-postcheck.policy.ts:190)

3. **Mô tả `signedOn` thiếu điều kiện xác minh trên PDF nguồn.** Chữ “ngày” được bỏ ở đoạn AI trích. Nếu PDF chỉ ghi “Hà Nội, 12 tháng 01 năm 2027”, BE vẫn trả `NEEDS_CHECK` và giữ ngày đã đọc. Ghi rõ hai trường hợp theo SPEC §13.11.1 trong flow và annotation, rồi đồng bộ reference. [flows/ai-assist.md:34](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/flows/ai-assist.md:34>) · [tools/annotations/ai-assist.md:5](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/tools/annotations/ai-assist.md:5>) · [ceiling-span.policy.ts:136](D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/modules/ai-assist/ceiling-document/ceiling-span.policy.ts:136)

### Minor

- **Audit lặp “(dữ liệu cũ)”** hai lần ở cả nhãn và câu mẫu `DEPARTMENT_TRANSFER.GRACE_OPENED`. BE ghi một lần. Riêng thay đổi nhãn audit `SEAT_LEDGER.VENDOR_RECORDED` khớp BE nhưng đã có ở commit cha của #281. Tách hunk này nếu commit chỉ nhận phần thay đổi của hai PR. [audit-actions.md:208](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/audit-actions.md:208>) · [audit-actions.md:370](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/audit-actions.md:370>)
- **Còn “chỗ” và “ghế” trong phần diễn giải của các thông báo đã sửa.** Ví dụ “đánh giá lại chỗ”, “người giữ ghế” ở cờ tài khoản máy và “số chỗ trước/sau” ở thay đổi thuê bao. Đổi các trường hợp này sang `seat`. Giữ “ngân sách giữ chỗ” và các nhãn audit ghost seat dùng “ghế” đúng nguyên văn BE. [notifications.md:2028](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/notifications.md:2028>) · [notifications.md:2230](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/notifications.md:2230>) · [notifications.md:2570](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/notifications.md:2570>) · [notifications.md:3147](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/notifications.md:3147>)
- **Catalog lỗi chưa cập nhật câu BE của `RENEWAL_REQUEST.WINDOW_NOT_OPEN`.** Dùng câu “Chưa đến thời gian được gửi yêu cầu gia hạn.” cho `messageText`. Phần nhắc ngày `opensOn` có thể giữ dưới dạng hướng dẫn FE. [errors.md:710](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/errors.md:710>) · [requests-spend.messages.ts:220](D:/FPT/FALL2026/Code/BE-dev-software-license-management/src/app/messages/requests-spend.messages.ts:220)

### Kiểm chứng

- Ba route đọc usage đã dùng giới hạn một năm theo lịch, gồm ca 29/02. Các số `366` còn thấy trong luồng nhập tệp và giới hạn số phần tử mảng vẫn đúng phạm vi của chúng. `openedAt` nullable khi kỳ còn nháp khớp DTO.
- So sánh đầu ra trong bộ nhớ cho thấy riêng patch `build-api-docs.mjs` chỉ đổi trang usage với OpenAPI cũ và không đổi đầu ra với `origin/dev`. Khi sinh tài liệu cho snapshot cũ, trang usage vẫn mang quy tắc `dev` dưới tiêu đề snapshot cũ. Nên ghi nguồn #281 ngay tại dòng 422 nếu tiếp tục duy trì bản tài liệu kết hợp này. [build-api-docs.mjs:414](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/tools/build-api-docs.mjs:414>)
- `git diff --check` sạch. `node --test` đạt **68/73**, gồm test mới cho ba route usage. Đối chiếu đầu ra với Docs `HEAD` trên cùng đầu vào BE cho thấy nhóm lỗi nền về annotation, glossary, field và anchor không tăng.

Điều kiện deploy ghi trong Docs khớp `D21-5` như yêu cầu. Tôi chưa xác minh độc lập kết quả chấm giữ kín ngày 21/12. Review chỉ đọc.
