# Báo cáo nguyên văn — subagent Opus (effort high), review đối kháng làn T Đợt 4 `feat/d4-chu` — 21/12/2026

> Lưu nguyên văn theo AGENTS.md §4. Điều phối kiểm lại từng điểm ở `REVIEW-D4-T-2026-12-21.md`.

# Review đối kháng làn T Đợt 4 (`feat/d4-chu`): mã cuối `664573c16`, đầu nhánh `48ffba4fd`, base `4fc6f0cdc`

**Tóm tắt:** Không thấy lỗi Critical. Có 1 phát hiện Required: VD-20 chưa phủ đủ, 6/12 đột biến chữ sống. Code sản phẩm R1–R5 khớp SPEC nguyên văn. Luật R5 đúng ở mọi biên tôi đã soi, kể cả năm nhuận. CI, nightly và MUT đúng SHA, chỉ đỏ 3 spec ngày tháng 12 đã biết. Tôi không kết luận "merge được".

**Skill đã đọc trước khi review:** `code-review-and-quality`, `doubt-driven-development`. Tôi là reviewer fresh-context nên không spawn agent khác.

**Đã đọc:** toàn bộ diff `4fc6f0cdc..664573c16` (38 tệp code/test/openapi), `PROGRESS-D4-T.md`. Hợp đồng: SPEC 1.4 §0–§3, §7, §9, §10, §20, §22.1, §22.9, §23.7–23.10, PLAN 1.4, `PROMPT-BAO.md`, `GIAO-LAN-T-2026-12-20.md` (trên nhánh `origin/docs/coordinator-2026-12-21`, không có trong nhánh coder), egm/25 #3 và egm/26 #11, #12.

**Lưu ý đề bài:** đề bài coder của làn T là `PROMPT-BAO.md`, không phải `PROMPT-NEON.md`. Tệp `GIAO-LAN-T` ghi rõ "dùng được cho coder khác Bảo".

## (a) Đối chiếu SPEC ⟹ tệp:dòng trên `664573c16`

