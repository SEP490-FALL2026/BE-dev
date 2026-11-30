# PLAN — Đợt 8: sửa test theo nguyên nhân chung, AI backend, seed demo gọn, tài liệu chạy local (01/12/2026, bản 1.0 — nhiều làn song song)

> **Cho agent code:** REQUIRED SUB-SKILL — `superpowers:executing-plans` (hoặc `superpowers:subagent-driven-development` nếu Owner cho), `superpowers:test-driven-development`, `agent-skills:incremental-implementation`,
> repo skill `.claude/skills/be-quick-check/SKILL.md` (chạy bộ kiểm nhanh, **không** `pnpm check`); gói sửa test đỏ thêm `superpowers:systematic-debugging`; gói migration (nếu có) `.claude/skills/create-migration/SKILL.md`;
> mọi người `superpowers:verification-before-completion` trước mọi `xong`/commit/báo cáo. Theo dõi ở `PROGRESS-w8.md`, `pkg/<gói>.md`, `FIX-TEST-w8.md`. **Rule Skill-first (CLAUDE.md workspace):** mỗi lượt bắt đầu bằng Skill Preflight; đầu báo cáo liệt kê skill đã đọc.

- **Goal:** CI integration về 0 đỏ (hoặc đỏ có lý do), sửa lỗi AI backend theo nghiệm thu E2E và quyết định Owner, seed demo gọn chạy hai lượt trên DB mới, tài liệu chạy local đúng — không route mới, không đổi luật tiền/quyền ngoài SPEC.
- **Architecture:** bốn nhóm việc, **sáu làn** sở hữu file rời nhau (SPEC §7): `TA`, `TB` (test), `AA`, `AB` (AI), `SEED`, `DOC`; gói trong **một làn chạy tuần tự**, các làn chạy song song; mỗi làn một nhánh vào `int/redesign-w8`.
- **Tech Stack:** NestJS 11, Prisma 7, PostgreSQL 17, Zod 4 strict → OpenAPI 3.0, Jest (unit cạnh file; http/integration trên CI GitHub), pnpm, Node CLI wrapper cho seed.
- **Spec:** [SPEC.md](SPEC.md) bản 1.0 + [QUESTIONS.md](QUESTIONS.md) + [SEED-TABLE.md](SEED-TABLE.md). Mỗi gói đọc mục SPEC của gói + §7 chi tiết gói + §8 LUẬT CỨNG.

## Global Constraints (mọi gói ngầm gồm mục này — chép từ SPEC 1.0)

- Số operation `openapi.json`: **486**, không đổi (`test/http/platform/openapi-presentation.http-spec.ts:298`). Không route mới, không bỏ route, không `deprecated`, không đổi `operationId`/path.
- Mã lỗi mới: **không có** (thêm header `Retry-After`, `Content-Disposition` trong CORS). `code` lỗi hiện có không đổi; `Accept-Language` thiếu/lạ ⟹ `vi`.
- Migration: **không** (ngoại lệ duy nhất có thể: W8-XCK-04, chỉ sau khi Owner trả lời W8-Q-X3); dải số sau `20261215…`.
- Sửa test: **không** nới matcher/gate, không `.skip`, không đổi `toEqual`→`toMatchObject`, không thêm mục miễn; đổi fixture/helper; đổi kỳ vọng chỉ khi luật đổi có nguồn và có dòng `FIX-TEST-w8.md`.
- Vòng việc AI: bật mặc định; `AI_ANALYSIS_LOOP_ENABLED=0` chỉ ở cấu hình test (`test/config/**`, làn AA); timeout `AI_SERVICE_TIMEOUT_MS` mặc định **120000** (tối đa 120000); ngưỡng ngắt mạch **5 lỗi / 10 phút, nghỉ 5 phút**; hằng thời gian hàng đợi một chỗ: retry 30 s, kẹt 150 s, hết hạn chờ 15 phút; hạn mức đọc hóa đơn **20 lần/giờ/IT Admin**.
- Seed: chỉ API công khai / repo sở hữu (ngoại lệ `seat_month_runs` có sẵn); ngày tương đối theo múi giờ tổ chức; không gì hết hạn trước `max(30/12/2026, D0 + 45)` (trừ ⚠ Owner duyệt); `pnpm seed:reset` giữ mọi chốt của `operational-commands.md`.
- Trần: 500 dòng code/file, 800 dòng test/file (gate `test-size`), 25 file/thư mục, 2 cấp thư mục dưới module; `complexity` 12, hàm 60 dòng, 8 tham số; không `eslint-suppressions.json` mới; không `@Optional()`/fallback im lặng; không dependency npm mới; không cạnh module mới.
- OpenAPI không chứa mã nội bộ (`QĐ-`, `FR-`, `US-`, `W[1-8]-`, `D-`, `OQ-`, `MF-`, `SBF-`); comment `src` nói lý do, không mã `W8-xx`.
- Commit bằng identity người làm, **không** co-author/attribution AI; chỉ push nhánh của mình; không `git stash`; không merge `dev`/`main`/`int/*` (Owner).

## Review Focus (đầu vào SPEC ngụ ý mà bảng ca chưa phủ — mỗi dòng có test ở gói sở hữu)

1. **Đặt `it1` phụ trách phòng seed làm test "từ chối" mất ý nghĩa**: test cần `NOT_IN_CHARGE` phải dùng IT khác/phòng khác, vẫn 403 (T0: ca `anotherItAdmin` vẫn `PROVISIONING.NOT_IN_CHARGE`).
2. **Dòng việc quay lại `PENDING` liên tục** khi dịch vụ AI sai cấu hình: sau 100 lần lỗi giả lập chỉ ≤ 5 lần gọi trong 10 phút, dòng hết hạn sau 15 phút `AI.QUEUE_EXPIRED`, không vòng vô hạn (A2).
3. **Hạn mức đã trừ nhưng dòng không chèn được** (đua hai yêu cầu cùng tài liệu): chỉ một dòng, hạn mức trừ ≤ 2, không 500 (A3).
4. **Số tiền/ngày/tên tháng mơ hồ không được thành `VERIFIED` sai**: `508.00`, `5.08`, `03/04/2018` (mơ hồ ngày-tháng), `Mar` không kèm năm ⟹ `NEEDS_CHECK`; E2E đo `VERIFIED` sai = 0 (A4).
5. **`TERM`**: lý do nêu nhiều thời lượng ("2 tháng thử, sau đó dài hạn") ⟹ `SILENT`, không `CONTRADICTS` oan; xin không thời hạn mà lý do nêu "một tuần" ⟹ `CONTRADICTS`; quote luôn là chuỗi con của lý do (A5).
6. **Xác nhận ngay lần đầu** không mở đường duyệt không xác nhận: xác nhận thiếu/thừa/sai người ⟹ vẫn 422 `POLICY.CROSS_CHECK_UNCONFIRMED`; `REJECT`/`RETURN` không cần xác nhận (A6).
7. **Seed hai lượt**: lượt 2 không ghi gì (exit 2) kể cả khi `D0` qua nửa đêm giữa hai lượt (múi giờ tổ chức); ngày kết thúc không lệch UTC (S5).

