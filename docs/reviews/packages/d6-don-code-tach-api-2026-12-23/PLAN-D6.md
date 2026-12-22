# PLAN Đợt 6

- **Bản:** 0.1 (23/12/2026), theo `SPEC-D6.md` 0.1. **Chưa chạy EGM.** Tên tệp và số đếm lấy ở `origin/dev` `e0697122b`.

## 0. Soát lại trước khi giao (điều phối)

Chạy trên `dev` sau khi các nhánh đang chạy đã merge; lệch thì sửa SPEC và PLAN trước EGM.

```bash
git grep -nE "revocation-completion|/provisioning-tasks/.*/complete" origin/dev -- src test
git grep -nE "purchase-invoices(/preview)?['\"\`]" origin/dev -- src/cli test
git grep -lE "/subscriptions['\"\`]" origin/dev -- src/cli test
git grep -nE "subscription-renewals" origin/dev -- src/cli test
git grep -nE "provisioningTaskComplete|purchaseInvoice(Submit|Preview)|subscriptionCreate|subscriptionRenewal(Propose|RecordOutcome)" origin/dev -- src test
```

Đếm hồ sơ gia hạn cũ trên VPS (chỉ đọc): `SELECT state, count(*) FROM subscription_renewals GROUP BY state;`

## 1. Nhánh và thứ tự

| Lát | Nhánh                           | Tách từ  | Merge vào                               |
| --- | ------------------------------- | -------- | --------------------------------------- |
| A   | `feat/d6-a-provisioning-routes` | `int/d6` | `int/d6`                                |
| B   | `feat/d6-b-invoice-routes`      | `int/d6` | `int/d6`                                |
| C   | `feat/d6-c-subscription-routes` | `int/d6` | `int/d6`                                |
| D   | `feat/d6-d-swagger-cleanup`     | `int/d6` | `int/d6`; D1 làm sau khi A, B, C đã vào |

`openapi.json`, `docs/generated/` do mọi lát sinh lại ⟹ nhánh merge sau phải gộp `int/d6` rồi chạy lại generator, không giải xung đột bằng tay. Hai chat không chạy nightly cùng lúc.

## 2. Lát A

| Task | Tệp chính                                                                                                                                                  | Ghi chú                                                                                                                        |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| A1   | `licensing/provisioning/provisioning.dto.ts`, `public/licensing.errors.ts`, `provisioning.http-errors.ts`                                                  | Schema 9 thân; lỗi `COMPLETION_ROUTE_MISMATCH`                                                                                 |
| A2   | `tasks/provisioning.service.ts`, `tasks/provisioning-grant-completion.service.ts`                                                                          | `input.expected: 'PERSONAL' \| 'SEAT' \| 'KEY' \| 'INTERNAL' \| 'EXTENSION'`; kiểm ở đầu `write`, trước `evidenceFiles.attach` |
| A3   | `revocation-completion/revocation-completion.service.ts`                                                                                                   | `input.expected`; đọc `planOf` trước `files.attach`                                                                            |
| A4   | `tasks/provisioning-completion-tasks.controller.ts` (mới), `revocation-completion/revocation-tasks.controller.ts`, `licensing.module.ts`                   | Xóa hai route cũ                                                                                                               |
| A5   | `src/cli/seed/steps/request-actions.ts`, `returns.steps.ts`, `personnel.steps.ts` và spec                                                                  | Chọn route theo kiểu cấp                                                                                                       |
| A6   | Khoảng 22 tệp test thu hồi, 20 tệp test cấp                                                                                                                | Dùng **một** helper test nhận kiểu cấp ⟹ đường dẫn và thân; không sửa kỳ vọng kết quả                                          |
| A7   | `api-coverage-manifest-provisioning-evidence.ts`, `openapi-example-messages-…`, `openapi-example-route-codes-provisioning-evidence.ts`, README `licensing` | Tập mã lỗi mỗi route phải đúng, không chép nguyên bảng cũ                                                                      |