| Mục SPEC                                      | Tệp:dòng                                                                                                                              | Kết quả                                                                                                                                                                                                                            |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §3.1 R1, 6 nhãn                               | `audit-action-catalog-licensing.types.ts:234`, `-personnel.types.ts:55,176`, `-devices.types.ts:119,137`, `-optimization.types.ts:77` | Đúng nguyên văn. `action` không đổi.                                                                                                                                                                                               |
| §3.2 R2 #10–#18 (audit)                       | `licensing:53,114`, `requests-steps:143`, `optimization:29,113,119`, `devices:77`, `requests:65`, `personnel:23`                      | Đúng. Thay đúng chuỗi con, phần đuôi câu giữ nguyên.                                                                                                                                                                               |
| §3.2 #19                                      | `src/app/messages/requests-spend.messages.ts:221`                                                                                     | Đúng.                                                                                                                                                                                                                              |
| §3.2 #1–#9 (thông báo)                        | `notification-texts-{subscription,mf1-it,licensing,org,mf1-sla,ops}.types.ts`                                                         | Đúng. Đếm #4 được 10 lần (mf1-it 4, licensing 1, subscription 5).                                                                                                                                                                  |
| §3.2 #20 (`chỗ`/`Ghế` ⟹ seat)                 | labels 4 dòng, licensing 17 dòng, subscription 8 dòng                                                                                 | Đúng 29 dòng. `git grep "chỗ\|ghế"` chỉ còn `notification-texts-mf1.types.ts:187,189`.                                                                                                                                             |
| egm/25 #3 (các nhãn phải giữ)                 | `SEAT_LEDGER.VENDOR_RECORDED`, `DEPARTMENT_SOFTWARE_*`                                                                                | Không bị đụng.                                                                                                                                                                                                                     |
| §3.3 + §22.1 R3 (27 khóa)                     | `parameter-definitions.policy.ts`, `parameter-definitions-budget.types.ts`                                                            | Đúng nguyên văn. Tôi so bằng script trên bảng SPEC, áp 3 mô tả thay của §22.1 và biến thể `ROLE_ENDED`: 27/27 khớp. 11 nhãn mới khớp; các khóa ghi "—" giữ nhãn cũ. 6 khóa AI không đổi. 33 khóa. Không nhãn nào còn chữ "ân hạn". |
| §3.4 R4                                       | `personnel-grounds.dto.ts:22-24`, `cycle.dto.ts:41-43,64-66,72-73`                                                                    | Đúng nguyên văn. `openapi.json` có đủ 11 operation `groundsNote` (tôi quét lại bằng script) và 5 operation `budgetCycle*`. Vẫn 511 operation, delta 0.                                                                             |
| §3.5 (1) `lastDayOfYearSpan` / `oneYearLater` | `usage-overview.policy.ts:16-27`                                                                                                      | Đúng. Riêng 29/02 thì lấy mốc 01/03 rồi trừ 1 ngày; dùng `addDays` của `core`.                                                                                                                                                     |
| §22.1 cận năm 9999                            | `usage-overview.policy.ts:24`                                                                                                         | Đúng: `from` năm 9999 ⟹ cận là `9999-12-31`.                                                                                                                                                                                       |
| §3.5 (2) `resolveRange`                       | `usage-overview.policy.ts:42`                                                                                                         | Đúng: `to > lastDayOfYearSpan(from)` ⟹ `RANGE_TOO_LONG`. Mã lỗi không đổi.                                                                                                                                                         |
| §3.5 (3) `MAX_RANGE_DAYS`                     | `usage-overview.types.ts:19`, `usage-employee.dto.ts:54,75`                                                                           | Đúng: đã bỏ khỏi phép kiểm, chỉ còn là trần số phần tử mảng. JSDoc `types.ts:18` cũ (xem Minor-4).                                                                                                                                 |
| §3.5 (4) mô tả from/to và 422                 | `usage-overview.dto.ts:7-12`, `usage-employee.dto.ts:14-20`, `usage-overview.controller.ts:57`, `usage-employee.controller.ts:44`     | Lệch có ghi GAP-2: câu R5 được ghép sau câu tiếng Anh gốc. Mô tả 422 đổi "366 days" ⟹ "exceeds one calendar year" và thêm câu R5 (xem Nit-2).                                                                                      |
| §3.5 (4) JSDoc `resolveRange`                 | `policy.ts:29-33`                                                                                                                     | Đúng.                                                                                                                                                                                                                              |
| §3.5 (5) openapi + registry                   | `openapi.json`; `test/support/api-collection-registry-{nested,events}-us1.ts`                                                         | Đúng.                                                                                                                                                                                                                              |
| Nối vào route thật                            | `usage-overview-query.service.ts:31`, `usage-employee-view.service.ts:152`                                                            | Đúng: cả 3 operation (overview, danh sách phần mềm, chi tiết) đều đi qua `resolveRange`.                                                                                                                                           |
| VD-18 (a)–(h)                                 | `usage-overview.policy.spec.ts:40-79`                                                                                                 | Đủ 8 ca, đúng kỳ vọng.                                                                                                                                                                                                             |
| VD-19                                         | `usage-overview.integration-spec.ts:296-301`                                                                                          | Đúng.                                                                                                                                                                                                                              |
| VD-20                                         | audit spec `:49-79`, `requests-spend.messages.spec.ts`, `clarity-ops.spec.ts:319-342`, params spec                                    | **Phủ thiếu** (Required-1).                                                                                                                                                                                                        |
| VD-21 (T)                                     | `test/http/platform/openapi-descriptions-d4.http-spec.ts`                                                                             | Đúng: theo operation → schema → property, gồm cả preview.                                                                                                                                                                          |
| §10 sửa 2 kỳ vọng `2025-11-15 → 2026-11-15`   | unit `:32-38`, integration `:293`                                                                                                     | Đúng theo egm/26 #11 (đổi sang `→2026-11-14`). Commit `c37ecce26` có body `SPEC §3.5`.                                                                                                                                             |
| Allowlist từng commit                         | `git show --stat` từng commit                                                                                                         | Mọi tệp nằm trong PLAN "Làn T" + "Sửa 1.3/1.4". Không đụng `src/modules/licensing/`, không migration.                                                                                                                              |
| Điều kiện bắt đầu                             | —                                                                                                                                     | 4 SHA của 3b là tổ tiên của `4fc6f0cdc`. `4fc6f0cdc` là tổ tiên của `origin/dev`. Từ `<SHA_T>` tới nay `dev` chỉ thêm #278, không đụng tệp nào của làn T.                                                                          |

## (b) Phát hiện

### Required-1 — VD-20 chưa phủ đủ "đúng chuỗi mới §3.1–§3.3" và "các khóa còn lại giữ nguyên"