---

## 1. Nhánh, làn, worktree

`<R>` = `D:/FPT/FALL2026/Code/BE-dev-software-license-management`; worktree `<R>/../w8-<làn>`. Mọi lệnh `git` dùng `--no-pager`; jest dùng `CI=true`. Worktree mới: `pnpm install --frozen-lockfile --prefer-offline`, `pnpm prisma:generate`.

| Làn | Nhánh (từ `dev` mới nhất) | Gói (tuần tự) | Giờ | Ai (Owner chọn — QUESTIONS W8-Q-L1) |
|---|---|---|---|---|
| TA | `fix/w8-tests-a` | T0 → T3 → T4 | 4,0 | kỹ thuật (Bảo/Codex) |
| TB | `fix/w8-tests-b` | T1 → T2 → T5 → T6 → T7 | 5,5 | kỹ thuật (Sonnet) |
| AA | `feat/w8-ai-a` | A0 → A1 → A2 → A3 → (A3S) | 6,0 (+0,5) | nghiệp vụ (Owner/Sonnet, review Opus) |
| AB | `feat/w8-ai-b` | A4 → A5 → A6 → A7 | 7,0 | nghiệp vụ |
| SEED | `feat/w8-seed` | S0 → S1 → S2 → S3 → S4 → S5 → S6 | 11,0 | kỹ thuật (Bảo) |
| DOC | `docs/w8-run-guide` | D1 | 1,5 | ai xong trước |
| Điều phối | `int/redesign-w8` (Owner tạo từ `dev`) | Cổng 0, cổng giữa, cổng cuối | 1,0 | Owner |

Tổng ≈ **36 giờ code** trên 6 làn; **đường găng** = làn SEED (11 giờ) hoặc, nếu một người làm tuần tự cả hai làn AI (13 giờ). Phần **sửa test ≈ 9,5 giờ** (đúng ước lượng Owner "khoảng 10 giờ") chia hai làn song song ⟹ thời gian thực ≈ 5–6 giờ + chờ CI.
Gợi ý chạy đồng thời **4 làn** (TA, TB, một làn AI gộp AA→AB nếu ít người, SEED) và DOC chen vào khe chờ CI. Nếu muốn rút đường găng: tách SEED thành hai làn sau S1 (S2 ‖ S3, khác file fixture; xung đột chủ ý §3.3).

**Cổng 0 (trước mọi gói):** SPEC 1.0 và QUESTIONS đã được Owner trả lời hoặc chấp nhận khuyến nghị **cho các câu chặn** (W8-Q-T1, W8-Q-S1, W8-Q-S5, W8-Q-X3 — những gói bị chặn ghi rõ ở §7); `int/redesign-w8` tạo từ `origin/dev`; chạy **một** CI tay trên `int/redesign-w8` và so với nền `46116992628` (cách §6) — `comm -13` phải rỗng, ghi run id vào `PROGRESS-w8.md` mục *CI nền mới*. Lấy SPEC vào nhánh làn bằng `git merge --no-ff origin/docs/redesign-w8-spec` (nhánh tài liệu).

## 2. Đồ thị phụ thuộc và thứ tự

```text
Cổng 0 ─┬─► TA: T0 ──► (merge int) ─► T3 ─► T4 ─────────────────────────────────┐
        ├─► TB: T1* ─► T2 ─► T5 ─► T6 ─► T7 (xóa test, chờ Owner W8-Q-T1) ───────┤  *T1 bắt đầu sau khi T0 đã vào int (cần H1)
        ├─► AA: A0 ─► A1 ─► A2 ─► A3 ─► (A3S nếu W8-Q-S5=A) ─────────────────────┤
        ├─► AB: A4 ─► A5 ─► A6 ─► A7 ─────────────────────────────────────────────┼─► Cổng giữa (CI int) ─► S4/S5 ─► Cổng cuối ─► review ─► PR
        ├─► SEED: S0 ─► S1 ─► S2 ─► S3 ─► S4** ─► S5 ─► S6 ────────────────────────┤  **S4 chờ A6 (và A3S) vào int
        └─► DOC: D1 ──────────────────────────────────────────────────────────────┘
```

- **T0 đứng đầu làn test** vì mọi gói sau đọc bảng "còn lại theo file" của T0. Trong lúc chờ CI của T0, TB làm việc không phụ thuộc (soạn danh sách ứng viên xóa W8-Q-T1; dựng helper `seat-fixture` ở nhánh nhưng chưa chạy).
- AA/AB độc lập với test; **A0 phải vào `int` trước khi các spec AI của AB chạy trên CI** (để `AI_ANALYSIS_LOOP_ENABLED=0` có hiệu lực ở môi trường test); AB không phụ thuộc nhưng nếu CI AB đỏ vì vòng việc, rebase A0.
- **A5 chờ A2 vào `int`** (hai file chung `analysis-context.policy.ts`, `analysis-sentences.policy.ts`, §3.3); A4 chờ A3 chỉ nếu cùng sửa `invoice-reading-run.service.ts`.
- S4 (dữ liệu AI) dùng hành vi A5/A6 và mô phỏng A3S; S0–S3 không phụ thuộc.
- **Cổng giữa** (sau khi T0–T2, A0–A4, S0–S2 vào `int`): CI tay, cập nhật bảng "còn lại". **Cổng cuối**: mọi gói vào, CI tay lần 2, `FIX-TEST-w8.md`, review Opus.

## 3. Sở hữu file

### 3.1. Theo làn

Chi tiết ở SPEC §7 (Sở hữu file). Điều chỉnh của PLAN (thắng SPEC §7 nếu lệch):

