**Chưa giao code theo SPEC-D6 0.11 và PLAN-D6 0.10.** Tôi đã xác nhận `src/`, `prisma/` và `test/` trong worktree khớp `origin/dev` tại `f40d30661`. Các điểm còn chặn dưới đây đều ở mức **Required**.

### Xác nhận báo cáo 28

| Điểm | Kết quả lượt hai |
|---|---|
| R-1 | Đóng. Thứ tự kiểm khớp frame và hai service. VD-8c có đường dựng theo AC-18, VD-9/9b/10 có thân đủ để chạm lớp kiểm cần thử. |
| R-2 | Đóng. Thiếu checklist bị DTO từ chối. Thân hợp lệ với mảng tệp rỗng vẫn tới service và trả `EVIDENCE_FILE_REQUIRED`. |
| R-3 | Đóng. B2 đã giao đăng ký controller mới ở HTTP module và bộ test đăng ký controller trực tiếp. |
| R-4 | Dữ kiện VD-12d đã sửa. Bảng lỗi mục 5 vẫn cần tách hai đường nộp hóa đơn. |
| R-5 | Hai chỗ báo cáo 28 nêu đã có chỉ dẫn. Các ca kiểm giá gửi POST trực tiếp còn cần chỉ rõ cách chuyển thân. |
| R-6 | Đóng phần phân loại test hủy và tách assertion MF5. Hợp đồng `closure` còn một chỗ tự mâu thuẫn. |
| R-7 | Đóng ở mức đọc tĩnh. Hai nháp có thể cùng tồn tại ở hai workspace. Repo vẫn xét nháp là thuê bao sống và ca ba tránh được chỉ mục trên `subscription_lines`. |
| R-8 | Test cài mới đã được phép đổi. Luật mục 5b vẫn chặn các assertion unit mà D4 buộc phải đổi. |
| R-9 | Đã có thứ tự phát hành và bước dời mốc E2. Còn thiếu xử lý gate ngay lúc đồng bộ nhánh và tên riêng cho migration E2. |

### Phát hiện còn chặn

**R-4 · Required · SPEC §5.** Câu về hóa đơn đang chờ ký đứng sau mô tả chung cho cả `license-lot` và `request`, nên coder có thể áp `LOT_ALREADY_INVOICED` cho lần nộp thứ hai qua Request. Bản ghi `REQUEST` luôn có `license_lot_id = NULL`, kể cả khi phép tính tìm được lô từ Request. CHECK cũng bắt buộc giá trị `NULL`, nên chỉ mục lô đang mở không chặn lần nộp đó. VD-12d đi qua `license-lot` và dựng được với số hóa đơn khác sau chuẩn hóa và tệp mới hợp lệ. Bằng chứng `SPEC-D6.md:134,313`, `purchase-invoice-submission.service.ts:23–30,112–120`, `purchase-invoice-plan.service.ts:275–281`, `prisma/migrations/20261203000200_w3_license_lots/migration.sql:105–107,664–666`.

**Chữ thay** — “Khi lô đã có `invoiceActualMinor`, `license-lot` và `request` trả `LOT_ALREADY_INVOICED` ở cả xem trước và nộp. Khi hóa đơn trực tiếp của lô còn chờ ký, riêng `POST /purchase-invoices/license-lot` có thể trả mã này từ chỉ mục lô đang mở. Giữ nguyên hành vi nộp theo Request.”

**R-5 · Required · PLAN §5b, C1.** Sau khi bỏ `unitPrice` cấp ngoài, các ca giá âm, vượt trần, sai thang VND và ngoại tệ sẽ bị DTO trả `VALIDATION_ERROR` nếu vẫn gửi thân cũ. Hai nhóm test này gọi `create` trực tiếp. Helper `create` hiện chuyển tiếp thân, nên chỉ đổi helper `subscription` sẽ bỏ sót chúng. Luồng khai theo dòng vẫn gọi bộ đọc giá có các kiểm tương ứng. Bằng chứng `SPEC-D6.md:142–146`, `PLAN-D6.md:117,162–166`, `subscription-purchase-and-drafts-http.integration-spec.ts:234–247,381–404`, `subscription-http-harness.ts:170–183`, `subscription-lines.service.ts:94–102`, `subscription-pricing.service.ts:23–32`.

**Chữ thay** — “Các ca kiểm giá khi khai thuê bao trong `subscription-purchase-and-drafts-http.integration-spec.ts` gửi một dòng `lines: [{ planId, monthlyUnitPrice, quantity }]` với dữ kiện còn lại hợp lệ. Giữ mã lỗi tiền, chi tiết tiền tệ và kiểm không ghi. Ca cố ý gửi `unitPrice` cấp ngoài ở `subscriptions.http-spec.ts` vẫn đòi `VALIDATION_ERROR` và service không được gọi.”

**R-8 · Required · PLAN D4 và §5b.** Dòng mới cho phép đổi tổng bước của test cài mới. D4 đồng thời bỏ `1.3`, bỏ nhánh seed và giảm số câu hệ thống, nhưng §5b chỉ cho đổi kỳ vọng ở các dòng đã liệt kê. Ba unit suite vẫn đòi `POL-SAAS:1.3`, 16 câu hệ thống, hoặc ánh xạ bước `1.3` tới `POL-SAAS`. Bằng chứng `SPEC-D6.md:238–244`, `PLAN-D6.md:133,155,173`, `initial-policies.policy.spec.ts:28–43`, `system-guards.policy.spec.ts:11–20,40–52`, `checklist-kit.spec.ts:4–11,26`.

