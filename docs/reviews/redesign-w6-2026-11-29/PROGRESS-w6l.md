# PROGRESS — Đợt 6 rút gọn (`feat/redesign-w6l`)

> Nhánh: `feat/redesign-w6l` · Worktree: `D:/FPT/FALL2026/Code/w6l` · SPEC: bản **2.2** · PLAN: bản **2.2** · Số operation cuối: **482** (`479 → 480 → 481 → 482`).

**Skill-first:** `superpowers:executing-plans`, `superpowers:test-driven-development`, `.claude/skills/be-quick-check/SKILL.md`, `superpowers:verification-before-completion`, `ponytail` (mức `full`), `superpowers:dispatching-parallel-agents`, `superpowers:systematic-debugging`, `agent-skills:api-and-interface-design`, `.claude/skills/create-migration/SKILL.md`, `automation`.

## Cổng 0 & CI nền

| Mục | Giá trị |
| --- | --- |
| `origin/dev` khi tách | `f7995cba8` (chứa `SPEC.md` bản 2.2) |
| Migration cuối `dev` | `20261211000100_provisioning_evidence_documents` (< `20261213…`) |
| **CI nền (`dev`)** | Run **`46116992628`** (637 đỏ / 108 file — dùng làm mốc phân loại từng test + thông điệp; không chạy lại nền) |
| Số operation nền | `479` |

## Bảng gói

| Gói | W6-xx | Trạng thái | SHA | Ca SPEC | Lệnh kiểm + số thật | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| G0 | Khung đợt | xong | `f47d0592` | PLAN §7 G0 | CI #1b PASS; local `typecheck`, `eslint`, `prettier`, `arch:check`, `rules:check`, `test:gates`, `openapi:export` | `D-1` |
| C-PAR | W6-10 | xong | `21d83e5a` (+ fix `e72adbd2`) | §7.2 (A–G), §10.3 | CI #1b PASS `parameter-reason-schema`, `operating-parameters-http`; `unit` `7/7` (`60/60`) | M `20261213000000` (`regexp_replace`); LUẬT 4(a) |
| C-AUD | W6-11 | xong | `2f88a6ea` + `cc2e4b63` (+ fix `e72adbd2`) | §7.1 (A–M) | CI #1b PASS `http-contract` `131/131`; Filter `6/6` (`49/49`); Catalog `7/7` (`58/58`); `test:gates` `18/18` (`361/361`) | `D-2`, `D-3`; 378 actions, 5 họ động, 5 non-writers |
| C-POL | W6-12 | xong | `74c7432e` | §7.3 (A–H) | CI #1 & #1b PASS `policies-document.http-spec.ts` + `policy-document-published-only.integration-spec.ts`; `unit` `12/12` (`107/107`) | `BODYLESS_RESPONSES` + `409` |
| C-KPI2 | W6-13 | xong | `39836d58` (+ `e72adbd2`, `cbf7fd4e`) | §7.4 (A–H, C2–C7, D2, D3) | CI #2 PASS trọn bộ `access-request-timing-summary.integration-spec.ts` (gồm Ca A) + `access-request-timing-summary.http-spec.ts` (`integration (2)` 0 đỏ mới) | Khóa `(requestId, stepCreatedAt)`, `medianOfSeconds`, loại `SERVICE_ACCOUNT` |
| C-K3 | W6-15 | xong | `eccc4c3a` | §7.5 (A–H) | CI #1 & #1b & #2 PASS `plan-declaration`, `openapi-input-enums`, `plan-http`, `application-intake-http`; `contract-link-integrity` giữ đúng 4 đỏ nền | LUẬT 4(b) xóa `:25`,`:140` & giữ `:182` |
| Kiểm gộp | — | xong | `24aecf41` + `e72adbd2` + `cbf7fd4e` | PLAN §7 | `482` ops (+3/-0, `k3In=0`, `0` mã nội bộ mới); `typecheck`, `lint`, `arch:check`, `rules:check`, `test:gates`, `seed` `51/51` | CI #2 `quality` + `integration-inband` + `e2e-smoke` PASS |
| M-MSG | W6-16 | xong | `21786943` + `f845e13c` + `cb7460c59` | §7.6 (A–G), §10.1 | CI #4 `quality` (`957/957` unit `10704/10704`, `19/19` gates `364/364`), `http-contract` (**`132/132` `2948/2948`**), `integration-inband`, `e2e-smoke` **ALL PASS**; TDD fix `audit-action-catalog.gate-spec.ts:464` & `request-timing.service.ts:105,123` xanh | 155 mã lỗi + 63 khóa thành công (`65` ops); 776 lỗi & 410 khóa nợ đợt 8 ở `pkg/m-msg.md` |
| FIX-W6L-R1 | R1 (1–6) | xong | `41b96712d` + `f2035b73f` | §7.2 `regexp_replace`, KPI-2 K2, C-AUD gate, M-MSG I-1/I-2 | CI #6 `quality` (`957/957` `10709/10709`, `19/19` `368/368`), `http-contract` (**`132/132` `2949/2949`**), `integration-inband`, `e2e-smoke` **ALL PASS**; `access-request-timing-summary.integration-spec.ts` **PASS** (`19.47s`, `0` đỏ mới) | Chờ theo `step.id` + hợp khoảng (`T-W6-34`), sort code point, dịch chỉ câu mặc định + `Vary: Accept-Language` |