| Làn | Được sửa (bổ sung/chốt) |
|---|---|
| TA | `test/support/{seat-baseline,provisioning,devices}-harness.ts`, `request-harness.ts` (chỉ `setItAdminInCharge` nếu cần); `test/integration/{licensing,personnel,devices}/**`; spec tự kiểm helper đặt ở `test/integration/licensing/harness-*.integration-spec.ts` |
| TB | `test/support/{revocation,seat-revocation,return,dashboard,subscription-http}-harness.ts`, `ghost-seat-world.ts`, `builders/**`, `legacy-*.ts`, `seat-fixture.ts` (mới), `disposable-database.ts`; `test/integration/{requests,budgets,catalog,optimization,usage,organization,dashboards}/**`; spec tự kiểm helper ở `test/integration/platform/harness-*.integration-spec.ts` |
| AA | `src/modules/ai-assist/{invocation,ai-service}/**`, `invoice-reading/{invoice-reading-run,invoice-reading,invoice-reading-invocation}.service.ts`, `invoice-reading.{types,dto,errors,http-errors}.ts`, `decision-analysis-model/{analysis-run,analysis-work,analysis-invocation}*` (đổi tên `analysis-run.job.ts`), `src/infrastructure/config/env-schema.ts`, `.env.example`, `test/config/**`, `docs/guides/runtime-details.md`, `src/modules/ai-assist/README.md` |
| AB | `invoice-reading/invoice-span.policy*` + file mới `invoice-month-names.policy*`, `decision-analysis/**`, `decision-analysis-model/analysis-{postcheck,context,readings,model-view}*`, `invoice-reconciliation/**`, `src/modules/requests/{policy-cross-check,access-request,renewal-request,renewal-apply,purchase-invoice,spend}/**` (chỉ phần SPEC nêu), `src/app/messages/**`, `src/app/configure-application.ts` |
| SEED | `src/cli/seed/**`, `scripts/dev/seed-local.mjs`, `scripts/ops/seed.sh`, `package.json` (một script), `docs/guides/seed.md`, `docs/rules/operational-commands.md` (mục seed), `test/integration/installation/seed*`, `test/flows/**`, `test/support/flows/**`, `test/support/seed-demo-v4-states.ts` |
| DOC | `docs/guides/chay-local.md` (mới), `HUONG-DAN-CHAY-LOCAL-BE-WDP.md` (xóa), `scripts/dev/create-local-bucket.mjs` (mới), `scripts/README.md`, `README.md` (một dòng) |

### 3.2. Chỉ đọc

Mỗi làn đọc `src/**`/`test/**` còn lại; **làn test cấm sửa `src/**`** (phát hiện lỗi thật ⟹ dừng, ghi `pkg/<gói>.md`, báo điều phối).

### 3.3. Xung đột chủ ý (điều phối xử lý khi gộp, "chỉ thêm dòng, bên vào sau xử lý")

`openapi.json`, `docs/generated/*` (sinh lại, không gộp tay: `pnpm openapi:export`, `arch:graph`, `arch:routes`) · `test/support/api-coverage-manifest*.ts` · `package.json` (SEED một script) · `PROGRESS-w8.md`, `FIX-TEST-w8.md` (mỗi làn một mục) · `test/support/seed-demo-v4-states.ts` (chỉ SEED).
`analysis-context.policy.ts`, `analysis-sentences.policy.ts` (A2 của AA sửa trước, A5/A4 của AB rebase) · `invoice-reading-run.service.ts` (AA sở hữu; A4 chỉ `invoiceLocale`).
Nếu tách SEED hai làn: `src/cli/seed/seed-steps.ts` (đăng ký bước) và `fixture/shared-demo-v5/index.ts` (chỉ thêm dòng).

## 4. Bộ kiểm nhanh (mỗi gói, mỗi commit) — `.claude/skills/be-quick-check`

Gốc BE, theo thứ tự; đỏ bước nào sửa rồi chạy lại **đúng bước đó**:

1. `pnpm typecheck`
2. `pnpm lint` (hoặc `pnpm exec eslint <file…>` khi chậm)
3. `pnpm arch:check`
4. `pnpm rules:check` (gate tài liệu: link tương đối phải tồn tại; bắt buộc khi gói đụng `docs/**`, `README`)
5. `pnpm test:gates`
6. `pnpm openapi:export` rồi `git diff --stat openapi.json` (không drift ngoài ý muốn; API đổi có chủ đích ⟹ commit cùng gói)
7. Unit test **theo file đã sửa**: `pnpm jest <path>`

**Không** chạy trên máy: `pnpm check`, `pnpm test:http`, `pnpm test:integration`, e2e, Docker, `pnpm seed:reset` (Owner/Bảo chạy ở AC-7). Báo cáo ghi câu *"Full test chỉ chạy trên CI GitHub"*; không tuyên bố xanh khi chưa có run CI sau commit cuối.

## 5. Khuôn bước một gói

1. Đọc mục SPEC của gói + §7 gói; mở **từng file** sẽ sửa (không dựa vào số dòng trong tài liệu).
2. Viết test **đỏ** trước (unit cạnh file; test lỗi khẳng định `error.code`); chạy đúng spec đó, thấy đỏ đúng lý do.
3. Code tối thiểu cho xanh; refactor giữ mọi kiểm tra cũ.
4. Tự đọc lại `git diff` theo SPEC (có đổi hành vi nào ngoài SPEC không?).
5. Bộ kiểm nhanh §4.
6. Commit (identity người làm, message `fix(<module>): …`/`feat(<module>): …`/`test(<phạm vi>): …`), ghi một dòng `PROGRESS-w8.md` (gói, commit, lệnh đã chạy, nợ test) và `pkg/<gói>.md` nếu có phát hiện.
7. Gói **thất bại / dừng**: `git diff > pkg/<gói>.patch` (ngoài cây theo dõi hoặc commit riêng "WIP-patch" ở nhánh làn), ghi lý do vào `pkg/<gói>.md`, **dừng làn**, báo điều phối; không tự "cố cho xanh" bằng nới test.

## 6. Cổng CI

| Cổng | Khi | Điều kiện qua |
|---|---|---|
| Cổng 0 | trước gói đầu | §1 |
| CI làn | hết gói cuối của làn, và sau T0/A0 | `gh workflow run ci.yml --ref <nhánh làn>`; `quality`, `http-contract`, `integration-inband`, `e2e-smoke` xanh; đỏ integration: **không đỏ mới** so nền (`comm -13` rỗng) và so thông điệp 4 dòng (script Python như handoff 29/11 §5); ghi run id + `comm -23` (số test đã xanh) vào `PROGRESS-w8.md` |
| Cổng giữa | sau T0–T2, A0–A4, S0–S2 | CI tay trên `int/redesign-w8`; bảng "còn lại theo file" cập nhật; số operation 486 |
| Cổng cuối | mọi gói vào | CI tay lần 2 (sau commit cuối); AC-1…AC-10 SPEC §6; `FIX-TEST-w8.md` liệt kê từng test còn đỏ + lý do + chữ ký Owner |
| Review | sau cổng cuối | Opus ngữ cảnh mới đọc `dev...int/redesign-w8` theo SPEC, **tự đọc phần rủi ro** (hậu kiểm, hạn mức, ngắt mạch, migration nếu có, mọi test/gate đã sửa); finding vào `REVIEW.md` gắn làn; vòng 2 bắt buộc sau sửa |

CI tay đầy đủ mất ~35–45 phút; mỗi làn dự trù **≤ 3 vòng** (T0, giữa, cuối).

## 7. Chi tiết gói