Tôi chạy đột biến unit; các ca sau **SỐNG**, không test nào đỏ:

- **R2 #20:**
  - `notification-labels.types.ts` `REDUCE: 'giảm số seat'` ⟹ `'giảm số chỗ'` (M8).
  - `notification-labels.types.ts` `GHOST_SEAT: 'seat ít được sử dụng'` ⟹ `'chỗ …'` (M12).
  - `notification-texts-subscription.types.ts` tiêu đề `'Thuê bao được mua thêm seat'` ⟹ `'… chỗ'` (M9).
- **R2 #6:** nhánh `otherwise` của `notification-texts-org.types.ts` về lại `bị từ chối truy cập từ` (M11).
- **R3, khóa AI:**
  - đổi mô tả `AI_ENABLED` (`parameter-definitions.policy.ts:355`) (M10b);
  - đổi mô tả `AI_INVOICE_READING_ENABLED` (`parameter-ai-switches.policy.ts:21`) (M10).

  Test VD-20 tên "keeps 6 AI keys unchanged" (`parameter-definitions.policy.spec.ts`, khoảng `:324-391`) chỉ ghim `CEILING_AI_TRUSTED`. `AI_PROVIDER_MODE` chỉ được `toContain` một phần.

Đây là vùng chữ, rủi ro thấp, điều phối có thể hạ xuống Minor. Nhưng SPEC §20.1/§22.1 ghi rõ VD-20 phải kiểm "các khóa còn lại giữ nguyên".

**Đề xuất (trong allowlist T2/T3):**

- Thêm một test U quét mọi chuỗi `vi` của catalog `notification-text/*.types.ts`: không còn `/chỗ|ghế/i` (trừ 2 câu ngân sách) và không còn các chuỗi con cũ ở cột "Cũ" của §3.2.
- Ghim nguyên văn `label` + `description` của 6 khóa AI.

### Minor-1 — Mô tả R5 trong OpenAPI không có test ghim

Đột biến M14 (bỏ `.meta({description})` của `from` trong `usage-overview.dto.ts:11`) SỐNG qua `openapi-descriptions-d4` + `openapi-request-rules`. CI chỉ bắt được khi `openapi.json` chưa sinh lại. Ngoài bảng VD nên không bắt buộc. Đề xuất thêm 3 operation usage vào `openapi-descriptions-d4.http-spec.ts`.

### Minor-2 — Cùng một câu bị chép 4 bản

- `RANGE_BOUND_DESCRIPTION` chép y hệt ở `usage-overview.dto.ts:7-8` và `usage-employee.dto.ts:14-15`.
- Câu R5 lặp ở 2 controller.
- Phần đầu chép tay `BUSINESS_DATE_DESCRIPTION` của `business-date.dto.ts:14` (hằng này không export).

Rủi ro: sửa một chỗ thì các chỗ kia lệch. SPEC nói "mô tả dùng chung". Đề xuất một hằng chung, ví dụ trong `usage-overview.types.ts`, hoặc dùng `businessDateSchema(BUSINESS_DATE_MESSAGE, <desc>)`. Cả hai cách đều cần nới allowlist.

### Minor-3 — GAP-3: assertion không yếu đi, nhưng tệp đứng sát trần

Mảng dựng bằng `.split(' ')` vẫn so `toEqual` cả mảng: thiếu dấu cách hay thừa dấu cách đều làm test đỏ, không làm test xanh giả. Thứ tự 33 khóa khớp bản cũ. Nhưng tệp đang 399/400 dòng nên lần thêm kế tiếp sẽ vỡ gate, và khó đọc hơn. Đề xuất tách VD-20 sang một spec riêng (cần điều phối cho phép).

### Minor-4 — JSDoc của `MAX_RANGE_DAYS` đã cũ

`usage-overview.types.ts:18` vẫn ghi "The longest range a series is asked for", trái §3.5 (3). Tệp nằm ngoài allowlist T5 nên đây là lỗ của SPEC/PLAN, không phải lỗi coder. Coder có thể ghi GAP (d).

### Nit