**Chữ thay** — “D4 được cập nhật ba unit suite trên: bỏ `POL-SAAS:1.3` khỏi danh sách khởi tạo, đổi số câu hệ thống 16 → 14, bỏ các ca guard và helper seed riêng của `1.3`, cập nhật lời gọi theo chữ ký sau khi bỏ `oneStep`. Giữ VD-27 về đọc phiên bản cũ và giữ số đếm `seed-rerun`.”

**R-9 · Required · PLAN §1 luật 4–6, §7 và prompt Neon.** Luật mới xử lý thứ tự trước PR. Prompt còn yêu cầu gộp `origin/dev` vào hai nhánh **trước khi tách H2/K**. Nếu lần đồng bộ đó mang vào một migration đã đăng ký có mốc lớn hơn migration D6 đang chờ, CI của lát có thể đỏ ngay, trước bước xếp lại mốc của điều phối. Gate so thư mục trên đĩa với dòng cuối registry ở mỗi lần chạy. Bằng chứng `PLAN-D6.md:34–39,184`, `PROMPT-D6-NEON.md:28–31,40–41`, `test/gates/migration-order.gate-spec.ts:23–35,80–91`.

**Chữ thay** — “Sau mỗi lần đưa `dev` vào nhánh gộp, kể cả trước H2/K, người thực hiện đồng bộ đối chiếu `prisma/migrations` với `scripts/verify/merged-migrations.txt` trước khi chạy CI. Giữ tên migration đã vào `dev` và tên 5B. Dời các migration D6 chưa phát hành bị xếp trước hoặc bằng mốc cuối, giữ thứ tự phụ thuộc. Điều phối lặp lại phép kiểm trên SHA mở từng PR và đăng ký tên cuối của migration sau mỗi lượt phát hành.”

**R-10 · Required · PLAN §5b, C2.** `subscription-purchase.http-spec.ts` có ca `safeParse` đòi `quantityChangeReason: '  New hires  '` được chấp nhận và cắt khoảng trắng. DTO strict sau C2 phải từ chối chính ô đó. Dòng 5b cho đổi các ca mã lỗi service trong cùng tệp, còn ca kiểm schema này giữ kỳ vọng cũ. Bằng chứng `SPEC-D6.md:167–172`, `PLAN-D6.md:155,167–169`, `subscription.dto.ts:83,114–116`, `subscription-purchase.http-spec.ts:234–240`.

**Chữ thay** — “Thay ca schema chấp nhận và trim `quantityChangeReason` bằng ca PATCH gửi riêng ô này và nhận 422 `VALIDATION_ERROR`; xác nhận `SubscriptionChangeService.update` không được gọi.”

**R-11 · Required · SPEC C3 và FE-HANDOFF.** Bảng thân route hủy ghi `closure` như ô bắt buộc, còn đoạn ngay dưới quy định nó tùy chọn ở schema. Nếu coder làm theo bảng, ca một dòng `VENDOR_REFUSED` có `nextPeriod` nhưng không có `closure` bị DTO chặn thay vì ghi 201. Ca thiếu `nextPeriod` cũng mất mã nghiệp vụ `NEXT_PERIOD_REQUIRED`. Bằng chứng `SPEC-D6.md:176–184`, `FE-HANDOFF.md:14`, `subscription-renewal-record.integration-spec.ts:204–239`, `renewal-record.policy.ts:148–151`.

**Chữ thay** — “Thân `cancellations` có `closure?`. Chỉ khi `outcome = AS_DECIDED` mới bắt buộc gửi `closure` và cả hai xác nhận đều `true`. Với `VENDOR_REFUSED` hoặc `DIFFERENT`, giữ phép kiểm `nextPeriod` tại service và mã `NEXT_PERIOD_REQUIRED`.”

**R-12 · Required · PLAN-D6-E §6.** Tên khuôn E2 là tên một migration đã đăng ký. Đổi mốc nhưng giữ hậu tố như khi xếp lại migration vẫn làm test lịch sử đỏ: `migrationEndingWith` đòi đúng một thư mục có hậu tố `_requests_drop_retired_enum_values`. Bằng chứng `PLAN-D6-E.md:133,164`, `scripts/verify/merged-migrations.txt:353`, `retired-enum-values-migration.integration-spec.ts:16`, `test/support/migration-history.ts:29–34`.

**Chữ thay** — “Tạo `prisma/migrations/<mốc UTC mới>_d6_drop_retired_enum_values/migration.sql`. Test E2 tìm theo hậu tố `_d6_drop_retired_enum_values` để chịu được đổi mốc. Giữ nguyên thư mục lịch sử `20261231001500_requests_drop_retired_enum_values`.”

Trong phần VD được mở lại, tôi xác nhận bằng đọc tĩnh rằng VD-8c, VD-9/9b/10, VD-12d và VD-17 ca ba có đường dựng dữ kiện. Các bản và tên nhánh trong hai prompt khớp PLAN từng lát. Mỗi lát có một người phụ trách và tôi không thấy vòng chờ trong các điều kiện đã ghi.

**Phần chưa kiểm:** Chưa chạy test, MUT, CI, nightly hoặc migration trên PostgreSQL. Chưa xác nhận SHA sau khi gộp các lát trước, trạng thái GitHub hay số đếm VPS cho C4/E2. Lượt này chỉ đọc, không sửa tệp, không commit, không gọi mạng và không đọc `.env`.