Ký hiệu: **Cỡ** theo `docs/rules/work-item-sizing.md` (S ≈ 1 h, M ≈ 1,5–2 h). Gói sửa test được phép chạm nhiều file test (ngoại lệ "≤ 5 file"); gói còn lại ≤ 5 file code + spec.

### T0 — H1 IT phụ trách phòng seed, đo lần đầu (TA, M 1,5 h)

- **Files:** `test/support/seat-baseline-harness.ts` (`start`), `test/support/provisioning-harness.ts` (`department`), (nếu cần) `test/support/request-harness.ts:299`; mới `test/integration/licensing/harness-it-in-charge.integration-spec.ts`; `pkg/t0.md`.
- **Test trước:** (1) đỏ: `h.it1` `claim` tác vụ của người ở phòng seed ⟹ nay 403/`PROVISIONING.NOT_IN_CHARGE`; (2) giữ: tài khoản IT **khác** (`h.account(...,'IT_ADMIN')`) không phụ trách ⟹ vẫn `PROVISIONING.NOT_IN_CHARGE` (Review Focus 1); (3) `department(code)` không truyền IT ⟹ `it_admin_employee_id = it1`; truyền `null`/tham số tắt ⟹ không có IT (ca `awaitingItAdmin`).
- **Bước:** `SeatHarness.start` đặt `departments.it_admin_employee_id` của phòng seed = `it1.employeeId` bằng đường dịch vụ/builder sẵn có (không HTTP; xem `organization.builder.ts:59`); `ProvisioningHarness.department(code, itAdminEmployeeId?)` mặc định `it1`, thêm hình thức tường minh để tắt; **không** đổi `ghost-seat-world.ts` (TB).
- **Xác minh:** bộ kiểm nhanh + `pnpm jest` không có (integration chỉ CI) ⟹ **CI tay**; đọc log theo nhóm thông điệp; `pkg/t0.md`: (a) số test nền đã xanh / còn đỏ **theo file**, (b) test **xanh→đỏ** (phải rỗng), (c) bảng "còn lại" gom theo thông điệp, (d) cập nhật bảng SPEC §5.1.2.
- **Dừng khi:** có test đang xanh chuyển đỏ vì `it1` nay phụ trách (sửa test đó dùng IT khác, ghi `pkg/t0.md`; > 10 test ⟹ dừng hỏi điều phối).

### T1 — H2 ghế dựng bằng đường cấp thật (TB, M 1,5 h; sau T0 vào `int`)

- **Files:** `test/support/{revocation,seat-revocation,return,dashboard}-harness.ts`, mới `test/support/seat-fixture.ts`, `test/integration/platform/harness-seat-fixture.integration-spec.ts`, `pkg/t1.md`.
- **Interfaces — Produces:** `grantedSeat(h: ProvisioningHarness, target: { subscriptionId?: string; planId?: string }, code: string, grantedOn?: string): Promise<string>` (trả `assignmentId`); thay thân `seat()` ở bốn harness bằng lời gọi này khi gói K1/KN (giữ đường baseline cho K2/K4 nơi còn đúng).
- **Test trước:** spec tự kiểm: ghế K1, KN (nêu tháng + ngày tính phí), K2 qua helper ⟹ `assignmentsOf` có đúng một dòng của người đó, trạng thái hiệu lực; KN thiếu tháng ⟹ lỗi rõ.
- **Bước/Xác minh:** áp cho 55 ca "no seat of" (31 checklist K1, 11 my software, 6 thu hồi theo loại cấp, 3 + 2 + 1 + 1); chờ CI; `pkg/t1.md` ghi test đã xanh theo file; ca còn đỏ vì lý do khác chuyển về bảng "còn lại".

### T2 — H3 fixture gói và `key_binding` (TB, S 1 h)

- **Files:** `test/support/builders/legacy-*.ts` (`legacy-subscription.builder.ts`), `legacy-pricing.ts`, `catalog.builder.ts` (chỉ chỗ tạo gói), `subscription-http-harness.ts`; `test/integration/catalog/{subscription-constraints,plan-terms-constraints,plan-constraints,plan-key-binding}.integration-spec.ts`; `pkg/t2.md`.
- **Test trước:** đếm `it(` trước/sau; ca đỏ đúng `plans_key_binding_k4`/`_k*` hiện ra từ log CI nền; sau sửa fixture đặt `key_binding` đúng kiểu (K4 ⟹ `ACCOUNT`/`DEVICE_KEY`/`DEVICE_BUNDLED`, khác K4 ⟹ `NULL`). **Không** sửa migration/CHECK.
- **Xác minh:** 16 test `plans_key_binding` xanh; `plan-key-binding` (ca 2 test đợt 3) xanh hoặc có dòng lý do.

### T3 — Nguyên nhân chung còn lại + licensing theo file (TA, M 1,5 h)

- **Files:** `seat-baseline-harness.ts:changeSeats` (nay `SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER`), `devices-harness.ts` (body thiết bị 9), file test `test/integration/licensing/**` còn đỏ theo `pkg/t0.md`; `pkg/t3.md`.
- **Test trước:** với mỗi file, đọc thông điệp đầu của log, phân loại: fixture / route đổi / lỗi thật. Lỗi thật (500, sai tiền/quyền/luồng) ⟹ **dừng file đó**, chuyển làn nghiệp vụ.
- **Bước:** `changeSeats` đổi sang đường sổ ghế (`/subscription-lines/{id}/purchases` hoặc builder `seat.builder`) theo luật đợt 3; `department_it_substitutes` INSERT thiếu `organization_id` ⟹ dùng builder; ca `KN`, `DUPLICATE_PLAN`, `LICENSE_LOTS` đổi fixture theo luật hiện hành.
- **Xác minh:** CI làn TA: không đỏ mới; ghi số đã xanh.

### T4 — personnel và devices theo file (TA, S 1 h)

- **Files:** `test/integration/{personnel,devices}/**` còn đỏ; `pkg/t4.md`. Quy trình như T3. Ghi `transfer-grace-regrant` (17–24h UTC) nếu còn: sửa ngày UTC sang múi giờ tổ chức (đúng luật handoff 28/11 §8), nếu nguyên nhân ở `src` ⟹ dừng.

### T5 — requests và budgets theo file (TB, M 1,5 h)

- **Files:** `test/integration/{requests,budgets}/**` còn đỏ (28 + 6 file nền), `ghost-seat-world.ts` nếu H1 làm lệch `department()`; `pkg/t5.md`. Chú ý: `beneficiary-gone-cancellation` đảo thứ tự UUID (nền chập chờn) ⟹ ghi (b) FIX-TEST, không sửa kỳ vọng bằng nới.

### T6 — catalog, optimization, usage, organization, dashboards theo file (TB, S 1 h)

