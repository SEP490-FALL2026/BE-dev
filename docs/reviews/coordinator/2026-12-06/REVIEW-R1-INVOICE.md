# Review điều phối — gói R1 (PR #181) và invoice-number-style (PR #182), 06/12/2026

## Kết luận

| Gói                        | Nhánh @ SHA                              | CI                                                                                   | Kết luận                                                        |
| -------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Neon R1                    | `fix/pre-demo-audit-r1` @ `ce73613bd`    | `47620833451` xanh; nightly `flows` xanh (`47620836385`)                             | **Đạt, merge được**; 1 Important để gói R1b, 1 Minor ghi nợ #95 |
| Codex invoice-number-style | `fix/invoice-number-style` @ `d1a50cca1` | `47620922001` xanh trừ `integration (2)` = lỗi có sẵn `group-request-spend` (R1 sửa) | **Đạt**; merge sau #181 rồi chạy lại CI                         |

## Phát hiện

- **Important I-1 (R1 Task 2, log Neon `D-1`):** `closeObsolete` đóng phiếu chưa giao IT ⟹ vi phạm CHECK `saas_issues_assignee_when_handled`
  (`20261124100400_saas_issue_awaiting_assignee`) ⟹ `23514`, exception thoát `SaasIssueSweepService.run()`, lượt quét dừng giữa trang, lặp mỗi giờ.
  Prompt R1 ghi "Không migration" (lỗi của prompt) mà VD-9 lại đòi đóng. Owner 06/12 chọn migration nới CHECK ⟹ `PROMPT-NEON-R1B-SWEEP-NIGHTLY.md` Task 1.
- **Minor M-1 (R1 Task 5e):** IT được giao phiếu mất quyền đọc khi người báo chuyển phòng/hết làm thay ⟹ nợ #95.
- Đã kiểm, không lỗi: người báo nghỉ việc vẫn ra phòng cũ (`workDepartmentsOf` lấy placement gần nhất) nên IT đọc được phiếu `REPORTER_LEFT`;
  `listSeatsForRules` không lọc ghế đang miễn trừ nên 5a không đóng nhầm miễn trừ; đổi kỳ vọng test integration (`saas-issue-department`, `purchase-invoice-decision`)
  đúng quyết định Owner #91/#90; `group-request-spend` chỉ đổi thứ tự SQL, không đổi kỳ vọng.
- Invoice: locale `en` chỉ khi có nhóm nghìn kiểu Anh và không có kiểu Việt; ngày không phụ thuộc locale (`dateOf` không nhận locale); VND `649,5` vẫn `AMBIGUOUS`.

## Mutation điều phối tự chạy (worktree tách `mut-coord-r1`, đã gỡ)

| Mutant                                             | Probe                                     | Kết quả |
| -------------------------------------------------- | ----------------------------------------- | ------- |
| Hàng đợi trả `{ ...record.evidence }`              | `decision.service.spec.ts`                | bị bắt  |
| `validUntil < today` thay `<=`                     | `saas-issue.repo.spec.ts`                 | bị bắt  |
| Bỏ sổ seat (luôn `purchasedQuantity` của thuê bao) | `subscription-granting.repo.spec.ts`      | bị bắt  |
| Khóa chiếm chỗ chỉ theo thuê bao                   | `stock-summary/*`                         | bị bắt  |
| Bỏ kiểm `NOT_IN_CHARGE`                            | `vendor-account-decision.service.spec.ts` | bị bắt  |
| Bỏ kiểm IT làm phòng ở `visible()`                 | `saas-issue/*`                            | bị bắt  |
| Bỏ ưu tiên `REPORTER_LEFT`                         | `saas-issue.repo.spec.ts`                 | bị bắt  |
| Invoice: bỏ điều kiện "không có nhóm kiểu Việt"    | `invoice-reading/*`                       | bị bắt  |
| Invoice: số âm không nhận ký hiệu tiền             | `invoice-reading/*`                       | bị bắt  |

## CI cũ

- CI `main` `351fdcf50` (`47608345593`) đỏ ở `integration (2)` (`group-request-spend`, `employees_contract_end_date_check` do `hire_date` 01/01 đặt sau
  `contract_end_date`) ⟹ **deploy bị bỏ qua**, VPS vẫn bản `56292f6`. R1 sửa test này ⟹ sau khi #181 vào `dev` ⟹ `main`, CI/CD xanh và deploy.
- Nightly: `mutation` đỏ vì 2 mutant `UNAPPLIED` (code đổi từ 09/11 và 17/11); `integration` bị hủy vì một runner chạy toàn bộ > 50 phút ⟹ R1b Task 2, 3.
