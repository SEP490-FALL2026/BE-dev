# PROMPT FIX-236 (Neon) — sửa sau review đầy đủ #236 (Đợt 2 nhánh A), bản 1.0 — 15/12/2026

Repo: `D:/FPT/FALL2026/Code/BE-dev-software-license-management`. Nhánh mới `fix/d2a-review-236` từ `origin/dev` (≥ `9eb3017de`). Trả lời tiếng Việt.
Căn cứ: SPEC Đợt 2 bản 0.10 (`docs/reviews/packages/d2-thu-hoi-2026-12-13/SPEC.md`, §14 thắng §13, §13 thắng phần trước) + quyết định Owner 15/12 (ghi dưới, mã D15-19, D15-20).

## Skill (đọc đủ `SKILL.md` trước khi làm)

`superpowers:executing-plans` + `superpowers:test-driven-development` (code); `superpowers:verification-before-completion` (kiểm); `code-review-and-quality` (tự review diff cuối); BE: `be-quick-check`.

## LUẬT CỨNG

1. Không đổi hành vi nghiệp vụ ngoài mục "Hành vi đúng" dưới đây, kể cả thấy tốt hơn ⟹ ghi `D-n` "cần Owner", giữ hành vi cũ.
2. Không làm yếu test / gate / manifest để xanh; không sửa kỳ vọng `VD-n` hay số `seed-rerun` để xanh.
3. Spec unit đặt cạnh tệp nó kiểm; test lỗi kiểm mã lỗi, không chỉ HTTP status.
4. Chỉ sửa tệp trong danh sách từng task. Cần tệp khác ⟹ dừng phiên, báo điều phối. SPEC/prompt chưa nói ⟹ **mục bỏ**: giữ nguyên mục đó, ghi `D-n` vào `PROGRESS-FIX-236.md` (`| D-n | mục | tệp | việc thấy | đề xuất |`), làm tiếp.
5. Kiểm trên máy chỉ quick check (`be-quick-check`: typecheck, lint, unit liên quan, `pnpm arch:check`, `pnpm rules:check`); integration chạy trên GitHub CI.
6. Commit không có attribution AI. Push **chỉ** nhánh `fix/d2a-review-236`; không mở PR, không push `dev`/`main`.
7. Dừng phiên khi: `VD-n` lệch kết quả không do test cũ; CI đỏ sau 3 vòng; cần tệp ngoài danh sách.

Thứ tự: F-1 ⟹ F-2 ⟹ F-3, mỗi task một commit build được.

## Task F-1 — test R-21 kiểm đúng mã thông báo (Required)

- Tệp: `test/integration/personnel/transfer-read-grace.integration-spec.ts` (ca "R-21: stepping down from a role is not a transfer…").
- Hiện tại hai câu SQL đếm `in_app_notifications WHERE code = 'TRANSFER_EFFECTIVE'` — mã này **không tồn tại** (không có trong `IN_APP_NOTIFICATION_CODES`), nên luôn 0 = 0.
- Sửa: cả hai chỗ đếm `code = 'TRANSFER_RIGHTS_REVOKING'` (mã thông báo duy nhất của điều chuyển, SPEC §3.3(2), §14.3). Không đổi phần khác của ca.
- Tự kiểm ca còn bắt được lỗi: đột biến tạm (không commit) cho đổi vai gọi gửi `TRANSFER_RIGHTS_REVOKING` không được — nếu không làm được ở unit, ghi rõ trong PROGRESS là ca chỉ chạy integration.

## Task F-2 — SLA đơn vị `TRANSFER`: hạn = hạn sớm nhất của lý do, kể cả lý do trên tác vụ đã thất bại (D15-19)

**Hành vi đúng (SPEC §3.8 nguyên chữ):** `dueOn` của đơn vị `TRANSFER` = `due_on` sớm nhất của mọi lý do `provisioning_task_reasons` có `reference_kind = 'DEPARTMENT_TRANSFER'`, `reference_id` = id điều chuyển, `withdrawn_at IS NULL`, tác vụ `kind = 'REVOKE'`, **không lọc trạng thái tác vụ** (gồm `CLOSED_FAILED`, `CANCELLED`). Không có lý do nào ⟹ `dueOn` = ngày hiệu lực (như hiện có). Trạng thái / ngày xong của đơn vị **không đổi** (vẫn từ tác vụ mở / đã xong như `revocationTasksOf` hiện có).

- Tệp:
  - `src/modules/licensing/dashboard-facts/dashboard-facts.repo.ts` — hàm mới `revocationReasonDueOf(referenceKind, referenceIds)`: một câu cho mỗi 100 tham chiếu (cùng `REFERENCES_PER_READ`), trả `Map<referenceId, Date>` = `MIN(due_on)` theo điều kiện trên (bỏ dòng `due_on` null).
  - `src/modules/licensing/dashboard-facts/dashboard-facts.service.ts` — chuyển sang `BusinessDate` (`fromDateColumn`).
  - `src/modules/licensing/public/licensing-dashboard.api.ts` (+ `licensing-dashboard.types.ts` nếu cần kiểu) — hàm cổng `revocationReasonDueOf`.
  - `src/modules/dashboards/revocation-sla/revocation-sla-query.service.ts` — đơn vị `TRANSFER` lấy `dueOn` từ hàm mới (thay đoạn `reasonDueDates` đang lấy từ `unitTasks`); `OFFBOARDING` không đổi.
  - Spec: `revocation-sla-query.service.spec.ts` (ca: 2 lý do hạn khác nhau ⟹ lấy nhỏ hơn; không lý do ⟹ ngày hiệu lực; lý do trên tác vụ `CLOSED_FAILED` vẫn tính), spec repo/service licensing nếu thư mục có sẵn spec.
  - Integration: `test/integration/dashboards/revocation-sla.integration-spec.ts` — thêm **VD A-40**.