- **Files:** `test/integration/{catalog,optimization,usage,organization,dashboards}/**` còn đỏ; fixture dùng `plan_workspace_*`, K1/K3, hai thuê bao trùng gói (danh sách 14 spec ở DELTA-W3-FINAL §1) ⟹ **sửa fixture**, không đổi kỳ vọng; `pkg/t6.md`.

### T7 — gỡ cầu nối test cũ và xóa theo danh sách (TB, S 0,5 h; **chặn bởi W8-Q-T1**)

- **Files:** `test/support/legacy-perpetual-lot-bridge.ts`, `test/support/disposable-database.ts` (~:298 trigger sinh lô K4 `PERPETUAL`), `test/support/builders/legacy-subscription.builder.ts`, các file test **trong danh sách Owner đã duyệt**; fixture K4 qua `POST /license-lots`.
- **Test trước:** số `it(` trước/sau khớp danh sách; không test còn dùng cầu nối. **Không xóa gì ngoài danh sách đã duyệt.** Chưa có duyệt ⟹ chỉ gỡ cầu nối nếu không test nào dùng, còn lại để nguyên và ghi vào `FIX-TEST-w8.md`.

### A0 — vòng việc bật mặc định, `*.job.ts`, timeout cấu hình (AA, S 1 h)

- **Files:** `decision-analysis-model/analysis-run.service.ts` → `analysis-run.job.ts` (+ spec), `ai-service/ai-service-environment.policy.ts` (+ spec), `infrastructure/config/env-schema.ts`, `.env.example`, `test/config/*` (đặt `AI_ANALYSIS_LOOP_ENABLED=0`), `docs/guides/runtime-details.md`, `ai-assist/README.md`, mọi import tên cũ.
- **Test trước (unit):** `analysis-run.job.spec.ts`: biến **chưa đặt** ⟹ vòng lên lịch (kể cả `NODE_ENV=test`); `0`/`false` ⟹ không; `1`/`true` ⟹ có; `ai-service-environment.policy.spec.ts`: mặc định `AI_SERVICE_TIMEOUT_MS = 120000`, 120001 bị từ chối; `analysis-run.job` và `invoice-reading-run` dùng giá trị cấu hình (không hằng 120_000); gate cấu hình khớp env-schema.
- **Bước:** đổi tên bằng `git mv`; cập nhật `ai-assist.module.ts`, `ai-assist-http.module.ts`, test harness `test/support/ai-analysis-harness.ts` (AA ghi chú cho TA/TB nếu file thuộc họ); chạy `arch:check`, `rules:check`.
- **Xác minh:** bộ kiểm nhanh + `pnpm jest src/modules/ai-assist src/infrastructure/config`; CI làn AA.

### A1 — một bản SQL hàng đợi (AA, M 1,5 h; refactor — không đổi hành vi)

- **Files:** mới `ai-assist/invocation/ai-job-queue.sql.ts` (+ spec) và `ai-job-queue.constants.ts`; `request-analysis.repo.ts`, `invoice-reading.repo.ts`; test đặc trưng `test/integration/ai-assist/ai-job-queue.integration-spec.ts`.
- **Interfaces — Produces:**

```ts
export type AiJobTable = 'request_analyses' | 'purchase_invoice_readings';
export const AI_JOB_TIMING = { retryDelaySeconds: 30, runningStuckSeconds: 150, pendingExpireMinutes: 15 } as const;
export function claimNextSql(table: AiJobTable, columns: Prisma.Sql): Prisma.Sql;
export function expireRunningSql(table: AiJobTable, columns: Prisma.Sql): Prisma.Sql;
export function expirePendingSql(table: AiJobTable, columns: Prisma.Sql): Prisma.Sql;
export function notBeforeSql(attempt: 1 | 2): Prisma.Sql;
```

- **Test trước:** integration đặc trưng **chạy trên mã cũ trước** (xanh), chứng minh `claimNext` thứ tự `created_at,id`, `SKIP LOCKED` hai worker không lấy trùng, `expireRunning` sau 150 s, `expirePending` sau 15 phút có điều kiện `NOT EXISTS`, `attempt = 2` ⟹ `not_before = now()+30 s`; sau refactor vẫn xanh. Unit: tên bảng ngoài danh sách trắng ⟹ ném.
- **Dừng khi:** hai bản SQL hiện có **khác nhau về nghĩa** (không chỉ tên bảng) ⟹ ghi `pkg/a1.md`, hỏi Owner (đây là refactor).

### A2 — lỗi nhà cung cấp: MODEL chưa cấu hình, ngắt mạch, lỗi ngoài AI, ngôn ngữ (AA, M 2 h)

- **Files:** `analysis-work.service.ts` (`mode()`), `analysis-run.job.ts`, `invoice-reading-run.service.ts`, mới `ai-service/provider-breaker.policy.ts` (+ spec), `ai-service/ai-service.errors.ts` (phân loại 401/403), `decision-analysis-model/analysis-context.policy.ts` (chỉ `fingerprintOf`: thêm `locale`), `decision-analysis/rules/analysis-sentences.policy.ts` (câu en) — **ngoại lệ ghi `pkg/a2.md`: hai file họ AB; AA sửa trước, AB rebase** (A5 cũng sửa `analysis-context.policy.ts` nhưng ở `relationTasks`, hàm khác).
- **Interfaces — Produces:** `class ProviderBreaker { recordFailure(nowMs: number): void; recordSuccess(): void; allows(nowMs: number): boolean }`; hằng `BREAKER_FAILURES = 5`, `BREAKER_WINDOW_MS = 600_000`, `BREAKER_PAUSE_MS = 300_000`.
- **Test trước (unit):** (1) `AI_PROVIDER_MODE=MODEL` + client chưa cấu hình ⟹ `mode()` null, không xếp việc, không gọi; (2) 5 lỗi nhà cung cấp trong 10 phút ⟹ `allows` sai 5 phút, rồi một lần thử, thành công ⟹ mở lại; (3) 401/403/NotConfigured ⟹ không sinh `attempt 2`, `attempt` không tăng, dòng `PENDING` với `not_before` ≥ lúc đó + 60 s; lần gọi ghi `AI.PROVIDER_UNAVAILABLE`; (4) lỗi `TypeError` ⟹ `logger.error` được gọi 1 lần (`describeForOperator`) và trả `AI.INTERNAL_ERROR`; lỗi DB `Query read timeout` ⟹ release về `PENDING`, không đếm vào ngắt mạch; (5) `Accept-Language: en` ⟹ client nhận `locale: 'en'`, vân tay khác bản `vi`, câu thẻ tiếng Anh; thiếu/lạ ⟹ `vi`.
- **Review Focus 2:** mô phỏng 100 lần lỗi cấu hình ⟹ ≤ 5 lần gọi trong 10 phút; dòng hết hạn 15 phút.
- **Dừng khi:** cần đổi `ai-service-client.service.ts` ngoài phân loại lỗi (hợp đồng v2) ⟹ hỏi Owner.

