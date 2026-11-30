# CI1 — vòng sửa 2 theo Owner D-40/D-41

Skill đã đọc: ponytail full, executing-plans, test-driven-development, be-quick-check, verification-before-completion, systematic-debugging, ponytail-review, code-review-and-quality.

Nền b271f66e/metadata ae71c10a đã push. Owner duyệt D-40 đúng request-actions.ts + request-actions.spec.ts và D-41 đúng patch cbe6087e… ba test integration. Không làm B10 hoặc thay file seed khác.

## Hành vi và TDD

POST seed đầu giữ nguyên; chỉ action APPROVE mới truyền target xác nhận. Sau đúng 422 POLICY.CROSS_CHECK_UNCONFIRMED, details qua zod (UUID, code câu, SAME_GROUP_HELD, mảng 1..100), từng cặp phải khớp requestId/questionCode; nhóm chỉ employeeId của line APPROVE. POST lại đúng một lần với confirmations + note tag scenario. Clean, REJECT, RETURN, sai status/mã/cặp/người hoặc details hỏng giữ lỗi cũ. Lỗi lần POST thứ hai nổi lên, không đệ quy/retry lần ba. Body builder/assertion cũ không đổi. Không đổi guard, state, tiền/quyền runtime.

Unit request-actions thực gọi perform: RED 4 fail/22 pass → GREEN 26/26. Thêm ba ca clean/status, cuối 29 seed + 5 checklist-kit = 34 pass/2 suites; sau tám git restore chạy lại 34/34. Kiểm 5 TS (hai seed + ba integration): typecheck, ESLint, arch (3335 modules/18145 dependencies), rules (565 files/4243 links/0 errors), OpenAPI export, Prettier exit 0; gates 352/17 suites. Có một lỗi lint matcher any trong test mới đã sửa kiểu matcher, không tắt rule. Source seed giữ trần 500 dòng code không kể comment/blank theo ESLint, không thêm file/dependency.

D-41: review-view thêm confirmation vào fixture đã giữ cùng nhóm; backfill vẫn toEqual với content lịch sử trước đúng hai câu 08, không sửa migration cũ; need-checklist vẫn equality itemCode/answer/check toàn nhóm qua codec và thêm metadata PASS/null chỉ APPROVE, rejected không có metadata. Prettier chỉ bố trí dòng của patch đã duyệt. Ba integration CHỈ VIẾT, chưa chạy local/khẳng định GREEN.

## Đột biến

| Ca                       | RED                                  | Restore                                                                                                        | GREEN                      |
| ------------------------ | ------------------------------------ | -------------------------------------------------------------------------------------------------------------- | -------------------------- |
| need-approval-only       | Tests: 1 failed, 28 passed, 29 total | `git restore --worktree -- src/cli/seed/steps/request-actions.ts`, index diff exit 0, normalized text SHA bằng | Tests: 29 passed, 29 total |
| same-request             | Tests: 1 failed, 28 passed, 29 total | `git restore --worktree -- src/cli/seed/steps/request-actions.ts`, index diff exit 0, normalized text SHA bằng | Tests: 29 passed, 29 total |
| same-question            | Tests: 1 failed, 28 passed, 29 total | `git restore --worktree -- src/cli/seed/steps/request-actions.ts`, index diff exit 0, normalized text SHA bằng | Tests: 29 passed, 29 total |
| approved-group-person    | Tests: 1 failed, 28 passed, 29 total | `git restore --worktree -- src/cli/seed/steps/request-actions.ts`, index diff exit 0, normalized text SHA bằng | Tests: 29 passed, 29 total |
| error-code               | Tests: 1 failed, 28 passed, 29 total | `git restore --worktree -- src/cli/seed/steps/request-actions.ts`, index diff exit 0, normalized text SHA bằng | Tests: 29 passed, 29 total |
| error-status             | Tests: 2 failed, 27 passed, 29 total | `git restore --worktree -- src/cli/seed/steps/request-actions.ts`, index diff exit 0, normalized text SHA bằng | Tests: 29 passed, 29 total |
| spend-approval-only      | Tests: 1 failed, 28 passed, 29 total | `git restore --worktree -- src/cli/seed/steps/request-actions.ts`, index diff exit 0, normalized text SHA bằng | Tests: 29 passed, 29 total |
| retry-failure-propagates | Tests: 1 failed, 28 passed, 29 total | `git restore --worktree -- src/cli/seed/steps/request-actions.ts`, index diff exit 0, normalized text SHA bằng | Tests: 29 passed, 29 total |

Các lệnh/log thật: NOTE MD/CodexCron/w5a-CI1-fix2-mutations.json; không commit mutant.

## Lệnh kiểm

- `pnpm.cmd exec prettier --write src/cli/seed/steps/request-actions.spec.ts src/cli/seed/steps/request-actions.ts test/integration/policies/policy-library.integration-spec.ts test/integration/requests/access-request-review-view.integration-spec.ts test/integration/requests/need-checklist.integration-spec.ts` → exit 0; `w5a-CI1-fix2-format-write.log`.
- `pnpm.cmd typecheck` → exit 0; `w5a-CI1-fix2-typecheck.log`.
- `pnpm.cmd exec eslint src/cli/seed/steps/request-actions.spec.ts src/cli/seed/steps/request-actions.ts test/integration/policies/policy-library.integration-spec.ts test/integration/requests/access-request-review-view.integration-spec.ts test/integration/requests/need-checklist.integration-spec.ts` → exit 0; `w5a-CI1-fix2-lint.log`.
- `pnpm.cmd arch:check` → exit 0; `w5a-CI1-fix2-arch.log`.
- `pnpm.cmd rules:check` → exit 0; `w5a-CI1-fix2-rules.log`.
- `pnpm.cmd openapi:export` → exit 0; `w5a-CI1-fix2-openapi.log`.
- `pnpm.cmd test:gates` → exit 0; `w5a-CI1-fix2-gates.log`.
- `pnpm.cmd test -- src/cli/seed/steps/request-actions.spec.ts src/cli/seed/steps/checklist-kit.spec.ts --runInBand` → exit 0; `w5a-CI1-fix2-unit.log`.
- `pnpm.cmd exec prettier --check src/cli/seed/steps/request-actions.spec.ts src/cli/seed/steps/request-actions.ts test/integration/policies/policy-library.integration-spec.ts test/integration/requests/access-request-review-view.integration-spec.ts test/integration/requests/need-checklist.integration-spec.ts` → exit 0; `w5a-CI1-fix2-format.log`.

Tự review hai caller need/spend + group, transport API seed và source codec checklist: không gửi confirmation trước khi biết mismatch, chỉ approved người/bước, không nuốt lỗi. Chưa verdict merge/CI: lượt kiểm lại b271f66e vẫn đang chạy, quality unit/gates xanh nhưng script card cũ đỏ; D-42 chờ quyền đúng hai file. Full test chỉ chạy trên CI GitHub.