1. **Tên test sai biên.** `usage-overview.policy.spec.ts:32` tên "refuses one day past it", nhưng ca `2025-11-14 → 2026-11-15` là quá 2 ngày (ngày cuối hợp lệ là `2026-11-13`).
2. **Mô tả 422 là lựa chọn chưa ghi GAP.** Đổi câu tiếng Anh thành "exceeds one calendar year" và ghép câu R5 là lựa chọn (vùng thường), cùng loại với GAP-2. Đề xuất điều phối duyệt chung với GAP-2.
3. **Guard regex thành vô tác dụng.** `parameter-definitions.policy.spec.ts:311-315` có regex tiếng Anh (`/IT Admin has to verify|…/`), nay không bắt được gì vì mô tả đã sang tiếng Việt. Hệ quả của SPEC, không phải lỗi coder.
4. **Body commit.**
   - `fb3ccfe99` (T3) không liệt kê từng kỳ vọng `<cũ> ⟹ <mới>` như §10 / luật cứng 3 yêu cầu: 12 nhãn trong bảng, mô tả `PERSONNEL_NOTICE`, test `DOCUMENT_MAX_SIZE_MB` đổi ý nghĩa, 2 nhãn integration.
   - `664573c16` không có body nhắc GAP-2.
5. **Quan sát SPEC — mô tả `openedAt` mất ý "null khi kỳ nháp".** Mô tả mới chép nguyên văn SPEC nên mất ý "null while it is a draft" (`nullable: true` vẫn còn). Nên ghi vào tài liệu API cho FE (§11).
6. **Cận 9998 không có test.** Đột biến M6 (đổi cận thành `>= 9998`) SỐNG. Ngoài VD, thực tế không xảy ra.

### Đánh giá GAP của coder

- **GAP-1:** xác nhận. Đúng 3 spec ngoài làn đỏ: `budget-table` và `spend-budget-check-years` lỗi 409 `EMPLOYEE.NOT_STARTED`; `budget-harness-december` lỗi `BudgetNotYourCostCenterError`. Không có test đỏ nào khác.
- **GAP-2:** hợp lệ. Gate `openapi-request-rules.http-spec.ts:77-80` bắt buộc `/must exist/`. Chuỗi coder ghép = câu gốc nguyên văn + câu SPEC nguyên văn. Thuộc vùng thường, đã ghi GAP đúng luật. Đề xuất chấp nhận, kèm Nit-2.
- **GAP-3:** xem Minor-3. Không làm yếu assertion.

### Logic R5 — kiểm biên (đọc code + đột biến)

| Ca                                 | Kết quả                                                |
| ---------------------------------- | ------------------------------------------------------ |
| `from = to`                        | Hợp lệ                                                 |
| `from > to`                        | `RANGE_INVERTED` (kiểm trước)                          |
| Đúng 1 năm (`01-01 → 12-31`)       | Hợp lệ                                                 |
| 1 năm + 1 ngày                     | `RANGE_TOO_LONG`                                       |
| 29/02 → 28/02 năm sau              | Hợp lệ                                                 |
| 29/02 → 01/03 năm sau              | `RANGE_TOO_LONG`                                       |
| 01/03 → 29/02 (366 ngày)           | Hợp lệ                                                 |
| 28/02 năm thường → 28/02 năm nhuận | `RANGE_TOO_LONG` — đúng luật "cùng ngày năm sau trừ 1" |
| Năm 9999                           | Cận `9999-12-31`, không ném lỗi                        |
| Năm `0000`                         | `padStart(4)` ổn                                       |

- **Múi giờ:** hàm so chuỗi ISO thuần; `today` do service tính theo múi giờ tổ chức (không đổi).
- **Mã lỗi:** 422 `USAGE_OVERVIEW.RANGE_INVALID` + `details.reason = RANGE_TOO_LONG` có trong `openapi.json` (ví dụ `usage-overview.http-errors.ts:32`), không đổi.
- **Trần mảng:** một năm lịch dài tối đa 366 ngày, vẫn khớp `maxItems` 366.

## (c) Đột biến đã chạy

Chạy trên worktree tạm `--detach 664573c16`, node_modules qua junction, `npx prisma generate`. Hoàn tác bằng `git checkout -- .` sau mỗi ca; worktree đã sạch và đã xóa.