## Đột biến (chạy tay, `git restore`, chạy lại xanh)

| Gói | Mục | Đột biến | Kết quả đỏ đúng ca | Sau `git restore` |
| --- | --- | --- | --- | --- |
| C-PAR | W6-10 | Bỏ `reason` khỏi `after` audit (`parameter-change.service.ts`) | ĐỎ 2/10 (Ca A, Ca E) | Khôi phục `after.reason`, 10/10 PASS |
| C-AUD | W6-11 (filter) | Bỏ `\.` khỏi `actionPrefix` regex (`audit-event.dto.ts`) | ĐỎ 1/8 (`actionPrefix without trailing dot`) | Khôi phục `\.`, 8/8 PASS (`6/6` suites `49/49`) |
| C-AUD | W6-11 (gate) | Sửa `'NON_WORKING_DATE.ADDED'` → `'NON_WORKING_DATE.MUTATED'` (`non-working-dates.service.ts:65`) | ĐỎ 2/12: Rule 1 (`MUTATED`) và Rule 2 (`ADDED`) | `git restore`, 12/12 PASS (`18/18` gates `361/361`) |
| C-POL | W6-12 | Sửa tạm `HTML_ESCAPES['<']` thành `'<'` (`policy-document.policy.ts`) | ĐỎ 1/9 (Ca E `escapes HTML special characters`) | Khôi phục `'&lt;'`, 9/9 PASS (`12/12` suites `107/107`) |
| C-KPI2 | W6-13 | Bỏ trừ `requestExcluded` (`request-timing-summary.policy.ts:174-176`) | ĐỎ C7 (`11400`→`15000`) & Service test (`3600`→`7200`) | Khôi phục `- requestExcluded`, `3/3` suites `26/26` PASS |
| C-K3 | W6-15 | Thêm lại `'K3'` vào `provisioningTypeInput` (`plan.dto.ts`) | ĐỎ 1/10 (`plan.dto.spec.ts`: `refuses K3 on declare, update, and list query inputs`) | Khôi phục `'K1','K2','K4','K5'`, `plan.dto.spec.ts` 10/10 PASS |
| M-MSG | W6-16 (Ca F) | Đặt `POLICY.NOT_FOUND.en = ''` (`w6-core.messages.ts`) | ĐỎ `user-messages.gate-spec.ts` (`policyDocumentGet 404 POLICY.NOT_FOUND: empty en translation`) | Khôi phục, `test:gates` `19/19` (`363/363`) PASS |

## CI GitHub