Commit: (1) A1–A4 kèm test mới; (2) A5; (3) A6; (4) A7 và tệp sinh.

## 3. Lát B

| Task | Tệp chính                                                                                                                                                                                            |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1   | `requests/purchase-invoice/purchase-invoice.dto.ts`: ba thân nộp, ba thân xem trước; giữ `invoiceFields` dùng chung; kiểu nội bộ `PurchaseInvoiceSubmitInput` vẫn có `link`                          |
| B2   | Controller mới `purchase-invoice-submissions.controller.ts` cho 6 route; xóa 2 route cũ ở `purchase-invoices.controller.ts`; đăng ký trước controller có `:id`                                       |
| B3   | Seed `demo-documents.steps.ts`, `demo-invoice-period.steps.ts` và spec                                                                                                                               |
| B4   | Test: 7 tệp integration, http hóa đơn, `openapi-presentation.http-spec.ts` (dòng 331), `openapi-request-rules.http-spec.ts` (danh sách mảng `uniqueItems` đổi vì `subscriptionLineIds` nay ở 2 thân) |
| B5   | Manifest, mã lỗi mẫu, README `requests`, `docs/guides/ai-features-usage.md`                                                                                                                          |

## 4. Lát C

| Task | Tệp chính                                                                                                                                                            |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1a  | **Trước khi xóa:** test đối chiếu khai một gói và khai một dòng cho cùng dữ liệu lưu (VD-14), chạy xanh trên mã cũ. Lệch ⟹ GAP, dừng                                 |
| C1b  | `catalog/subscription/subscription.dto.ts`, `subscription.service.ts` (xóa nhánh `planId`), `subscription-lines.service.ts` (`declare`), policy, errors, http-errors |
| C1c  | Seed `catalog.steps.ts` (`subscriptionBody`), test khoảng 35 tệp qua helper chung                                                                                    |
| C2   | `subscription-change.service.ts`, controller, DTO; route `workspace-change`                                                                                          |
| C3   | `subscription-renewal.dto.ts`, `subscription-renewals.controller.ts`; seed `renewals.steps.ts`; 13 tệp test                                                          |
| C4   | Xóa route `outcome`; test http liên quan                                                                                                                             |
| C5   | Manifest, mã lỗi mẫu, README `catalog`, `licensing`                                                                                                                  |

## 5. Lát D

| Task | Tệp chính                                                                                                                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1   | `src/app/openapi-tag-groups.ts` (mới), `configure-application.ts`, test phủ đủ tag                                                                                                                           |
| D2a  | `infrastructure/redis/redis-client.factory.ts` và các nơi đóng: `redis-confirmation-code-store.ts`, `queue-board.mount.ts`, `queue-producers.ts`, `queue-worker-factory.ts`, `fallback-throttler.storage.ts` |
| D2b  | `policies/initial/*.types.ts`, `policies/checklist/system-guards.policy.ts` và spec                                                                                                                          |
| D2c  | BL-#146, phần được làm của BL-#104, NEW-05                                                                                                                                                                   |

## 6. Kiểm trước khi báo xong

`pnpm check`, `pnpm test:http`, `pnpm openapi:export`, integration của module đã chạm trên Postgres riêng, seed; rồi CI và nightly xanh đúng SHA cuối. Tự chạy đủ MUT của lát. Không sửa số đếm trong `seed-rerun`.

## 7. Phần điều phối và Owner

1. Soát mục 0, hỏi Owner SPEC mục 10, chạy EGM, tạo `int/d6`.
2. Review từng lát đủ 16 dòng.
3. Cập nhật `Docs/Figma UI-UX/API-Integration/` (luồng cấp, thu hồi, hóa đơn, thuê bao, gia hạn, `changes/`) khi `int/d6` xong; gửi `FE-HANDOFF.md`.
4. FE xong ⟹ Owner merge `int/d6` vào `dev`, rồi `main`, và nhánh FE cùng lượt.