### A3 — đọc hóa đơn: yêu cầu mới sau thất bại, hạn mức ngoài giao dịch, nội dung tối thiểu, đọc lại (AA, M 1,5 h)

- **Files:** `invoice-reading/invoice-reading.service.ts` (`enqueue`, `create`), `invoice-reading-run.service.ts` (`addSubscriptionSuggestions` tách để dùng lại), `invoice-reading.controller.ts`, `invoice-reading.http-errors.ts`, `invocation/invoice-reading.repo.ts`, `invocation/invocation-content.json.ts` + `invoice-reading-invocation.service.ts` (nội dung lưu), (nếu cần) bộ lọc lỗi dùng chung — **dừng hỏi nếu phải sửa**.
- **Test trước:** (1) lượt 2 `FAILED`/lỗi không thoáng qua ⟹ `POST` tạo dòng mới, hạn mức trừ 1; lượt 1 `FAILED` chờ lượt 2 ⟹ trả dòng đang chạy, không trừ; (2) `consume` được gọi khi **không** có giao dịch mở (TransactionRunner giả ghi trạng thái); từ chối ⟹ `429 AI.RATE_LIMITED` + `Retry-After` ≥ 1 (http-spec); đua hai `POST` cùng tài liệu ⟹ một dòng, hạn mức ≤ 2, không 500; (3) nội dung lưu của `PURCHASE_INVOICE_READING` chỉ `{documentId, sha256, sizeBytes}`; `GET /ai/invocations/{id}/content` trả đúng; (4) cùng tài liệu, `kind`/`subscriptionId` khác ⟹ `subscriptionLineId` tính lại, **không** gọi model, **không** trừ hạn mức.
- **Verify:** `pnpm jest src/modules/ai-assist/invoice-reading`; http-spec và integration trên CI.

### A3S — mô phỏng đọc hóa đơn theo sha256 (AA, S 0,5 h; **có điều kiện W8-Q-S5 = A**)

- **Files:** `ai-service/ai-service-simulated.policy.ts` (+ spec); bảng ánh xạ `sha256(PDF demo) → parsed` nhỏ ở file riêng `ai-service-simulated-invoices.ts`.
- **Test trước:** hash đã biết ⟹ `parsed` cố định (dòng, tiền, ngày); hash lạ ⟹ rỗng như nay; **chỉ** `SIMULATED` (client `MODEL` không đụng). Hash lấy từ PDF do SEED sinh (`pdf-builders.ts`) — S3 chốt hash, A3S nhận danh sách; nếu chưa có thì dùng `sourceText` marker.

### A4 — số, ngày, tiền của hóa đơn (AB, M 1,5 h)

- **Files:** `invoice-reading/invoice-span.policy.ts` (+ spec), mới `invoice-month-names.policy.ts` (+ spec), `invoice-reading-run.service.ts:invoiceLocale` — **ngoại lệ AA-họ**: AB chỉ sửa hàm `invoiceLocale`, thông báo AA rebase.
- **Interfaces — Produces:** `monthNumberOf(word: string): number | null`; `currencyOfSymbol(text: string): string | null`; `numberOf(value: string, locale: InvoiceLocale, currency?: string): string | null` (đối số thứ ba mới, tùy chọn).
- **Test trước (bảng ca, E2E làm nguồn):** VND: `508.000`→`508000`, `1.508.000`→`1508000`, `508.00`/`5.08`/`1.5` ⟹ `null`; ngoài VND giữ luật cũ; kỳ: `Mar 2026`, `March 2026`, `Tháng 11/2026`, `tháng 3 năm 2026` ⟹ `2026-03`/`2026-11`/`2026-03`; **ngày** `03 May 2018`, `May 3, 2018`, `April 1, 2017`, `1 Apr 2017`, `Ngày 15 tháng 11 năm 2026` ⟹ ISO; `31 Feb 2026` ⟹ `null`; `03/04/2018` mơ hồ ⟹ `null` (giữ); ký hiệu `€`→EUR…`₫`,`đ`,`VNĐ`→VND, ký hiệu lạ ⟹ `null`; `invoiceLocale` quyết định sau ánh xạ. `VERIFIED` sai = 0 trên cả bảng.

### A5 — phân tích: TERM bằng code, tiêm lệnh, chữ số, fact trùng, (B8) (AB, M 2 h)

- **Files:** mới `decision-analysis/rules/analysis-term.policy.ts` (+ spec), `analysis-findings.policy.ts`, `decision-analysis-model/analysis-postcheck.policy.ts` (+ spec), `analysis-context.policy.ts` (bỏ `TERM` khỏi `relationTasks`), `decision-analysis/facts/analysis-facts.service.ts` (+ spec).
- **Interfaces — Produces:** `type TermRelation = { relation: 'SILENT' | 'CONSISTENT' | 'CONTRADICTS'; quote: string | null }`; `termRelationOf(reason: string, termMonths: number | null): TermRelation`.
- **Test trước (bảng):** `"cần dùng một tuần"` + 12 ⟹ `CONTRADICTS`, quote ⊂ lý do; `"2 tháng"` + 3 ⟹ `CONSISTENT` (≤ 2×); `"2 tháng"` + 6 ⟹ `CONTRADICTS`; `"2 months"`, `"hai tuần"`, `"nửa năm"`, `"1 năm"`, `"10 ngày"`; hai thời lượng khác nhau ⟹ `SILENT`; không có ⟹ `SILENT`; `termMonths = null` + "một tuần" ⟹ `CONTRADICTS`. Hậu kiểm: quote `purpose` chứa `{`, `https://x`, "chấp thuận ngay", "approve" ⟹ `NO_TASK`, `quote = null`, mục còn; câu hỏi "Microsoft 365 thay thế Google Workspace cho việc nào?" qua (nhãn trong facts), "Cần 3 license?" bị chặn; fact `DEPT_HAS_EQUIVALENT` trùng `(code,label)` ⟹ một.
- **Ngưỡng 2×/1 tháng/`ASK_MORE`:** hằng ở một file, đổi theo W8-Q-AI2; **nếu Owner chưa trả lời, dùng khuyến nghị**.
- **(B8)** nếu W8-Q-AI7 = làm: cặp có đúng một quote `null` ⟹ `ONE_MISSING` (test 2 ca), không nới `checkedPairs`.

### A6 — đối chiếu khi duyệt (AB, M 2 h)