- **VD A-40 (I):** điều chuyển hiệu lực T2 14/12; bộ quét 14/12 mở tác vụ `TRANSFER` hạn 14/12; IT báo thất bại rồi đóng `CLOSED_FAILED`; IT phòng mới gọi `POST /department-transfers/{id}/revocations` ngày CN 20/12 ⟹ tác vụ mới hạn 20/12; IT hoàn tất 20/12 ⟹ `GET /reports/revocation-sla?source=TRANSFER` (khoảng 01/12–31/12/2026): đơn vị có `dueOn` `2026-12-14`, `onTime` `false`. Fixture theo luồng có sẵn (route báo thất bại / đóng thất bại như các test reopen `transfer-revocation-reopen.integration-spec.ts`), không ghi SQL thẳng vào bảng tác vụ.
- **MUT-F2 (máy):** trong `revocation-sla-query.service.ts` lấy `max` thay `min` ⟹ spec unit 2 lý do phải đỏ. **MUT-F2b (CI, nhánh `mut/fix236-F2b`, xóa sau khi chạy):** hàm repo mới thêm lọc `task.status IN (OPEN, COMPLETED)` ⟹ A-40 phải đỏ.

## Task F-3 — SLA đơn vị `OFFBOARDING`: ngày bắt đầu = hạn = ngày cuối (D15-20)

**Hành vi đúng:** như đơn vị `TRANSFER` (bắt đầu = hạn = ngày hiệu lực): đơn vị `OFFBOARDING` có `startOn` = `last_working_day`, `dueOn` = `revocation_due_on` (= ngày cuối từ D14-8,
không đổi). Đơn vị được chọn khi `startOn` ∈ `[from, to]` (tức `last_working_day` ∈ `[from, to]`, thay khoảng lùi 1 ngày hiện có). Luật `onTime`, `workingDays`
(`revocation-sla.policy.ts` `outcomeOf`, `workingDaysBetween`) **không đổi** — xong trước ngày cuối ⟹ `workingDays` 0 (hàm có sẵn trả 0 khi `to <= from`).

- Tệp:
  - `src/modules/personnel/dashboard-facts/dashboard-facts.repo.ts` — `departureWindows`: `startOn = lastWorkingDay`; điều kiện `lastWorkingDay: { gte: from, lte: to }`; sửa chú thích hàm (bỏ "the day after the last working day").
  - `src/modules/dashboards/revocation-sla/revocation-sla.controller.ts` (+ `revocation-sla.dto.ts` nếu mô tả nhắc "ngày sau ngày cuối") — mô tả OpenAPI: đơn vị nghỉ việc bắt đầu và hạn ở ngày cuối.
  - Spec unit của `departureWindows` nếu có sẵn; integration `test/integration/dashboards/revocation-sla.integration-spec.ts` — thêm **VD A-41**; ca cũ đang khóa `startOn = ngày cuối + 1` sửa kỳ vọng theo D15-20 (§9 (a)), ghi PROGRESS.
- **VD A-41 (I):** khoảng 01/12–31/12/2026. Hồ sơ X ngày cuối T6 18/12, IT hoàn tất mọi tác vụ T5 17/12 ⟹ `startOn` 18/12, `dueOn` 18/12, `onTime` true, `workingDays` 0. Hồ sơ Y ngày cuối 18/12, xong T2 21/12 ⟹ `onTime` false, `workingDays` 2. Hồ sơ Z ngày cuối 30/11 ⟹ **không** có trong báo cáo.
- **MUT-F3 (CI, nhánh `mut/fix236-F3`, xóa sau khi chạy):** đặt lại `startOn = lastWorkingDay + 1` ⟹ A-41 phải đỏ.
- `openapi.json` sẽ đổi phần mô tả ⟹ `pnpm openapi:export` sinh lại, commit cùng task (chỉ chữ mô tả được đổi; đổi khác ⟹ dừng, báo).

## Kiểm, báo cáo

- Quick check trên máy; `pnpm openapi:export` (chỉ được đổi chữ mô tả của F-3; đổi khác ⟹ dừng, báo); `pnpm arch:routes`, `pnpm arch:graph` nếu `arch:docs:check` đỏ.
- Push nhánh ⟹ CI `ci.yml` xanh; chạy `MUT-F2b`, `MUT-F3` lần lượt trên nhánh `mut/…` (đỏ = đột biến bị bắt), xóa nhánh `mut/…`.
- `docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS-FIX-236.md`: task, commit, lệnh đã chạy + kết quả, MUT, link CI, `D-n`.
- Dòng cuối vào `D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm> fix/d2a-review-236 <sha7> CI <xanh|đỏ>`.