| #            | Đột biến                                     | Lệnh                                                              | Kết quả thật                                |
| ------------ | -------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------- |
| M1 (=MUT-11) | 29/02 ⟹ mốc `02-28`                          | `npx jest usage-overview.policy.spec.ts`                          | Đỏ 1: VD-18(d)                              |
| M2           | `>` ⟹ `>=`                                   | như trên                                                          | Đỏ 5: VD-18(a)(c)(d)(f) + "allows a range…" |
| M3           | Bỏ bước trừ 1 ngày                           | như trên                                                          | Đỏ 3: VD-18(b)(e)(g)                        |
| M4           | Bỏ cận 9999                                  | như trên                                                          | Đỏ 1: VD-18(h)                              |
| M5 (=MUT-10) | Quay về `daysBetween+1 > 366`                | như trên                                                          | Đỏ 2: VD-18(b)(g)                           |
| M6           | Cận `>= 9999` ⟹ `>= 9998`                    | jest notifications/audit/messages/operating-parameters/usage      | **SỐNG** (1464 pass)                        |
| M7           | Nhãn R1 `DEVICE_RETURN_TASK.OPENED` về "Mở…" | như trên                                                          | Đỏ: VD-20 R1                                |
| M8           | labels `giảm số seat` ⟹ `chỗ`                | như trên                                                          | **SỐNG**                                    |
| M9           | subscription tiêu đề "mua thêm seat" ⟹ "chỗ" | như trên                                                          | **SỐNG**                                    |
| M10          | Mô tả `AI_INVOICE_READING_ENABLED` đổi       | `npx jest src/modules/operating-parameters`                       | **SỐNG** (55 pass)                          |
| M10b         | Mô tả `AI_ENABLED` thêm "XX"                 | như trên                                                          | **SỐNG**                                    |
| M11          | org `otherwise` về "bị từ chối truy cập"     | jest notifications…/operating-parameters                          | **SỐNG** (1176 pass)                        |
| M12          | labels `GHOST_SEAT` về "chỗ"                 | như trên                                                          | **SỐNG**                                    |
| M13          | Cắt bớt mô tả `available`                    | `jest --config test/config/jest.http.cjs openapi-descriptions-d4` | Đỏ 5: VD-21 budgetCycle*                    |
| M14          | Bỏ mô tả `from` của overview                 | http: d4 + request-rules                                          | **SỐNG** (27 pass)                          |

Trước khi đột biến, baseline 19 suite / 912 test xanh; http d4 16/16 xanh.

## (d) CI / nightly / MUT

- **CI `50663691486`** (`headSha` = `664573c16…`, `workflow_dispatch`):
  - select, quality, http-contract, e2e-smoke, integration (3), integration-inband: xanh.
  - Trong `quality`: unit 1229/1229 suite, 12870 test; gates 19/19 có `module-layout`; `pnpm openapi:export` + `git diff --exit-code -- openapi.json` xanh.
  - http-contract: 147/147 suite, 3002 test, gồm `openapi-descriptions-d4` và `openapi-request-rules`.
  - integration (1): đỏ đúng 2 suite `budget-harness-december`, `spend-budget-check-years`.
  - integration (2): đỏ đúng 1 suite `budget-table`.
- **Nightly `50667743356`** (cùng SHA): flows, mutation, integration-inband, integration (3) xanh. integration (1)/(2) đỏ đúng 3 spec như CI. Không có test đỏ nào khác.
- **MUT-10 `50671051896`:**
  - Commit `75edda23e`, cha `664573c16`, chỉ sửa dòng `:42` thành luật 366 ngày (tôi kiểm qua GitHub API).
  - Job `quality` `156355067574` đỏ đúng VD-18(b) và (g) (1 suite / 2 test). Các job integration bị hủy sau đó.
- **MUT-11 `50672750212`:**
  - Commit `2a65e1260`, cha `664573c16`, chỉ đổi `03-01` ⟹ `02-28`.
  - Job `quality` `156360462717` đỏ đúng VD-18(d). Integration bị hủy.
  - Cả hai MUT đạt yêu cầu "đỏ đúng assertion đích".

## (e) Phần chưa kiểm

- Không chạy integration trên máy (VD-19, `operating-parameters-http`); chỉ dựa vào CI: shard (3) và inband xanh, các shard đỏ không có suite usage hay parameter.
- Không chạy `pnpm check`, lint toàn repo, `openapi:export` trên máy; dựa vào job `quality`.
- Không kiểm lại các lệnh coder ghi trong PROGRESS đã chạy trên máy coder.
- Không kiểm commit `48ffba4fd` (chỉ thêm tài liệu PROGRESS) và không chạy CI cho nó.
- Không kiểm tài liệu API cho FE / Docs (việc của điều phối sau merge, §11).
- Không đọc `ARCHITECTURE.md` / `docs/rules/*` nguyên văn. Tôi chỉ dựa vào các gate (`module-layout` 400 dòng, `arch`) đã xanh trên CI.
