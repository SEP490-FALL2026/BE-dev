# PROMPT Neon — làn S Đợt 4, sửa sau review vòng 1 — 22/12/2026

Nhánh `feat/d4-doi-goi`, từ `d4a4ed5ebf4170b2263cea1ae1ee6c80df9cc7bc`. SPEC: `SPEC-S-2.0.md` bản **2.0.11**. Review: `review/REVIEW-D4-S-2026-12-22.md`. Đọc cả hai bằng `git show origin/docs/coordinator-2026-12-22c:docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/<tệp>`.

Review không thấy lỗi trong mã sản phẩm. Lượt này chỉ sửa **mô tả API và test**. Test mới đỏ vì mã sai ⟹ ghi GAP, dừng, báo; không tự sửa logic.

**Điều kiện bắt đầu:** Owner báo `fix/deps-mysql2` đã merge vào `dev`.

## Việc

1. `git fetch origin`, `git merge origin/dev` đúng một lần (không rebase), `pnpm install --frozen-lockfile`.
2. **Mô tả 409** (SPEC §6) ở `src/modules/licensing/provisioning/tasks/provisioning-tasks.controller.ts` cho `provisioningTaskGrant` và `provisioningTaskComplete`, viết tiếng Anh như các mô tả bên cạnh; `pnpm openapi:export` cùng commit. Vẫn 511 operation.
3. **Test mới:** VD-43 vào `plan-switch-in-place-reads.integration-spec.ts`; VD-44, VD-45 vào `plan-switch-in-place-guards.integration-spec.ts`. Mỗi VD một `it`, tên bắt đầu bằng mã VD.
4. **Test cũ làm đúng bảng VD:**
   - VD-14(b): ghi kỳ kế qua `POST /api/v1/subscription-renewals` như SPEC, đủ `P`, `Q`, `expected_end_date`; assert `S.renewedById` có và chỉ chép `P′`, `Q′`.
   - VD-28: điều chuyển thật, hiệu lực 15/12/2026; assert khoản `TRANSFER_EFFECTIVE` 170.000 do hệ thống ghi trước khi mở `N`.
   - VD-6: assert `reason = REVOCATION_OPEN`. VD-6, VD-14(b)(c)(d), VD-24, VD-27: assert `L.valid_until`, `N.granted_on`, trạng thái tác vụ không đổi sau khi bị từ chối.
   - VD-35(b): assert không có `details.sourceAssignmentId`, `details.revocationTaskId`, DB không đổi.
   - Không dựng được đúng SPEC ⟹ ghi GAP kèm lý do, không tự thay bằng SQL.
5. JSDoc `reportOutcome` (`access-request-grant.listener.ts`): `§5.5` ⟹ `§5.4`.
6. **Đột biến trên máy**, hoàn tác ngay, ghi vào bảng MUT:
   - MUT-22: bỏ lọc `N` ở `RuleSeatsRepo.listOpen` ⟹ VD-43 đỏ.
   - MUT-23: bỏ lọc `N` ở `ExpiryRevocationRepo.rightsToAsk` ⟹ VD-43 đỏ.
   - MUT-24: bỏ nhánh `byAccount` ở `assertNoPendingInPlaceConflict` ⟹ VD-44 đỏ (201).
   - MUT-25: bỏ ánh xạ `23P01` ở `ProvisioningGrantCompletion.recordGranted` ⟹ VD-45 đỏ (500).
7. Kiểm: `pnpm check` (`NODE_OPTIONS=--max-old-space-size=8192`), integration các tệp `plan-switch-in-place*`, `plan-switch-provisioning`, `year-start-in-place-switch`, `role-right*`.
8. `git push origin feat/d4-doi-goi`; `gh workflow run ci.yml --ref feat/d4-doi-goi`, đối chiếu `headSha`; xanh ⟹ `gh workflow run nightly.yml --ref feat/d4-doi-goi -f ref=<SHA 40 ký tự>`.

## Tệp được sửa

`provisioning-tasks.controller.ts`, `openapi.json`, `access-request-grant.listener.ts` (chỉ JSDoc), ba tệp test `plan-switch-in-place*.integration-spec.ts` nêu trên, `PROGRESS-D4-S.md`, tệp sinh lại sau merge (`openapi.json`, `docs/generated/module-graph.md`). Tệp test vượt trần 800 dòng ⟹ được tách thêm một tệp `plan-switch-in-place-<chủ đề>.integration-spec.ts`. Cần tệp khác ⟹ GAP, dừng.

## Luật cứng

Giữ nguyên khối "Luật cứng" của `PROMPT-NEON-S-2.0.md` (GAP a–d, không sửa kỳ vọng VD, không `git stash`, commit không ghi công AI, không mở PR, không merge vào `dev`).

## Báo cáo

SHA cuối 40 ký tự, run ID CI và nightly, bảng MUT-22 → 25, bảng GAP, phần chưa kiểm; một dòng `D:/FPT/FALL2026/NOTE MD/logs.txt`. Rồi dừng chờ review.