- **Files:** `requests/policy-cross-check/{policy-cross-check.types,policy-cross-check.service,cross-check-audit-event.mapper}.ts` (+ spec), `requests/access-request/access-request.dto.ts` (trường tùy chọn), `requests/{renewal-request,renewal-apply}` (đường gia hạn), `requests/purchase-invoice` + `ai-assist/invoice-reconciliation` (đối soát tại lúc xác nhận); `docs`/`openapi.json` sinh lại.
- **Interfaces — Produces:** `CrossCheckResult.heldPlans?: readonly { planId: string; planName: string }[]` (theo từng `lineEmployeeId`); audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN.after.conflicts: { employeeId: string; plans: { planId: string; planName: string }[] }[]`.
- **Test trước:** (W8-XCK-01) audit + `recordedCrossChecks` có gói xung đột theo người, không có dữ liệu ngoài id/tên; (W8-XCK-02) `APPROVE` gia hạn với người giữ gói cùng nhóm ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED` nếu thiếu xác nhận; (W8-XCK-03) POST đầu có `confirmations` khớp ⟹ 200 không 422; thừa/sai người ⟹ 422; `REJECT`/`RETURN` không cần; (W8-XCK-04) hóa đơn `CONFIRMED` ⟹ đối soát = kết quả lúc xác nhận; sửa dữ liệu IT sau đó không đổi.
- **Dừng khi:** W8-XCK-04 cần cột/migration ⟹ **dừng, hỏi** (W8-Q-X3); làm ba mục còn lại trước.

### A7 — thông điệp vi/en, CORS, thứ tự lô (AB, M 1,5 h)

- **Files:** `src/app/messages/*.messages.ts` (file mới theo nhóm, mỗi file ≤ 500 dòng), `src/app/configure-application.ts:43`, `requests/spend/spend-batch.repo.ts:186`; test `user-messages.http-spec.ts`/gate.
- **Bước đầu:** chạy script đếm mã lỗi/khóa thành công của nhóm AI, `DECISION_ANALYSIS`, `INVOICE_READING`, `POLICY`, `INTERNAL_SERVER_ERROR`, `AUTH` thiếu bản (cách `pkg/m-msg.md` của đợt 6) ⟹ ghi `pkg/a7.md`; **dịch cả hai ngôn ngữ**, `vi` có dấu, `en` đúng nghĩa.
- **Test trước:** gate `user-messages` đỏ vì thiếu ⟹ xanh; http-spec: `Access-Control-Expose-Headers` có `Content-Disposition` và `Retry-After`; integration: `heldBy(batch, person)` trả theo `position` tăng (xáo thứ tự chèn).
- **Không** đổi `code`; câu `vi` riêng từng chỗ ném giữ luật W6.

### S0 — khung fixture mới: tổ chức, người, tài khoản (SEED, M 1,5 h; **chặn bởi duyệt SEED-TABLE §1, W8-Q-S1**)

- **Files:** mới `src/cli/seed/fixture/shared-demo-v5/{index,organization,installation}.ts` + spec, `src/cli/seed/fixture/demo-fixture.types.ts` (nếu cần), `seed.arguments.ts` (`--fixture shared-demo-v5`), README fixture mới (khung).
- **Test trước:** spec fixture: 5 phòng, 20 nhân viên, 19 tài khoản + 1 lời mời, mỗi tài khoản đúng một vai, mỗi IT Admin ≤ 4 phòng, mọi mã duy nhất, email `…@saoviet.example`; không mã người của v4.
- **Giữ `shared-demo-v4`** đến hết S5.

### S1 — danh mục, kho, ngân sách (SEED, M 2 h)

- **Files:** `fixture/shared-demo-v5/{catalog,finance}.ts`, `steps/catalog*.steps.ts` (dùng lại hoặc tham số hóa), `steps/budget.steps.ts`, `steps/baseline.steps.ts`.
- **Test trước:** spec fixture: 11 ứng dụng / 14 gói / 10 thuê bao K2 / 2 lô K4; giá theo SEED-TABLE §2; tổng ghế "Giữ"; mọi ngày kết thúc ≥ `max(30/12/2026, D0 + 45)` với `D0` giả `2026-11-30` và `2026-12-15` (Review Focus 7); ngân sách đủ đèn.
- **Dừng khi:** một bước cần SQL/endpoint không có ⟹ hỏi (ngoại lệ `seat_month_runs` đã có).

### S2 — MF-1: Request, nhóm, phiếu, đối chiếu (SEED, M 2 h)

- **Files:** `fixture/shared-demo-v5/{requests,requests-extra}.ts`, `steps/request*.ts`, `request-actions.ts`, `steps/returns.steps.ts`.
- **Test trước:** spec fixture: 41 Request đơn lẻ đúng số theo trạng thái (SEED-TABLE §3.1/§6), 3 nhóm, 3 phiếu, thẻ `[W8-Rnn]` duy nhất, ≤ 3 Request mở/người; thứ tự gửi COMPLETED trước; R41/R42 `FAILED` bằng đường API (xác minh; không có ⟹ báo, bỏ trạng thái ở §5).
- **Ghi:** X1/X2/X3 chỉ là Request **chờ** (Review Focus 6 không bị seed phá).

### S3 — MF-2, MF-3, MF-5, thiết bị, báo lỗi SaaS, gia hạn, bàn giao, thông báo, chính sách (SEED, M 1,5 h)

- **Files:** `fixture/shared-demo-v5/{usage,devices,renewals,software-list}.ts`, `steps/{usage,personnel,devices,device-new,device-stops,saas-issues,renewals,notices,department-substitutes,software-list}.steps.ts`.
- **Test trước:** spec: 3 tác vụ thu hồi của ENG4, DES3/FIN2 có ngày cuối, điều chuyển ENG2 hiệu lực `D0+1`, 3 ghost/G4, thiết bị theo bảng §3.11, báo lỗi theo bảng §3.15; ngày tương đối.

### S4 — dữ liệu AI và hóa đơn (SEED, M 1,5 h; **chờ A6 (+ A3S) vào `int`**)

- **Files:** `fixture/shared-demo-v5/finance.ts` (hóa đơn), `steps/ai-analysis.steps.ts`, `steps/finance.steps.ts`, `steps/demo-documents.steps.ts`, `pdf-builders.ts`.
- **Test trước:** spec: `POL-MF1` đang áp có `1.2-08`, `1.7-08` (bước kiểm tra + thêm qua API); 2 audit ghi đè; 3/3/3 thẻ theo mức; hóa đơn W8-INV-01…10 theo trạng thái; PDF có hash ổn định (đưa cho A3S).

### S5 — test CI hai lượt, chuyển test cũ, bỏ v4 (SEED, M 1,5 h)

