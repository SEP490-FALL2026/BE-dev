# EGM gọn (Stage 7 + 9, 3 reviewer Sonnet) — Đợt 1b SPEC/PLAN/PROMPT 1.0 — 13/12/2026

Target `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1b-1.0.md`. Kết luận: **NO-GO** — 5 Blocker, ~20 Major (gộp).

## Blocker
| # | Phát hiện | Bằng chứng | Reviewer |
| --- | --- | --- | --- |
| 1 | `formAttachmentId` bắt buộc + đọc tệp thật ⟹ mọi test/seed nộp đề xuất vỡ (fake storage trả 4 byte; harness chỉ chèn dòng DB) — PLAN không có task | `test/support/fake-object-storage.ts`, `test/support/budget-files.ts:11-27`, `src/cli/seed/steps/budget.steps.ts:70-89`, ~20 suite | design B1, codebase M2, readiness M1 |
| 2 | Đọc/parse tệp trước kiểm quyền/kỳ ⟹ DoS; `form-check` không trần | `proposal.service.ts:39-76` | design B2 |
| 3 | `issue` bị sàn chặn ⟹ Finance kẹt (`APPROVED_AWAITING_ISSUE` không sửa được — `budget.policy.ts:51`) | `version-issuance.service.ts` | design B3 |
| 4 | SPEC §2 sai: `issueCode`/`issue` không kiểm trần, `issueCode` không có giao dịch/khóa | `version-issuance.service.ts:77-153` | codebase B1 |
| 5 | Điều kiện bắt đầu không kiểm được bằng lệnh; tham chiếu phiên bản SPEC Đợt 1 lệch | PROMPT | readiness B1 |

## Major (gộp)
Hạ tầng xlsx: kiểu lỗi trung lập (`infrastructure-knows-no-module`), chỉ dời phần zip guard, `cellText` mất kiểu, `readSheet` gắn hằng số import nhân sự; giới hạn dòng/cột/`problems[]`; `kind` thiếu (tệp hỏng, không dòng Tổng, 0 dòng); khớp nhãn (chuẩn hóa, Tổng theo tiền tố); ô Tổng không `result`, ô lỗi công thức, kiểu ô khác; tiền tệ báo cáo ≠ VND (`BUDGET.CURRENCY_NOT_REPORTING`); `formLines` ở danh sách nặng + gate `api-collection` cần `maxItems`, `LD-n`, owner; `readObject` đọc `finalObjectKey`, giới hạn theo `sizeBytes`, kiểu trả `Uint8Array`, lỗi vượt cỡ, fake + `upload-inspection.spec.ts`; etag không lưu, `copyIfMatch` không dùng để kiểm; IDOR `form-check` dùng cùng decorator `RequireRolesOrGrants` + `requireHeadOfAnyUnit`; messages budgets theo `budget.errors.ts`/`budget.http-errors.ts`/`BUDGET_ERROR_EXAMPLES`; registry route-code (`openapi-example-route-codes-budgets.ts`, `-brv2.ts:73-93` cho issuance), `openapi-example-manifest.ts`, `api-coverage-manifest.ts`; thư mục `budgets/budget` 25/25, `budgets/version` 24; group `proposal/form/` cần điểm vào `proposal-form.*`; sàn: thứ tự với trần năm, phiên bản điều chỉnh/baseline, `issue` nhiều phiên bản, khóa nặng khi tính toàn tổ chức; README/dto "never stops a sending" phải sửa; bảng tệp theo task.
