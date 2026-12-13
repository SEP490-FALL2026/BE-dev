# Giao Bảo — gói đổi gói (plan-switch) Đợt 2 (03/12 tối)

> Bảo nhận lại gói của Neon. **Chỉ bắt đầu khi PR gói bằng chứng IT (`feat/it-evidence-file-required`) đã merge vào `dev`.** Prompt gốc:
> `docs/reviews/packages/plan-switch-2026-12-03/NEON-PROMPT-plan-switch-fix-r1.md` — làm **mục "Đợt 2"** + LUẬT CỨNG của prompt đó, cộng các điểm dưới (điểm dưới thắng khi khác).
> Review lượt 2: `packages/plan-switch-2026-12-03/REVIEW-CODE-opus.md` mục "Lượt 2". Nhánh `feat/plan-switch` (tip `cd027db39`, Đợt 1 đã đạt). Báo cáo ghi đè `NOTE MD/log2.txt`.

## Owner đã quyết (không làm thêm code)

- **D-6 = A:** Request tiếp tục gửi lại sau _Trả về_ vẫn kiểm GH-4 (giữ SPEC 2.2 §3.2). 0 code; một dòng `DOCS-CHANGES.md`.
- **D-7 = A:** `planSwitch` chỉ ở màn chi tiết + response hành động. **Không** thêm vào 4 danh sách; ghi `FE-NOTES.md` "danh sách: sau demo".

## Đợt 2 — việc

1. `git fetch origin && git merge origin/dev` (đã có #145, #148, #151, #152 ngân sách gọn, gói bằng chứng IT). Xung đột dự kiến (đã thử `git merge-tree`):
   - `docs/generated/module-graph.md` (+ `routes.md` nếu có) ⟹ không sửa tay: `pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`.
   - `src/modules/requests/README.md` ⟹ giữ nội dung **cả hai** bên.
   - `src/modules/requests/request-view/access-request-query.service.ts` ⟹ code thật: giữ phần đổi gói **và** phần ngân sách gọn (trần 20 % dự phòng trên màn), đọc kỹ hai bên.
   - `test/http/requests/one-step-resubmission.http-spec.ts` ⟹ giữ ca của cả hai bên.
   - Số route `openapi-presentation.http-spec.ts`, số đếm `seed-rerun` ⟹ cộng/giữ thay đổi của cả hai bên.
2. **F-1 chuyển thư mục:** sửa **5** import cũ sang `licensing/seat-history/` (gồm `provisioning-replacement.service.spec.ts`, `test/integration/licensing/live-successor.integration-spec.ts`);
   `git grep -n "assignment/assignment-chain.repo\|assignment/assignment-seat-month.repo"` phải rỗng.
3. **Bằng chứng IT có tệp:** mọi lần hoàn tất cấp/thu hồi trong test của gói đi qua harness có tệp (`h.complete`, `RequestHarness(n)` đủ sức chứa); hoàn tất thu hồi cũng bắt tệp
   (`EVIDENCE_FILE_REQUIRED`). Kiểm cả `/offboarding-cases/{id}/revocations` (`accountLock.evidenceDocumentIds`) nếu test gói gọi. Grep mọi test của gói gọi hoàn tất không kèm tệp.
4. **L2-R1:** `plan-switch-provisioning.integration-spec.ts` AC-17 assert theo nhánh: `200` ⟹ `sources` chứa cả `ABRUPT_DEPARTURE` **và** `PLAN_SWITCH`; `409` ⟹ đúng mã lỗi thật (xác
   nhận trong code, vd `PROVISIONING.BENEFICIARY_DEPARTED`); giữ "1 tác vụ sống". **L2-N1 (Nit):** `live-successor.integration-spec.ts` truyền `source` thật cho `insertSeat`.
5. **Ngân sách gọn (FYI, đã kiểm):** Request đổi gói đi qua kiểm `SUBMISSION` ⟹ trần 20 % dự phòng tự áp, **không** cần code thêm. Không sửa `requests/spend/*`.
6. Migration của gói `20261223*` — kiểm `ls prisma/migrations | tail -8` đúng thứ tự sau khi gộp (gói rà soát ngân sách v2 dùng `20261225*`, không đụng).
7. Quick check (`pnpm typecheck && pnpm lint && pnpm arch:check && pnpm test:gates`, jest file đụng) ⟹ push ⟹ `gh workflow run ci.yml --ref feat/plan-switch` ⟹ **8/8 xanh, kể cả
   `seed-rerun`**. Không PR (điều phối mở). Báo cáo `NOTE MD/log2.txt` theo mục "Báo cáo" của prompt gốc.