| Lần | Cổng / lúc | Nhánh | Run id · link | Kết quả | So với nền `46116992628` |
| --- | --- | --- | --- | --- | --- |
| 0 | Nền `dev` | `dev` | [`46116992628`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628) | `select`, `quality`, `http-contract`, `integration-inband` PASS; `integration (1/2/3)` 637 đỏ / 108 file (638 mục summary) | Mốc gốc |
| 1 | Kiểm gộp #1 | `feat/redesign-w6l` | [`46315045462`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46315045462) | `select`, `quality`, `integration-inband`, `e2e-smoke` PASS; `http-contract` 2938/2940 PASS (2 đỏ); `integration (1/2/3)` 644 đỏ | +8 đỏ mới — đã sửa & ghi `FIX-TEST-w6l.md` |
| 1b | Xác nhận fix #1 | `feat/redesign-w6l` | [`46317867374`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46317867374) | `select`, `quality`, `http-contract` (`131/131`), `integration-inband`, `e2e-smoke` PASS; `integration (1)` & `(3)` trùng khít nền; `integration (2)` +1 | Chỉ còn 1 ca mới (`access-request-timing-summary` Ca A → 409 `ALREADY_HOLDS_ACCESS`); đã sửa fixture (`cbf7fd4e`) chờ CI #2 |
| 2 | M-MSG + fix C-KPI2 | `feat/redesign-w6l` | [`46321838578`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46321838578) | `select`, `quality`, `integration-inband`, `e2e-smoke` PASS; `integration (2)` 0 đỏ mới (`access-request-timing-summary` XANH); `http-contract` +8 (3 file), `integration (1)` +1, `integration (3)` +1 | Đã sửa 4 chỗ (3 HTTP test + `REQUEST_PARTY.INELIGIBLE.en`); +1 ở `integration (3)` là `beneficiary-gone-cancellation:397` đảo thứ tự 2 UUID ngẫu nhiên (`ORDER BY recipient_employee_id`); chi tiết ở `FIX-TEST-w6l.md` |
| 3 | Xác nhận fix M-MSG | `feat/redesign-w6l` | [`46328871802`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46328871802) | `select`, `quality`, `integration-inband`, `e2e-smoke` PASS; `integration (1)` 257/257, `(2)` 180/180, `(3)` 201/201 (**0 đỏ mới trên toàn bộ 3 shard integration**); `http-contract` 2947/2948 (+1) | Còn đúng 1 assertion `# Chính sách cấp phát` ở `user-messages.http-spec.ts:221`; đã sửa thành `# POL-MF1 (v1) — Chính sách cấp phát` kèm 2 fix từ review (`audit-action-catalog.gate-spec.ts:464`, `request-timing.service.ts:105,123`), chờ CI #4 |
| 4 | Cuối nhánh + fix review | `feat/redesign-w6l` | [`46340005291`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46340005291) | `select` (`15s`), `http-contract` (**`132/132` `2948/2948`**), `integration-inband` (`8/8` `31/31` + `14/14` `100/100`), `e2e-smoke` (`10/10` `48/48`), `quality` (`957/957` `10704/10704` + `19/19` `364/364`) **ALL PASS**; `integration (1)` 257/257, `(2)` 180/180 trùng nền | `integration (3)` 201 trùng nền + 1 dao động UUID ngẫu nhiên cũ tại `beneficiary-gone-cancellation:397` (`ORDER BY created_at, code, recipient_employee_id`, đã xanh ở CI #1/#1b/#3); **0 hồi quy mới** |
| 5 | FIX-W6L-R1 #1 | `feat/redesign-w6l` | [`46352649513`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46352649513) | `select`, `quality`, `integration-inband`, `e2e-smoke` **PASS**; `http-contract` `131/132` (`2948/2949`); `integration (1/3)` trùng nền, `(2)` +1 | Còn 2 lỗi fixture test (`user-messages.http-spec.ts:234` CORS đặt sẵn `Vary: Origin`; `access-request-timing-summary.integration-spec.ts:322` gọi trùng `makeUnit()` + `h.roomFor()`), đã sửa ở `f2035b73f` |
| 6 | FIX-W6L-R1 #2 | `feat/redesign-w6l` | [`46356131725`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46356131725) | `select` (`16s`), `http-contract` (**`132/132` `2949/2949`**), `quality` (`957/957` `10709/10709` + `19/19` `368/368`), `integration-inband` (`8/8` + `14/14`), `e2e-smoke` (`10/10` `48/48`) **ALL PASS**; `integration (1)` 256, `(2)` 180, `(3)` 201 | **0 hồi quy mới (`EXTRA=0`, `MISSING=0` — `637/637` khớp tuyệt đối mốc nền `46116992628`)**; `access-request-timing-summary.integration-spec.ts` **PASS (`19.47s`)** |

## Review cuối & Bàn giao

- **Review toàn nhánh (`origin/dev..HEAD`):** Hai lượt `code-reviewer` (`3ed359dd` bản `pro` tới bước 271 & `3a60320e` bản `inherit` tới bước 197, dừng do quota 429) phát hiện 3 điểm thật và đã vá trọn qua TDD ĐỎ → XANH ở `cb7460c59`:
  1. `test/gates/audit-action-catalog.gate-spec.ts:464`: không bỏ qua kết quả `inspectActionExpr` khi biến payload truyền vào `AuditApi.record` chưa chú thích kiểu (thêm ca `K2` ĐỎ → XANH `13/13`).
  2. `src/modules/requests/timing/request-timing.service.ts:105,123`: thêm `if (page.rows.length === 0) break;` chặn lặp vô hạn và `Number.isNaN(stepCreatedAt.getTime())` bỏ qua `stepCreatedAt` hỏng (thêm ca unit `request-timing.service.spec.ts` ĐỎ → XANH).
  3. `test/http/platform/user-messages.http-spec.ts:221`: sửa chuỗi tiêu đề markdown `# POL-MF1 (v1) — Chính sách cấp phát` (CI #4 `http-contract` `132/132` PASS).
- **Quyết định tự chốt:** `D-1`, `D-2`, `D-3` ghi đủ tại `OVERNIGHT-DECISIONS-w6l.md` (không có `D-n` cho `OQ-W6-20`).
- **FIX-W6L-R1 (`41b96712d` + `f2035b73f`, review 30/11):** Hoàn tất 6 mục theo TDD ĐỎ → XANH (`KPI-2` gán chờ theo `step.id` + hợp khoảng `T-W6-34` + sửa comment `group-need-routing.policy.ts`; `KPI-2 K2` integration số tất định SQL `3600s` không `pause`, thêm ca `GROUP_GRANT` 2 `NEED`, loại `SERVICE_ACCOUNT`, biên VN `23:30+07:00`/`00:10+07:00`, bỏ fallback timezone ném lỗi; `C-AUD gate` kiểm kiểu `action` tại mọi `AuditApi.record`/`AuditRepo.insert`, hỗ trợ `{ action }`, siết Rule 2 `dynamicEnumValuesByPrefix`, 3 ca synthetic `N1–N3`, xóa `>= 0` ở `:640`, sort code point; `M-MSG I-1` chỉ dịch khi `controlled.message` trùng câu mặc định; `M-MSG I-2` dịch `PARAMETER.VALUE_INVALID` `problem` + nhãn tiếng Việt `ASSESSMENT.REFERENCE_NOT_FOUND` `field`, gate `vi !== en` & không chứa mã nội bộ/raw enum, sửa văn phong, thêm `Vary: Accept-Language` bảo toàn CORS `Origin`, thêm `Ca H` `VALIDATION_ERROR` câu riêng + `SPEND.NOT_IN_QUEUE` `{requestId}`; cập nhật `SPEC.md §7.2` `btrim` → `regexp_replace`, giữ nguyên tên migration `20261213000000_w6_parameter_change_reason`).
- **Trạng thái bàn giao:** Nhánh `feat/redesign-w6l` hoàn tất **482** operation (`k3In = 0`, `0` `@Optional()`, `0` mã nội bộ mới), chưa tự gộp vào `dev`/mở PR (điều phối xử lý sau review).