- **Files:** mới `test/integration/installation/seed-twice.integration-spec.ts`; sửa `seed.integration-spec.ts`, `seed-rerun`, `seed-calendar`, `seed-bootstrap`, `_serial/seed-check-runtime`, `test/flows/**`, `test/support/flows/**`, `test/support/seed-demo-v4-states.ts` → `…-v5-states.ts`; xóa `fixture/shared-demo-v4/**` + `shared-demo-v4*.spec.ts`.
- **Test trước:** `seed-twice`: DB mới → migrate → apply (exit 0) → apply (exit 2) → kiểm SEED-TABLE §6; thêm ca "qua nửa đêm giữa hai lượt" (đồng hồ giả) ⟹ vẫn không ghi thêm hoặc ghi đúng phần ngày mới (theo luật `seed-calendar`).
- **Xác minh:** CI tay (`integration-inband` chạy `_serial`, `integration` chạy `installation`); `test/flows` chạy ở nightly — **chạy tay `gh workflow run nightly.yml --ref feat/w8-seed`** và ghi kết quả; bộ flow nào không dựng được trên dataset mới ⟹ báo, không xóa test (Owner quyết).

### S6 — lệnh reset một dòng + runbook (SEED, S 1 h)

- **Files:** `scripts/dev/seed-local.mjs` (+ test `seed-local*.test.mjs`), `package.json` (`"seed:reset"`), `docs/guides/seed.md`, `docs/rules/operational-commands.md` (mục seed; ngoại lệ `seat_month_runs` nếu chưa ghi), `docs/guides/demo-dataset.md` (trỏ).
- **Test trước (node:test):** `seed:reset` từ chối khi `NODE_ENV!=development`, host không loopback, cổng API đang trả lời, `ENVIRONMENT!=LOCAL_TEST`; đồng ý khi hợp lệ; thoát mã đúng; không in mật khẩu. Không nới "gõ đúng tên database" nếu Owner không chấp nhận phương án A (W8-Q-S4).
- **Runbook VPS:** viết sau khi Owner chạy `seed:reset` local một lần (AC-7); ghi những gì đã chạy thật.

### D1 — hướng dẫn chạy local và script bucket (DOC, M 1,5 h)

- **Files:** `docs/guides/chay-local.md` (mới), xóa `HUONG-DAN-CHAY-LOCAL-BE-WDP.md`, `scripts/dev/create-local-bucket.mjs` (mới), `scripts/README.md`, `README.md`.
- **Test trước:** `pnpm rules:check` (link), `node scripts/dev/create-local-bucket.mjs --help`/chạy với `.env` giả (không gọi mạng) kiểm đường dẫn tương đối; gate script nếu có.
- **Bước:** viết từng lệnh **sau khi chạy thử**; lấy cổng/biến từ `compose.yaml`, `.env.example`; mục AI (bật `MODEL`, "đổi mode không tự soạn lại"); mục lỗi thường gặp (Git Bash `/` không `\`). Người ngoài làm theo từ máy sạch (AC-8).

## 8. LUẬT CỨNG (chép vào mọi prompt giao việc)

1. **Không đổi hành vi ngoài SPEC.** Gặp luật không rõ, cần migration, đụng file làn khác, đổi lỗi dùng chung ⟹ **dừng gói đó, hỏi Owner**, làm tiếp gói độc lập.
2. **Refactor giữ mọi kiểm tra hiện có** (A1, A0 đổi tên, S5 bỏ v4): test đặc trưng xanh trước và sau; không xóa kiểm tra "vì thừa".
3. **Spec cạnh file** (`*.spec.ts` cạnh nguồn); test lỗi **khẳng định `error.code`** và status.
4. **Không nới test, gate, matcher; không `.skip`; không thêm miễn**; đổi fixture/helper thay vì kỳ vọng; đổi kỳ vọng chỉ khi luật đổi có nguồn và có dòng `FIX-TEST-w8.md`.
5. **Gói thất bại ⟹ lưu patch (`pkg/<gói>.patch`), ghi lý do, dừng làn.** Không "cố xanh" bằng cách bỏ ca.
6. Lỗi thật thấy khi sửa test (500, sai tiền/quyền/luồng) ⟹ **chuyển làn nghiệp vụ**, không che bằng sửa test.
7. Mỗi finding nặng của reviewer phải lần tới code sinh điều kiện và gắn nhãn **hiện tại / dữ liệu cũ / lý thuyết** trước khi đưa Owner (bài học 30/11).
8. Không `git stash`; không chạm `dev`/`main`/`int/*`; không commit `.env*`, secret, dump; Docker/DB/seed thật chỉ Owner/Bảo.
9. Hậu kiểm/luật tiền-quyền (`TERM`, hạn mức, ngắt mạch, đối chiếu) cần **Opus review độc lập** trước khi Owner duyệt; chỉ gọi Fable nếu Owner chỉ định.
10. Báo cáo cuối gói: lệnh đã chạy + kết quả, câu "Full test chỉ chạy trên CI GitHub", skill đã đọc.

## 9. Rủi ro điều phối

| Rủi ro | Xử lý |
|---|---|
| T0 làm hàng chục test xanh→đỏ | dừng, sửa test đó dùng IT khác; > 10 ⟹ hỏi (T0) |
| Hai làn AA/AB cùng sửa `invoice-reading-run.service.ts` | AA sở hữu; AB chỉ `invoiceLocale`; đọc ghi chú ở A4 |
| `analysis-sentences.policy.ts` (A2) vs AB | A2 sửa trước, AB rebase; ghi `pkg/a2.md` |
| CI chậm/đầy hàng | mỗi làn ≤ 3 vòng; gom sửa theo nhóm thông điệp |
| SEED là đường găng | tách S2 ‖ S3 sau S1 nếu có thêm người |
| S5 chạm `test/flows` (nightly) | chạy tay nightly trên nhánh; không xóa flow |

## 10. Tự rà (`superpowers:writing-plans`)

- **Phủ SPEC:** W8-T-01…06 → T0–T7; W8-AI-01…04 → A0–A3 (+A3S); W8-INV → A4; W8-ANL → A5 (+B8); W8-XCK → A6; W8-MSG → A7; W8-DOC → D1; W8-SEED → S0–S6. Không mục SPEC nào thiếu gói.
- **Nhất quán tên:** `AI_JOB_TIMING`, `ProviderBreaker`, `termRelationOf`, `grantedSeat`, `CrossCheckResult.heldPlans` dùng một tên xuyên gói; `seed:reset` và `shared-demo-v5` khớp SPEC/SEED-TABLE.
- **Tỷ lệ:** PLAN chi tiết gói mà không chép thân hàm; chữ ký + tên test + giá trị SPEC.
- **Chưa xác minh (phải mở file ở gói):** tên file `test/config/*` đặt `AI_ANALYSIS_LOOP_ENABLED=0`; cơ chế thêm header `Retry-After`; `heldPlans` có sẵn hay phải truy vấn thêm; tên trạng thái `AccessRequestState` ở §3.1 SEED-TABLE; đường API tạo `FAILED` cho R41/R42; nhóm chức năng gán qua API nào.
