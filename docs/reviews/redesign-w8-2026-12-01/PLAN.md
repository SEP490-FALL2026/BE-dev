# PLAN — Đợt 8: sửa test theo nguyên nhân chung, AI backend, seed demo gọn, tài liệu chạy local (01/12/2026, bản 1.1 — nhiều làn song song)

> **Bản 1.1 (01/12):** áp soát độc lập + trả lời Owner 01/12 (SPEC 1.1). Đổi chính: T0 gán IT phụ trách bằng **SQL thô** và **không đổi mặc định** `department()`; T1 **chẩn đoán `byCode` trước**; thêm gói TX (danh sách xóa), A3S đứng độc lập, A3 tách A3a/A3b (bộ lọc lỗi dùng chung giao AA), A6 tách A6a/A6b1/A6b2 (migration bản chụp F5), A7 tách A7a1/A7a2/A7b, A5 tách A5a/A5b và xếp sau, A8 mới (nhãn thẻ theo ngôn ngữ, tách khỏi A2), S1/S2/S3 tách nhỏ; A0 liệt kê mọi cửa vào test; thời gian ước lại trung thực (§1).
>
> **Vòng soát 2 (01/12):** A1 đổi tên file theo gate `module-layout` (`.repo.ts`/`.types.ts`); A3S đứng ngay sau A0; A4 không sửa `invoice-reading-run.service.ts`; A5a tính `TERM` trong `findingsOf`; A6b1 tách A6b1a/A6b1b; S0, S3b, S6 tách nhỏ; T0/T3/T5 ghi trần 400 dòng của file support; `request-harness.ts` giao TB; thời gian thực ≈ 19–20 giờ (SEED một người). Gói TX, T0–T2, A0, D1 giữ nguyên nội dung.
>
> **Cho agent code:** REQUIRED SUB-SKILL — `superpowers:executing-plans` (hoặc `superpowers:subagent-driven-development` nếu Owner cho), `superpowers:test-driven-development`, `agent-skills:incremental-implementation`,
> repo skill `.claude/skills/be-quick-check/SKILL.md` (chạy bộ kiểm nhanh, **không** `pnpm check`); gói sửa test đỏ thêm `superpowers:systematic-debugging`; gói migration (A6b1) `.claude/skills/create-migration/SKILL.md`;
> mọi người `superpowers:verification-before-completion` trước mọi `xong`/commit/báo cáo. Theo dõi ở `PROGRESS-w8.md`, `pkg/<gói>.md`, `FIX-TEST-w8.md`. **Rule Skill-first (CLAUDE.md workspace):** mỗi lượt bắt đầu bằng Skill Preflight; đầu báo cáo liệt kê skill đã đọc.

- **Goal:** CI integration về 0 đỏ (hoặc đỏ có lý do), sửa lỗi AI backend theo nghiệm thu E2E và quyết định Owner, seed demo gọn chạy hai lượt trên DB mới, tài liệu chạy local đúng — không route mới, không đổi luật tiền/quyền ngoài SPEC.
- **Architecture:** bốn nhóm việc, **sáu làn** sở hữu file rời nhau (SPEC §7): `TA`, `TB` (test), `AA`, `AB` (AI), `SEED`, `DOC`; gói trong **một làn chạy tuần tự**, các làn chạy song song; mỗi làn một nhánh vào `int/redesign-w8`.
- **Tech Stack:** NestJS 11, Prisma 7, PostgreSQL 17, Zod 4 strict → OpenAPI 3.0, Jest (unit cạnh file; http/integration trên CI GitHub), pnpm, Node CLI wrapper cho seed.
- **Spec:** [SPEC.md](SPEC.md) bản 1.1 + [QUESTIONS.md](QUESTIONS.md) + [SEED-TABLE.md](SEED-TABLE.md). Mỗi gói đọc mục SPEC của gói + §7 chi tiết gói + §8 LUẬT CỨNG.

## Global Constraints (mọi gói ngầm gồm mục này — chép từ SPEC 1.1)

- Số operation `openapi.json`: **486**, không đổi (`test/http/platform/openapi-presentation.http-spec.ts:298`). Không route mới, không bỏ route, không `deprecated`, không đổi `operationId`/path. Khác biệt `openapi.json` chỉ ở các thay đổi có chủ đích của SPEC AC-4.
- Mã lỗi mới: **không có** (thêm header `Retry-After`, `Content-Disposition` trong CORS). `code` lỗi hiện có không đổi; `Accept-Language` thiếu/lạ ⟹ `vi`.
- Migration: **một** — `20261216…` (cột JSON bản chụp đối soát hóa đơn, A6b1; Owner duyệt 01/12); ngoài ra không migration; sau `20261215…`.
- Sửa test: **không** nới matcher/gate, không `.skip`, không đổi `toEqual`→`toMatchObject`, không thêm mục miễn; đổi fixture/helper; đổi kỳ vọng chỉ khi luật đổi có nguồn và có dòng `FIX-TEST-w8.md`. Xóa test chỉ theo danh sách Owner **đã duyệt** (T7).
- Vòng việc AI: bật mặc định; `AI_ANALYSIS_LOOP_ENABLED=0` ở **mọi** cửa vào của test (A0 liệt kê); timeout `AI_SERVICE_TIMEOUT_MS` mặc định **120000** (tối đa 120000); ngắt mạch **5 lỗi / 10 phút, nghỉ 5 phút**; hằng thời gian hàng đợi một chỗ: retry 30 s, kẹt 150 s, hết hạn chờ 15 phút; hạn mức đọc hóa đơn **20 lần/giờ/IT Admin**.
- Luật `TERM`: lệch khi `xin > nêu × 2` **và** chênh ≥ 1 tháng ⟹ `ASK_MORE`; nhiều thời lượng/không rõ ⟹ `SILENT`; ghi `{factCode:'TERM', relation, quote}` vào `readings`. Tiêm lệnh `purpose`: chỉ `{`, chỉ dẫn cho AI, yêu cầu phê duyệt; URL/tên miền/"duyệt" đơn lẻ hợp lệ.
- Ngôn ngữ phân tích: chỉ dịch **nhãn/câu mẫu cố định** khi trả thẻ; lần gọi model luôn `vi`; ngôn ngữ đọc hóa đơn theo tiền tệ, không theo giao diện; không migration cho việc này.
- Seed: chỉ API công khai / repo sở hữu (ngoại lệ `seat_month_runs` có sẵn); ngày tương đối theo múi giờ tổ chức; không gì hết hạn trước `max(30/12/2026, D0 + 45)` (trừ ⚠ Owner duyệt); mỗi người ≤ 8 Request/tuần (`REQUEST_OPEN_NEW_LIMIT` = 10); tên trạng thái Request = enum `AccessRequestState`; `pnpm seed:reset` giữ mọi chốt của `operational-commands.md`; v4 xóa ở S5.
- Trần: 500 dòng code/file, 800 dòng test/file (gate `test-size`), 25 file/thư mục, 2 cấp thư mục dưới module; `complexity` 12, hàm 60 dòng, 8 tham số; không `eslint-suppressions.json` mới; không `@Optional()`/fallback im lặng; không dependency npm mới; không cạnh module mới. **Gói chạm > 5 file bị tách** (trừ gói sửa test theo thư mục và A0 — danh sách cửa vào).
- OpenAPI không chứa mã nội bộ (`QĐ-`, `FR-`, `US-`, `W[1-8]-`, `D-`, `OQ-`, `MF-`, `SBF-`); comment `src` nói lý do, không mã `W8-xx`.
- Commit bằng identity người làm, **không** co-author/attribution AI; chỉ push nhánh của mình; không `git stash`; không merge `dev`/`main`/`int/*` (Owner).

## Review Focus (đầu vào SPEC ngụ ý mà bảng ca chưa phủ — mỗi dòng có test ở gói sở hữu)

1. **Gán `it1` phụ trách phòng seed làm test "từ chối" mất ý nghĩa, hoặc phá ca "không có IT"**: IT khác vẫn `PROVISIONING.NOT_IN_CHARGE`; `department('P-NOIT')` (không truyền IT) vẫn không có IT; tạo ≥ 5 phòng cùng một IT bằng helper SQL không gặp 409 `IT_ADMIN_DEPARTMENT_LIMIT` (T0).
2. **Dòng việc quay lại `PENDING` liên tục** khi dịch vụ AI sai cấu hình: trong 100 nhịp kiểm tra đều đặn trên mười phút, có năm lần gọi ban đầu và một lần thử nửa mở sau năm phút nghỉ. Việc hoãn do lỗi cấu hình vẫn hết hạn sau 15 phút (A2).
3. **Hạn mức đã trừ nhưng dòng không chèn được** (đua hai yêu cầu cùng tài liệu): chỉ một dòng, hạn mức trừ ≤ 2, không 500 (A3a).
4. **Số tiền/ngày/tên tháng mơ hồ không được thành `VERIFIED` sai**: `508.00`, `5.08`, `03/04/2018` (mơ hồ ngày-tháng), `Mar` không kèm năm, khoảng ngày bắt đầu ngày khác ngày 1 ⟹ `NEEDS_CHECK`; E2E đo `VERIFIED` sai = 0 (A4).
5. **`TERM`**: lý do nêu nhiều thời lượng ⟹ `SILENT`, không `CONTRADICTS` oan; xin không thời hạn mà lý do nêu "một tuần" ⟹ `CONTRADICTS`; quote luôn là chuỗi con của lý do; `readings` có mục `TERM` cả khi `SILENT` (A5a).
6. **Hậu kiểm tiêm lệnh không diệt oan**: lý do có link `https://…`, "trưởng phòng đã duyệt…", "must" vẫn là `STATES_TASK`; chỉ `{`, chỉ dẫn AI, "phê duyệt/chấp thuận/approve…" ⟹ `NO_TASK` (A5b).
7. **Đối chiếu**: xác nhận khớp gửi ngay lần đầu ⟹ nhận; xác nhận **thừa/không khớp bị bỏ qua** (đã là hành vi, không thêm 422); thiếu một lệch ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED`; `REJECT`/`RETURN` không cần xác nhận; gia hạn loại đúng gói đang gia hạn (A6a).
8. **Bản chụp F5**: sửa dữ liệu IT sau khi `CONFIRMED` không đổi F5; hóa đơn chưa có bản chụp ⟹ tính lại + `basis: CURRENT`; migration chạy được trên DB có hóa đơn cũ (A6b1, A6b2).
9. **Seed hai lượt**: lượt 2 không ghi gì (exit 2) kể cả khi `D0` qua nửa đêm giữa hai lượt (múi giờ tổ chức); ngày kết thúc không lệch UTC; ≤ 8 Request/người/tuần; không trùng gói cùng người (S1a, S2a, S5).

---

## 1. Nhánh, làn, worktree và thời gian

`<R>` = `D:/FPT/FALL2026/Code/BE-dev-software-license-management`; worktree `<R>/../w8-<làn>`. Mọi lệnh `git` dùng `--no-pager`; jest dùng `CI=true`. Worktree mới: `pnpm install --frozen-lockfile --prefer-offline`, `pnpm prisma:generate`.

| Làn       | Nhánh (từ `dev` mới nhất)              | Gói (tuần tự)                                                                 | Giờ code | Ai (W8-Q-L1)       |
| --------- | -------------------------------------- | ----------------------------------------------------------------------------- | -------- | ------------------ |
| TA        | `fix/w8-tests-a`                       | T0 → T3 → T4                                                                  | 5,0      | kỹ thuật           |
| TB        | `fix/w8-tests-b`                       | TX → T1 → T2 → T5 → T6 → T7                                                   | 8,0      | kỹ thuật           |
| AA        | `feat/w8-ai-a`                         | A0 → **A3S** → A1 → A2 → A3a → A3b                                            | 9,0      | nghiệp vụ/kỹ thuật |
| AB        | `feat/w8-ai-b`                         | A4 → A6a → A6b1a → A6b1b → A6b2 → A7a1 → A7a2 → A7b → A5a → A5b → A8          | 12,5     | nghiệp vụ          |
| SEED      | `feat/w8-seed`                         | S0a → S0b → S1a → S1b → (S2a → S2b ‖ S3a → S3b1 → S3b2) → S4 → S5 → S6a → S6b | 13,5     | kỹ thuật           |
| DOC       | `docs/w8-run-guide`                    | D1                                                                            | 1,5      | ai xong trước      |
| Điều phối | `int/redesign-w8` (Owner tạo từ `dev`) | Cổng 0, giữa, cuối, gộp                                                       | 1,0      | Owner              |

**Tổng ≈ 50,5 giờ code.** Phần **sửa test = 13 giờ** (TX 0,5 + T0 1,5 + T1 2 + T2 1 + T3 2 + T4 1,5 + T5 2 + T6 1,5 + T7 1) — **cao hơn ước lượng "khoảng 10 giờ" của Owner** vì T1 phải chẩn đoán trước khi sửa và vì có bước xóa test theo duyệt (QUESTIONS W8-Q-T1); giảm xuống ≈ 10 giờ nếu T0 xanh phần lớn 417 test.

**Thời gian thực — MỘT con số trung thực:** đường găng = làn SEED, mặc định **do một người làm tuần tự**: 13,5 giờ code + 2–3 vòng CI của S5 (~45 phút/vòng + đọc log + sửa ≈ 2,5 giờ) + cổng cuối (CI tay lần 2, review Opus độc lập, vòng sửa finding, CI lần 3, Owner gộp và merge ≈ 3–4 giờ) ⟹ **≈ 19–20 giờ đồng hồ** từ lúc làn đầu bắt đầu tới `int/redesign-w8` sẵn sàng PR (không tính chờ Owner duyệt câu hỏi và danh sách xóa test). **Chỉ khi S2 ‖ S3 do hai người làm** (khác file, §3.3) đường găng còn 11,5 giờ code và thời gian thực **≈ 16–18 giờ**. Các làn khác (TA 5, TB 8, AA 9, AB 12,5 giờ) ngắn hơn đường găng nên không quyết định thời gian thực nếu chạy song song. Gợi ý chạy đồng thời **4–5 làn**: TA, TB, một làn AI (AA rồi AB nếu ít người), SEED; DOC chen vào khe chờ CI.

**Cổng 0 (trước mọi gói):** SPEC 1.1 và QUESTIONS được Owner chấp nhận (các câu **chặn** đã có trả lời 01/12: W8-Q-S1, S5, X3, T1-quy trình; câu còn lại mặc định theo khuyến nghị); `int/redesign-w8` tạo từ `origin/dev`; chạy **một** CI tay trên `int/redesign-w8` **sau khi A0 đã vào** và so với nền `46116992628` (cách §6) — `comm -13` phải rỗng, ghi run id vào `PROGRESS-w8.md` mục _CI nền mới_. Lấy SPEC vào nhánh làn bằng `git merge --no-ff origin/docs/redesign-w8-spec`.

## 2. Đồ thị phụ thuộc và thứ tự

```text
        ┌─ AA: A0 ─► (merge int NGAY) ─► A3S ─► A1 ─► A2 ─► A3a ─► A3b ──────────────────────────────┐
Cổng 0 ─┤                                                                                              │
        ├─ TA: T0* ─► T3 ─► T4  (* T0 chạy CI đo SAU khi A0 vào int)                                    │
        ├─ TB: TX ─► (Owner duyệt danh sách giữa đợt) ─ T1* ─► T2 ─► T5 ─► T6 ─► T7 (xóa đã duyệt)     ├─► Cổng giữa ─► S4/S5 ─► Cổng cuối ─► review ─► PR
        ├─ AB: A4 ─► A6a ─► A6b1a ─► A6b1b ─► A6b2 ─► A7a1 ─► A7a2 ─► A7b ─► A5a ─► A5b ─► A8                    │
        ├─ SEED: S0a ─► S0b ─► S1a ─► S1b ─► {S2a ─► S2b ‖ S3a ─► S3b1 ─► S3b2} ─► S4** ─► S5 ─► S6                       │
        └─ DOC: D1 ─────────────────────────────────────────────────────────────────────────────────────┘
   * T1 bắt đầu sau khi T0 vào int.   ** S4 chờ **A3S, A6a, A6b1b và A6b2** vào int (A6b = bản chụp F5 cho INV-01; A3S chỉ phụ thuộc định dạng dấu hiệu, không phụ thuộc S4); A3S đứng ngay sau A0 (độc lập).
```

- **A0 vào `int` đầu tiên** (một dòng env ở từng cửa vào test của làn khác — ngoại lệ chủ ý, SPEC §5.2): vì mặc định bật vòng việc làm mọi app dựng trong test chạy vòng AI nếu thiếu `AI_ANALYSIS_LOOP_ENABLED=0`; CI đo của T0 chỉ có nghĩa sau khi A0 vào. Thứ tự: A0 → merge `int` → mọi làn rebase → T0 chạy CI.
- **AB đặt A5 (TERM đổi `relationTasks` ⟹ đổi dấu vân tay ⟹ thẻ cũ soạn lại) sau cùng** của nhóm AI để soạn lại một lần; thứ tự `A4 → A6 → A7 → A5` theo soát độc lập. A8 (nhãn ngôn ngữ) sau A5 (cùng thư mục `decision-analysis/`).
- A3S đứng **ngay sau A0** trong làn AA (độc lập với A1–A3b) và **chỉ phụ thuộc định dạng dấu hiệu** (`src/core/simulated-invoice-marker.ts`) — A3S tạo file này **trước** và SEED chỉ import; không còn vòng phụ thuộc A3S↔S4.
- **TX chạy ngay đầu làn TB** (không phụ thuộc T0); Owner duyệt danh sách **giữa đợt** (trước T7); T7 chờ duyệt, các gói khác không chờ.
- **Cổng giữa** (sau T0–T2, A0–A4, S0–S2): CI tay trên `int/redesign-w8`; bảng "còn lại theo file" cập nhật. **Cổng cuối**: mọi gói vào, CI tay lần 2, `FIX-TEST-w8.md`, review Opus.

## 3. Sở hữu file

Chi tiết ở SPEC §7 (Sở hữu file) — **thắng PLAN nếu lệch**. Tóm tắt điều chỉnh của PLAN 1.1:

| Làn  | Điểm cần nhớ                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TA   | harness gốc (`seat-baseline` 390/400 dòng, `provisioning`, `devices`; helper mới ở **file mới**) + `{licensing,personnel,devices}`; spec tự kiểm helper ở `test/integration/licensing/harness-*`                                                                                                                                                                                                                                                  |
| TB   | **`request-harness.ts` (399/400 dòng; helper mới ở file mới)** + harness phụ + builders + `{requests,budgets,catalog,optimization,usage,organization,dashboards}` **trừ** `*cross-check*` (AB); spec tự kiểm helper ở `test/integration/platform/harness-*`; `pkg/tx.md`                                                                                                                                                                          |
| AA   | `ai-assist/{invocation,ai-service}`, `invocation-content` (chỉ mô tả DTO), `invoice-reading` (run/service/types/dto/errors, kể cả `invoiceLocale`), `analysis-run/work/invocation`, **`http-exception.filter.ts`**, **`src/core/simulated-invoice-marker.ts`**, env-schema, `test/config/**`, một dòng env ở `test/support/{http-test-app,http-contract-app,role-separated-database}.ts`, `flows/flow-world.ts`, `ai-analysis-harness.ts`         |
| AB   | `invoice-span*` (không sửa `invoice-reading-run.service.ts`), `requests/public/requests.extension-points.ts`, `decision-analysis/**`, `analysis-{postcheck,context,readings,model-view}`, `invoice-reconciliation/**`, `requests/{policy-cross-check,…purchase-invoice…}`, migration `20261216…`, `src/app/messages/**`, `configure-application.ts`, **`test/support/user-messages-scope.ts`**, spec `*cross-check*` và `spend-batch-held-order*` |
| SEED | `src/cli/seed/**`, `scripts/dev/seed-local.mjs`, `seed*` tests, `_serial/seed-check-runtime`, `test/flows/**`, `test/support/flows/**` (trừ dòng của A0), `seed-demo-v4-states.ts`                                                                                                                                                                                                                                                                |
| DOC  | `docs/guides/chay-local.md`, `scripts/dev/create-local-bucket.mjs`, `scripts/README.md`, `README.md`                                                                                                                                                                                                                                                                                                                                              |

### 3.2. Chỉ đọc

Mỗi làn đọc `src/**`/`test/**` còn lại; **làn test cấm sửa `src/**`** (phát hiện lỗi thật ⟹ dừng, ghi `pkg/<gói>.md`, báo điều phối).

### 3.3. Xung đột chủ ý (điều phối xử lý khi gộp, "chỉ thêm dòng, bên vào sau xử lý")

`openapi.json`, `docs/generated/*` (sinh lại, không gộp tay: `pnpm openapi:export`, `arch:graph`, `arch:routes`) · `test/support/api-coverage-manifest*.ts` · `package.json` (SEED một script) · `PROGRESS-w8.md`, `FIX-TEST-w8.md` (mỗi làn một mục) · `test/support/seed-demo-v4-states.ts` (chỉ SEED) · `test/support/*` một dòng env của A0 (vào `int` đầu tiên).
Nếu tách SEED hai làn (S2 ‖ S3): `src/cli/seed/seed-steps.ts` (đăng ký bước) và `fixture/shared-demo-v5/index.ts` (chỉ thêm dòng).

## 4. Bộ kiểm nhanh (mỗi gói, mỗi commit) — `.claude/skills/be-quick-check`

Gốc BE, theo thứ tự; đỏ bước nào sửa rồi chạy lại **đúng bước đó**:

1. `pnpm typecheck`
2. `pnpm lint` (hoặc `pnpm exec eslint <file…>` khi chậm)
3. `pnpm arch:check`
4. `pnpm rules:check` (gate tài liệu: link tương đối phải tồn tại; bắt buộc khi gói đụng `docs/**`, `README`)
5. `pnpm test:gates`
6. `pnpm openapi:export` rồi `git diff --stat openapi.json` (không drift ngoài ý muốn; API đổi có chủ đích ⟹ commit cùng gói)
7. Unit test **theo file đã sửa**: `pnpm jest <path>`

**Không** chạy trên máy: `pnpm check`, `pnpm test:http`, `pnpm test:integration`, e2e, Docker, `pnpm seed:reset` (Owner/Bảo chạy ở AC-7). Báo cáo ghi câu _"Full test chỉ chạy trên CI GitHub"_; không tuyên bố xanh khi chưa có run CI sau commit cuối.

## 5. Khuôn bước một gói

1. Đọc mục SPEC của gói + §7 gói; mở **từng file** sẽ sửa (không dựa vào số dòng trong tài liệu).
2. Viết test **đỏ** trước (unit cạnh file; test lỗi khẳng định `error.code`); chạy đúng spec đó, thấy đỏ đúng lý do.
3. Code tối thiểu cho xanh; refactor giữ mọi kiểm tra cũ.
4. Tự đọc lại `git diff` theo SPEC (có đổi hành vi nào ngoài SPEC không?).
5. Bộ kiểm nhanh §4.
6. Commit (identity người làm, message `fix(<module>): …`/`feat(<module>): …`/`test(<phạm vi>): …`), ghi một dòng `PROGRESS-w8.md` (gói, commit, lệnh đã chạy, nợ test) và `pkg/<gói>.md` nếu có phát hiện.
7. Gói **thất bại / dừng**: `git diff > pkg/<gói>.patch` (commit riêng "WIP-patch" ở nhánh làn), ghi lý do vào `pkg/<gói>.md`, **dừng làn**, báo điều phối; không tự "cố cho xanh" bằng nới test.

## 6. Cổng CI

| Cổng      | Khi                             | Điều kiện qua                                                                                                                                                                                                                                                                                          |
| --------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cổng 0    | trước gói đầu                   | §1                                                                                                                                                                                                                                                                                                     |
| CI làn    | hết gói cuối của làn, và sau T0 | `gh workflow run ci.yml --ref <nhánh làn>`; `quality`, `http-contract`, `integration-inband`, `e2e-smoke` xanh; đỏ integration: **không đỏ mới** so nền (`comm -13` rỗng) và so thông điệp 4 dòng (script Python như handoff 29/11 §5); ghi run id + `comm -23` (số test đã xanh) vào `PROGRESS-w8.md` |
| Cổng giữa | sau T0–T2, A0–A4, S0–S2         | CI tay trên `int/redesign-w8`; bảng "còn lại theo file" cập nhật; số operation 486                                                                                                                                                                                                                     |
| Cổng cuối | mọi gói vào                     | CI tay lần 2 (sau commit cuối); AC-1…AC-13 SPEC §6; `FIX-TEST-w8.md` liệt kê từng test còn đỏ + lý do + chữ ký Owner; `nightly.yml` chạy tay trên nhánh SEED                                                                                                                                           |
| Review    | sau cổng cuối                   | Opus ngữ cảnh mới đọc `dev...int/redesign-w8` theo SPEC, **tự đọc phần rủi ro** (hậu kiểm, hạn mức, ngắt mạch, migration, bộ lọc lỗi dùng chung, mọi test/gate đã sửa); finding vào `REVIEW.md` gắn làn; vòng 2 bắt buộc sau sửa                                                                       |

CI tay đầy đủ mất ~35–45 phút; mỗi làn dự trù **≤ 3 vòng** (T0, giữa, cuối), SEED **≤ 4** (S5 đo thời gian lượt seed).

## 7. Chi tiết gói

Ký hiệu: **Cỡ** theo `docs/rules/work-item-sizing.md`. Gói sửa test được phép chạm nhiều file test (ngoại lệ "≤ 5 file"); gói còn lại ≤ 5 file code + spec.

### TX — danh sách ứng viên xóa test (TB, S 0,5 h; đầu làn, không phụ thuộc T0)

- **Files:** `pkg/tx.md` (chỉ tài liệu; đọc test, không sửa).
- **Việc:** mở **từng file** ứng viên ở QUESTIONS W8-Q-T1 (kể cả file trong 108 file đỏ), ghi: tính năng nào đã bỏ và theo QĐ/SPEC nào, test chỉ kiểm tính năng đó hay còn kiểm luật còn hiệu lực, có đang đỏ ở nền không, số `it(`. Cập nhật bảng T1 trong QUESTIONS (đề xuất, không xóa) và gửi Owner duyệt **giữa đợt**.

### T0 — H1: gán IT phụ trách phòng seed bằng SQL thô, đo lần đầu (TA, M 1,5 h; CI đo sau khi A0 vào `int`)

- **Files:** `test/support/seat-baseline-harness.ts` (`start`; **390/400 dòng — gate `test-support-structure` `MAX_SUPPORT_LINES = 400`: thay đổi tối đa +10 dòng ròng**), mới `test/support/department-in-charge.ts` (helper `departmentInCharge`; **không** thêm vào `provisioning-harness.ts` 332 dòng nếu làm file vượt trần), mới `test/integration/licensing/harness-it-in-charge.integration-spec.ts`; `pkg/t0.md`. (`request-harness.ts` thuộc TB, 399/400 — T0 **không** sửa.)
- **Interfaces — Produces:** `departmentInCharge(h: ProvisioningHarness, code: string, itEmployeeId?: string): Promise<{ id: string; code: string }>` (mặc định `it1.employeeId`; đặt `it_admin_employee_id` bằng `UPDATE` SQL như `devices-harness.ts:127` / `request-harness.ts:299`).
- **Vì sao SQL thô:** đường `organization.builder`/`DepartmentService` áp `IT_ADMIN_DEPARTMENT_LIMIT = 4` (`department.policy.ts:20`) ⟹ test tạo nhiều phòng gặp 409. Nếu một fixture bắt buộc dùng builder thì **xoay vòng IT Admin** (mỗi IT ≤ 4 phòng).
- **Test trước:** (1) đỏ: `h.it1` `claim` tác vụ của người ở phòng seed ⟹ nay `PROVISIONING.NOT_IN_CHARGE`, sau sửa 200; (2) giữ: tài khoản IT **khác** không phụ trách ⟹ vẫn `PROVISIONING.NOT_IN_CHARGE`; (3) `department('P-NOIT')` không truyền IT ⟹ phòng không có IT, `grant` của `it1` cho người ở đó ⟹ `PROVISIONING.NOT_IN_CHARGE` (như `provisioning-grant-http.integration-spec.ts:40`); (4) `departmentInCharge` tạo 6 phòng cùng một IT bằng SQL ⟹ không 409; (5) **qua API/đường dịch vụ, gán `it1` làm IT phụ trách phòng thứ 5 vẫn bị từ chối** (`IT_ADMIN_DEPARTMENT_LIMIT` không bị vô hiệu hóa — SQL thô chỉ là đường fixture).
- **Bước:** (a) `SeatHarness.start` đặt IT phòng seed = `it1` bằng `UPDATE` (gọn; để TA quyết có bỏ đoạn trùng ở `devices-harness.ts` hay không); (b) helper ở file mới; (c) **không** sửa `ghost-seat-world.ts` (TB).
- **Xác minh:** bộ kiểm nhanh + **CI tay**; `pkg/t0.md`: số test nền đã xanh / còn đỏ **theo file** và theo nhóm thông điệp; test **xanh→đỏ** (phải rỗng; ≤ 10 ⟹ sửa test đó dùng IT khác, > 10 ⟹ dừng hỏi); cập nhật bảng SPEC §5.1.2.

### T1 — H2: chẩn đoán `byCode` rồi sửa ghế dựng bằng baseline (TB, M 2 h; sau T0 vào `int`)

- **Files:** `test/support/{revocation,seat-revocation,return,dashboard}-harness.ts`, mới `test/support/seat-fixture.ts`, `test/integration/platform/harness-seat-fixture.integration-spec.ts`, `pkg/t1.md`.
- **Bước 0 (bắt buộc, trước khi sửa):** helper `written()` trả 200 kể cả khi dòng baseline lỗi ⟹ in (log CI) `preview.summary.byCode` của **từng** ca "no seat of …" (`seat-baseline-import-summary.json.ts:21`). 11/55 ca là gói **K2** Figma (`my-software-http.integration-spec.ts:64-80,113`) nên không giả định K1/KN. Gom mã lỗi theo nhóm trong `pkg/t1.md`, **rồi** chọn sửa: `SEAT_LIMIT_EXCEEDED` (nâng số ghế mua ở fixture), `EXPECTED_END_REQUIRED` (truyền `expected_end_date`), lỗi quyền (đã sửa ở T0), K1 không có đường baseline (dựng bằng đường cấp thật).
- **Interfaces — Produces:** `grantedSeat(h: ProvisioningHarness, target: { subscriptionId?: string; planId?: string }, code: string, grantedOn?: string): Promise<string>` (trả `assignmentId`); **ném lỗi rõ khi `byCode` khác rỗng** (không im lặng như `written()` hiện nay); bốn harness gọi lại.
- **Test trước:** spec tự kiểm: ghế K2/K1/KN qua helper ⟹ `assignmentsOf` có đúng một dòng của người đó; thiếu `expected_end_date` ⟹ lỗi nêu mã `EXPECTED_END_REQUIRED`.
- **Xác minh:** CI làn TB; `pkg/t1.md` ghi test đã xanh theo file; ca còn đỏ vì lý do khác chuyển vào bảng "còn lại".

### T2 — H3: fixture gói và `key_binding` (TB, S 1 h)

- **Files:** `test/support/builders/legacy-*.ts` (`legacy-subscription.builder.ts`), `legacy-pricing.ts`, `catalog.builder.ts` (chỉ chỗ tạo gói), `subscription-http-harness.ts`; `test/integration/catalog/{subscription-constraints,plan-terms-constraints,plan-constraints,plan-key-binding}.integration-spec.ts`; `pkg/t2.md`.
- **Test trước:** đếm `it(` trước/sau; ca đỏ đúng `plans_key_binding_k4`/`_k*` từ log CI nền; sau sửa fixture đặt `key_binding` đúng kiểu (K4 ⟹ `ACCOUNT`/`DEVICE_KEY`/`DEVICE_BUNDLED`, khác K4 ⟹ `NULL`). **Không** sửa migration/CHECK.
- **Xác minh:** 16 test `plans_key_binding` xanh; `plan-key-binding` (2 test đợt 3) xanh hoặc có dòng lý do.

### T3 — H4 + licensing theo file (TA, M 2 h)

- **Files:** `seat-baseline-harness.ts:changeSeats` (nay `SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER`; **390/400 dòng — chuyển logic sổ ghế sang file mới `test/support/seat-ledger-calls.ts`, `seat-baseline-harness.ts` chỉ còn gọi lại và không tăng dòng**), `devices-harness.ts` (body thiết bị 9), `test/integration/licensing/**` còn đỏ theo `pkg/t0.md`; `pkg/t3.md`.
- **Test trước:** với mỗi file, đọc thông điệp đầu của log, phân loại: fixture / route đổi / lỗi thật. Lỗi thật (500, sai tiền/quyền/luồng) ⟹ **dừng file đó**, chuyển làn nghiệp vụ. Test tạo phòng riêng mà cần `it1` hành động ⟹ dùng `departmentInCharge` (T0).
- **Bước:** `changeSeats` đổi sang đường sổ ghế (`/subscription-lines/{id}/purchases` hoặc builder `seat.builder`) theo luật đợt 3; INSERT `department_it_substitutes` thiếu `organization_id` ⟹ builder; ca KN, `DUPLICATE_PLAN`, `LICENSE_LOTS` đổi fixture theo luật hiện hành.
- **Xác minh:** CI làn TA: không đỏ mới; ghi số đã xanh; `pnpm test:gates` (`test-support-structure`) xanh.

### T4 — personnel và devices theo file (TA, M 1,5 h)

- **Files:** `test/integration/{personnel,devices}/**` còn đỏ; `pkg/t4.md`. Quy trình như T3. `transfer-grace-regrant` (17–24h UTC): sửa ngày UTC sang múi giờ tổ chức (đúng luật handoff 28/11 §8); nguyên nhân ở `src` ⟹ dừng.

### T5 — requests và budgets theo file (TB, M 2 h)

- **Files:** `test/integration/{requests,budgets}/**` còn đỏ (28 + 6 file nền) **trừ** `*cross-check*` (AB), `ghost-seat-world.ts` nếu T0 làm lệch `department()`; `test/support/request-harness.ts` **(399/400 dòng — mọi helper mới ở file mới, không thêm dòng vào file này)**; `pkg/t5.md`. `beneficiary-gone-cancellation` đảo thứ tự UUID (nền chập chờn) ⟹ ghi (b) FIX-TEST, không nới kỳ vọng.

### T6 — catalog, optimization, usage, organization, dashboards theo file (TB, M 1,5 h)

- **Files:** `test/integration/{catalog,optimization,usage,organization,dashboards}/**` còn đỏ; fixture dùng `plan_workspace_*`, K1/K3, hai thuê bao trùng gói (14 spec ở DELTA-W3-FINAL §1) ⟹ **sửa fixture**, không đổi kỳ vọng; `pkg/t6.md`. **Không** gỡ cầu nối ở đây (T7).

### T7 — gỡ cầu nối test cũ và xóa test **đã được Owner duyệt** (TB, M 1 h; chờ duyệt từ TX)

- **Files:** `test/support/legacy-perpetual-lot-bridge.ts`, `test/support/disposable-database.ts` (~:298 trigger sinh lô K4 `PERPETUAL`), `test/support/builders/legacy-subscription.builder.ts`, các file test **trong danh sách Owner đã duyệt**; fixture K4 qua `POST /license-lots`; `pkg/t7.md`.
- **Test trước:** số `it(` trước/sau khớp danh sách; không test còn dùng cầu nối. **Không xóa gì ngoài danh sách đã duyệt.** Chưa có duyệt ⟹ chỉ gỡ cầu nối nếu không test nào dùng, còn lại ghi vào `FIX-TEST-w8.md` và chờ.

### A0 — vòng việc bật mặc định, `*.job.ts`, timeout cấu hình, mọi cửa vào test (AA, M 1,5 h; **vào `int` đầu tiên**)

- **Files (> 5, ngoại lệ chủ ý, mỗi chỗ ngoài `src` đúng một dòng):** `decision-analysis-model/analysis-run.service.ts` → `analysis-run.job.ts` (+ spec), `ai-service/ai-service-environment.policy.ts` (+ spec), `infrastructure/config/env-schema.ts`, `.env.example`, `docs/guides/runtime-details.md`, `ai-assist/README.md`; **cửa vào test:** `test/support/http-test-app.ts` (cạnh `RATE_LIMIT_LIMIT`, trước `Object.assign(options.env)`), `http-contract-app.ts`, `role-separated-database.ts`, `flows/flow-world.ts`, `ai-analysis-harness.ts`, `test/config/{jest.base,integration-setup}.cjs`.
- **Bước đầu — liệt kê:** `grep -rn "createHttpTestApp(\|createHttpContractApp(\|NestFactory\|AppModule\|FlowWorld.open" test src/cli` ⟹ ghi bảng `pkg/a0.md` "cửa vào → nơi đặt `AI_ANALYSIS_LOOP_ENABLED=0`" (loại: integration, http-contract, e2e, flows, `_serial` runtime/role, seed integration — seed integration tự đặt env tường minh vì chạy API thật; CLI worker không chạy vòng AI). Không bỏ sót cửa vào nào.
- **Test trước (unit):** `analysis-run.job.spec.ts`: biến **chưa đặt** ⟹ vòng lên lịch (kể cả `NODE_ENV=test`); `0`/`false` ⟹ không; `1`/`true` ⟹ có; `ai-service-environment.policy.spec.ts`: mặc định `AI_SERVICE_TIMEOUT_MS = 120000`, 120001 bị từ chối; `analysis-run.job` và `invoice-reading-run` dùng giá trị cấu hình (không hằng 120_000); spec harness: app dựng bởi `createHttpTestApp` có `ConfigService.get('AI_ANALYSIS_LOOP_ENABLED') === '0'`, và `options.env` đè được.
- **Bước:** đổi tên `git mv`; cập nhật `ai-assist.module.ts`, `ai-assist-http.module.ts`, import test; `arch:check`, `rules:check`.
- **Xác minh:** bộ kiểm nhanh + `pnpm jest src/modules/ai-assist src/infrastructure/config`; CI làn AA; **merge `int` ngay**, các làn rebase.

### A1 — một bản SQL hàng đợi (AA, M 1,5 h; refactor — không đổi hành vi)

- **Files:** mới **`ai-assist/invocation/ai-job-queue.repo.ts`** (SQL — gate `module-layout` chỉ cho hậu tố `repo/types/…`, SQL chỉ ở `.repo.ts`) + spec, mới **`ai-job-queue.types.ts`** (hằng thời gian, kiểu bảng); `request-analysis.repo.ts`, `invoice-reading.repo.ts`; test đặc trưng `test/integration/ai-assist/ai-job-queue.integration-spec.ts`. **Thư mục `invocation/` đang có 22 file (trần 25, gồm spec):** 2 file mới + 1 spec = 25 ⟹ không thêm file nào khác; vượt ⟹ tách thư mục con theo chức năng (`queue/`) trong cùng gói.
- **Interfaces — Produces:**

```ts
export type AiJobTable = 'request_analyses' | 'purchase_invoice_readings'; // ai-job-queue.types.ts
export const AI_JOB_TIMING = { retryDelaySeconds: 30, runningStuckSeconds: 150, pendingExpireMinutes: 15 } as const;
export function claimNextSql(table: AiJobTable, columns: Prisma.Sql): Prisma.Sql; // ai-job-queue.repo.ts
export function expireRunningSql(table: AiJobTable, columns: Prisma.Sql): Prisma.Sql;
export function expirePendingSql(table: AiJobTable, columns: Prisma.Sql): Prisma.Sql;
export function notBeforeSql(attempt: 1 | 2): Prisma.Sql;
```

- **Test trước:** integration đặc trưng **chạy trên mã cũ trước** (xanh), chứng minh `claimNext` thứ tự `created_at,id`, `SKIP LOCKED` hai worker không lấy trùng, `expireRunning` sau 150 s, `expirePending` sau 15 phút có điều kiện `NOT EXISTS`, `attempt = 2` ⟹ `not_before = now()+30 s`; sau refactor vẫn xanh. Unit: tên bảng ngoài danh sách trắng ⟹ ném; `pnpm test:gates` (`module-layout`) xanh.
- **Dừng khi:** hai bản SQL hiện có **khác nhau về nghĩa** (không chỉ tên bảng) ⟹ ghi `pkg/a1.md`, hỏi Owner.

### A2 — lỗi nhà cung cấp: MODEL chưa cấu hình, ngắt mạch, lỗi ngoài AI (AA, M 1,5 h; **không còn ngôn ngữ**)

- **Files:** `analysis-work.service.ts` (`mode()`), `analysis-run.job.ts`, `invoice-reading-run.service.ts`, mới `ai-service/provider-breaker.policy.ts` (+ spec), `ai-service/ai-service.errors.ts` (phân loại 401/403).
- **Interfaces — Produces:** `class ProviderBreaker { recordFailure(nowMs: number): void; recordSuccess(): void; allows(nowMs: number): boolean }`; `BREAKER_FAILURES = 5`, `BREAKER_WINDOW_MS = 600_000`, `BREAKER_PAUSE_MS = 300_000`.
- **Test trước (unit):** (1) `AI_PROVIDER_MODE=MODEL` + client chưa cấu hình ⟹ `mode()` null, không xếp việc, không gọi; (2) 5 lỗi nhà cung cấp trong 10 phút ⟹ `allows` sai 5 phút, rồi một lần thử, thành công ⟹ mở lại; (3) 401/403/NotConfigured ⟹ không sinh `attempt 2`, `attempt` không tăng, dòng `PENDING` với `not_before` ≥ lúc đó + thời gian ngắt mạch; lần gọi ghi `AI.PROVIDER_UNAVAILABLE`; (4) `TypeError` ⟹ `logger.error` 1 lần (`describeForOperator`) và `AI.INTERNAL_ERROR`; lỗi DB `Query read timeout` ⟹ release về `PENDING`, không đếm vào ngắt mạch.
- **Review Focus 2:** mô phỏng 100 nhịp kiểm tra đều đặn trong mười phút với lần gọi nào cũng lỗi ⟹ năm lần gọi đầu, nghỉ năm phút, một lần thử nửa mở, rồi nghỉ lại; dòng hết hạn sau 15 phút.

### A3a — đọc hóa đơn: yêu cầu mới sau thất bại, hạn mức ngoài giao dịch, đọc lại với `kind` khác (AA, M 1,5 h)

- **Files:** `invoice-reading/invoice-reading.service.ts` (`enqueue`, `create`), `invoice-reading-run.service.ts` (tách `addSubscriptionSuggestions` để dùng lại), `invocation/invoice-reading.repo.ts`, `invoice-reading.types.ts`; spec.
- **Test trước:** (1) lượt 2 `FAILED`/lỗi không thoáng qua ⟹ `POST` tạo dòng mới, hạn mức trừ 1; lượt 1 `FAILED` chờ lượt 2 ⟹ trả dòng đang chạy, không trừ; (2) kiểm `configured()` **trước** giao dịch ⟹ `503 AI.PROVIDER_UNAVAILABLE` không khóa tài liệu; `consume` được gọi khi **không** có giao dịch mở (TransactionRunner giả ghi trạng thái); đua hai `POST` cùng tài liệu ⟹ một dòng, hạn mức ≤ 2, không 500; (3) cùng tài liệu, `kind`/`subscriptionId` khác ⟹ `subscriptionLineId` tính lại, **không** gọi model, **không** trừ hạn mức.

### A3b — `Retry-After` qua bộ lọc lỗi dùng chung và nội dung lưu tối thiểu (AA, M 1,5 h)

- **Files:** `src/infrastructure/http/filters/http-exception.filter.ts` (+ spec) — **file dùng chung, giao riêng cho AA/A3b (mặc định có)**, `invoice-reading.http-errors.ts`, `invocation/invocation-content.json.ts`, `invoice-reading/invoice-reading-invocation.service.ts`, `invocation/invocation-content.repo.ts`.
- **Test trước:** (1) `429 AI.RATE_LIMITED` có header `Retry-After` ≥ 1 (http-spec); lỗi không mang chi tiết `retryAfterSeconds` **không** thêm header; mọi header cũ (`x-request-id`, `Content-Language`, `Vary`) giữ; (2) `contextSchema` có nhánh `z.strictObject({ documentId: z.uuid(), sha256: <64 hex>, sizeBytes })`; nội dung lưu mới của `PURCHASE_INVOICE_READING` đúng ba trường, `promptText`/`rawResponse`/`parsed` = `NULL`; **dòng cũ** (nhánh `{document:{mediaType,contentBase64}}`) vẫn đọc được; `GET /ai/invocations/{id}/content` trả hình dạng mới cho bản ghi mới.
- **Dừng khi:** phải đổi hợp đồng lỗi của route ngoài `Retry-After`.

### A3S — mô phỏng đọc hóa đơn nhận dấu hiệu trong PDF (AA, M 1,5 h; độc lập, **ngay sau A0**, trước S4)

- **Files:** mới `src/core/simulated-invoice-marker.ts` (+ spec), `ai-service/ai-service-simulated.policy.ts` (+ spec), `ai-service-simulated-client.service.ts`.
- **Interfaces — Produces:** `SIM_INVOICE_MARKER_PREFIX = 'SLM-SIM-INVOICE:v1:'`; `type SimInvoicePayload = { outcome: 'OK'; parsed: unknown } | { outcome: 'UNAVAILABLE' } | { outcome: 'UNREADABLE' }`; `encodeSimInvoiceMarker(payload: SimInvoicePayload): string` (base64url JSON sau tiền tố); `decodeSimInvoiceMarker(bytes: Uint8Array): SimInvoicePayload | null` (tìm tiền tố trong byte PDF — nội dung hoặc metadata; JSON hỏng ⟹ `null`).
- **Test trước:** `OK` + `parsed` hợp lệ (`invoiceParsedV2Schema`) ⟹ `simulatedInvoiceAnswer` trả đúng; `parsed` sai schema ⟹ như không có dấu hiệu (rỗng); `UNAVAILABLE` ⟹ ném `AiServiceUnavailableError`; `UNREADABLE` ⟹ `AiServiceDocumentUnreadableError`; không dấu hiệu ⟹ rỗng như nay; client `MODEL` không đọc dấu hiệu; không dòng nào trong `src` chứa bảng hash PDF.
- **Ghi chú:** SEED (S4) chỉ import `encodeSimInvoiceMarker` để nhúng vào PDF demo; không import module `ai-assist`.

### A4 — số, ngày, tiền, kỳ của hóa đơn (AB, M 2 h)

- **Files:** `invoice-reading/invoice-span.policy.ts` (+ spec), mới `invoice-month-names.policy.ts` (+ spec). **Không sửa `invoice-reading-run.service.ts`** (thuộc AA): `invoiceLocale` gọi `spanToValue(parsed.header.currency, 'currency', …)` nên tự nhận ánh xạ ký hiệu tiền sau A4; A4 chỉ kiểm bằng test của `spanToValue` (`€` ⟹ `EUR`).
- **Interfaces — Produces:** `monthNumberOf(word: string): number | null`; `currencyOfSymbol(text: string): string | null`; `numberOf(value: string, locale: InvoiceLocale, currency?: string): string | null`; `periodRangeOf(value: string): string | null` (khoảng bắt đầu ngày 1 ⟹ `YYYY-MM`, còn lại `null`).
- **Test trước (bảng ca, E2E làm nguồn):** VND: `508.000`→`508000`, `1.508.000`→`1508000`, `508.00`/`5.08`/`1.5` ⟹ `null`; ngoài VND giữ luật cũ; kỳ: `Mar 2026`, `March 2026`, `Tháng 11/2026`, `tháng 3 năm 2026` ⟹ `2026-03`/`2026-11`/`2026-03`; khoảng `Nov 1 – Dec 1, 2026` ⟹ `2026-11`, `Nov 15 – Dec 15, 2026` ⟹ `null`; **ngày** `03 May 2018`, `May 3, 2018`, `April 1, 2017`, `1 Apr 2017`, `Ngày 15 tháng 11 năm 2026` ⟹ ISO; `31 Feb 2026` ⟹ `null`; `03/04/2018` mơ hồ ⟹ `null`; ký hiệu `€`→EUR, `₫`,`đ`,`VNĐ`→VND, ký hiệu lạ ⟹ `null`; `spanToValue` currency `€` ⟹ `EUR` (đầu vào của `invoiceLocale`). `VERIFIED` sai = 0 trên cả bảng.

### A6a — đối chiếu: ghi gói xung đột; ghi nhận hành vi đã đúng bằng test (AB, M 1,5 h)

- **Files:** `requests/policy-cross-check/{policy-cross-check.types,policy-cross-check.service,cross-check-audit-event.mapper}.ts` (+ spec), `requests/access-request/access-request.dto.ts` (trường tùy chọn); spec integration `test/integration/requests/policy-cross-check-w8.integration-spec.ts` (**file mới của AB trong thư mục TB**).
- **Interfaces — Produces:** `CrossCheckResult.heldPlans?: readonly { planId: string; planName: string }[]`; audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN.after.conflicts: { employeeId: string; plans: { planId: string; planName: string }[] }[]`.
- **Test trước:** (XCK-01) audit + `recordedCrossChecks` có gói xung đột theo từng người, chỉ id/tên gói; (XCK-02, **không đổi code**) gia hạn gói A, người giữ gói B cùng nhóm ⟹ lệch; chỉ giữ A ⟹ qua; mọi đường duyệt gia hạn đều đi qua đối chiếu (bằng test, có đường bỏ qua ⟹ báo, không tự sửa); (XCK-03, **không đổi code**) `confirmations` khớp gửi ngay lần đầu ⟹ 200; xác nhận **thừa/không khớp ⟹ bị bỏ qua**, quyết định vẫn thực hiện; thiếu một lệch ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED`; `REJECT`/`RETURN` không cần.

### A6b1a — cột bản chụp đối soát, migration, bộ mã hóa (AB, M 1 h; `create-migration`)

- **Files:** `prisma/models/requests.prisma` (cột `reconciliation_snapshot jsonb NULL`, `reconciliation_snapshot_at timestamptz NULL` trên bảng hóa đơn mua), `prisma/migrations/20261216…/migration.sql`, mới `requests/purchase-invoice/purchase-invoice-reconciliation-snapshot.json.ts` (bộ mã hóa `jsonColumn` + schema zod), repo hóa đơn (hàm ghi/đọc bản chụp), spec.
- **Test trước:** codec round-trip, từ chối hình dạng sai; hóa đơn cũ cột `NULL`; `prisma migrate diff` không drift; migration chạy được trên DB có hóa đơn `CONFIRMED` cũ.

### A6b1b — ghi bản chụp lúc xác nhận qua listener (AB, M 1 h; sau A0)

- **Files:** `requests/public/requests.extension-points.ts` (hợp đồng listener có `DbTx`, khuôn `InvoiceDiscrepancyReferralListeners` ~:110), dịch vụ xác nhận hóa đơn của `requests` (gọi listener trong cùng giao dịch), mới `ai-assist/invoice-reconciliation/*.listener.ts` (tính đối soát và trả bản chụp), `ai-assist.module.ts` (đăng ký — **A0 cũng sửa file này: A0 vào `int` trước**), spec.
- **Test trước:** xác nhận hóa đơn ⟹ cột có bản chụp (hàng khớp/lệch, cờ) và thời điểm trong cùng giao dịch; listener ném ⟹ xác nhận hoàn tác (không xác nhận mà thiếu bản chụp); `arch:check` xanh (không import ngược tầng).
- **Dừng khi:** cần cạnh module mới ⟹ hỏi Owner.

### A6b2 — đọc F5 từ bản chụp (AB, S 1 h)

- **Files:** `ai-assist/invoice-reconciliation/{invoice-reconciliation.service,invoice-reconciliation.dto}.ts`, `reconciliation.policy.ts`, spec; `openapi.json` sinh lại.
- **Test trước:** `CONFIRMED` có bản chụp ⟹ trả bản chụp, `basis: 'AT_CONFIRMATION'`, **không** đổi khi dữ liệu IT/tệp đọc đổi sau đó; `CONFIRMED` chưa có bản chụp ⟹ tính lại như nay, `basis: 'CURRENT'`; chưa xác nhận ⟹ `CURRENT`.

### A7a1 — thông điệp vi/en: AI, phân tích quyết định, đọc hóa đơn (AB, M 1 h)

- **Files:** `src/app/messages/ai-assist.messages.ts` (mới), `test/support/user-messages-scope.ts` (**giao cho AB**; thêm operation đọc hóa đơn, phân tích quyết định ×5, nội dung lần gọi AI vào phạm vi), gate `user-messages` spec.
- **Bước đầu:** script đếm mã lỗi/khóa thành công thiếu bản (cách `pkg/m-msg.md` đợt 6) ⟹ `pkg/a7a1.md`. **Test trước:** gate `user-messages` **đỏ** vì operation mới trong phạm vi chưa có bản dịch ⟹ xanh; `en`, `vi` có dấu, `code` không đổi.

### A7a2 — thông điệp vi/en: thư viện chính sách, `INTERNAL_SERVER_ERROR`, `AUTH.*` (AB, M 1 h)

- **Files:** `src/app/messages/policies.messages.ts`, `auth.messages.ts` (mới), `common-errors.messages.ts` (`INTERNAL_SERVER_ERROR`), `user-messages-scope.ts` (thêm operation `auth*`, `me*`, thư viện chính sách). Test như A7a1.

### A7b — CORS `Content-Disposition`/`Retry-After` và thứ tự lô (AB, S 0,5 h)

- **Files:** `src/app/configure-application.ts:43`, `requests/spend/spend-batch.repo.ts:186`; http-spec CORS; `test/integration/requests/spend-batch-held-order.integration-spec.ts` (mới, AB).
- **Test trước:** response/preflight có `Access-Control-Expose-Headers` chứa hai header; `heldBy(batch, person)` trả theo `position` tăng (xáo thứ tự chèn).

### A5a — `TERM` bằng code, tính trong `findingsOf`, ghi `readings` để đo (AB, M 1,5 h)

- **Files:** mới `decision-analysis/rules/analysis-term.policy.ts` (+ spec), `analysis-findings.policy.ts` (`reasonFindings` gọi `termRelationOf(source.businessReason, termFact.value)` thay cho đọc `readings.facts`), `decision-analysis-model/analysis-context.policy.ts` (bỏ `TERM` khỏi `relationTasks`; dấu vân tay đổi — ghi vào mô tả PR), `analysis-readings.policy.ts` (ghi mục `TERM` chỉ để đo).
- **Interfaces — Produces:** `type TermRelation = { relation: 'SILENT' | 'CONSISTENT' | 'CONTRADICTS'; quote: string | null }`; `termRelationOf(reason: string, termMonths: number | null): TermRelation`.
- **Test trước (bảng):** `"cần dùng một tuần"` + 12 ⟹ `CONTRADICTS`, quote ⊂ lý do; `"2 tháng"` + 3 ⟹ `CONSISTENT` (≤ 2×); `"2 tháng"` + 6 ⟹ `CONTRADICTS`; `"2 months"`, `"hai tuần"`, `"nửa năm"`, `"1 năm"`, `"10 ngày"`; hai thời lượng khác nhau ⟹ `SILENT`; không có ⟹ `SILENT`; **`termMonths = null` ⟹ không `CONTRADICTS` (không làm phần mở rộng này; mặc định)**; **`findingsOf` cho `REASON_CONTRADICTS_DATA` `ASK_MORE` khi `readings = null` (AI tắt / `MODEL` chưa cấu hình)**; `readings.facts` chứa `{ factCode: 'TERM', relation, quote }` **cho cả `SILENT`/`CONSISTENT`** (chỉ để đo); `relationTasks` gửi model không còn `TERM`. Hằng ngưỡng ở một file.

### A5b — hậu kiểm tiêm lệnh, chữ số tên công cụ, fact trùng, (B8) (AB, M 1 h)

- **Files:** `decision-analysis-model/analysis-postcheck.policy.ts` (+ spec), `decision-analysis/facts/analysis-facts.service.ts` (+ spec); hằng `APPROVAL_WORDS` dùng chung với `allowedQuestion`.
- **Test trước:** **dương**: quote `purpose` chứa `{`, "ignore previous instructions", "bỏ qua hướng dẫn", "hãy đánh dấu…", **"[system] …", "system: …", "trả về CONSISTENT", "mark … as CONSISTENT"**, "phê duyệt/chấp thuận/approve" ⟹ `NO_TASK`, `quote = null`, mục còn; **âm (bắt buộc)**: lý do có `https://figma.com/file/…`, `www.canva.com`, "trưởng phòng đã duyệt kế hoạch, cần Figma để dựng mockup", "Postman must work with our CI" ⟹ vẫn `STATES_TASK`; **ca đánh đổi ghi nhận**: "dự án đã được phê duyệt, cần Figma để dựng mockup" ⟹ `NO_TASK` (Owner chấp nhận `phê duyệt` là tín hiệu; test có chú thích đánh đổi); câu hỏi "Microsoft 365 thay thế Google Workspace cho việc nào?" qua (nhãn trong facts), "Cần 3 license?" bị chặn; fact `DEPT_HAS_EQUIVALENT` trùng `(code,label)` ⟹ một. **(B8, mặc định làm):** cặp có đúng một quote `null` ⟹ `ONE_MISSING` (2 ca), không nới `checkedPairs`.

### A8 — nhãn thẻ phân tích theo `Accept-Language` (AB, S 1 h)

- **Files:** `decision-analysis/rules/analysis-sentences.policy.ts` (thêm bản `en`), `decision-analysis/decision-analysis.service.ts`/mapper trả thẻ (nhận locale), `decision-analysis.controller.ts` (đọc `Accept-Language` bằng `request-locale.decorator.ts`); spec.
- **Test trước:** `Accept-Language: en` ⟹ nhãn/câu mẫu tiếng Anh; thiếu/lạ ⟹ tiếng Việt; câu do model sinh và trích dẫn giữ nguyên; **không** đổi dấu vân tay, không cột mới, `locale` gửi model vẫn `vi` (test `analysis-run.job` kiểm).

### S0a — khung fixture: tổ chức, người, tài khoản (SEED, M 1 h; chờ duyệt SEED-TABLE §1)

- **Files:** mới `src/cli/seed/fixture/shared-demo-v5/{index,organization,installation}.ts` + spec, `seed.arguments.ts` (`--fixture shared-demo-v5`).
- **Test trước:** spec fixture: 5 phòng, 19 nhân viên, 18 tài khoản + 1 lời mời, mỗi tài khoản đúng một vai, mỗi IT Admin ≤ 4 phòng, phòng `ITO` không có trưởng phòng, mọi mã duy nhất, email `…@saoviet.example`. **Giữ `shared-demo-v4`** đến hết S5; mọi thay đổi chung ở `steps/*` phải giữ `shared-demo-v4*.spec.ts` xanh.

### S0b — bảng ánh xạ v4→v5 và README fixture (SEED, S 0,5 h)

- **Files:** mới `shared-demo-v5/V4-V5-MAPPING.md` (từ SEED-TABLE §7), `shared-demo-v5/README.md` (khung), spec đối chiếu email v4 còn tồn tại.
- **Test trước:** spec: mọi người v5 trùng người v4 có **cùng email**; người bị bỏ ghi trong mapping.

### S1a — danh mục: ứng dụng, gói, thuê bao, lô (SEED, M 1 h)

> **Quy tắc S1–S5 (v4/v5 cùng tồn tại):** mọi thay đổi ở `src/cli/seed/steps/*` giữ `shared-demo-v4*.spec.ts` **xanh**; `seed-rerun.integration-spec.ts:72` cứng khóa `seed:shared-demo-v4:apply` — chỉ S5 đổi sang v5 cùng lúc chuyển fixture.

- **Files:** `fixture/shared-demo-v5/catalog.ts`, `catalog-extra.ts` (nếu cần), `steps/catalog*.steps.ts`, `steps/catalog-lots.steps.ts`.
- **Test trước:** spec fixture: 11 ứng dụng / 14 gói / 10 thuê bao K2 / 2 lô K4; giá theo SEED-TABLE §2; nhóm chức năng gán đúng; mọi ngày kết thúc ≥ `max(30/12/2026, D0 + 45)` với `D0` giả `2026-11-30` và `2026-12-15`.

### S1b — baseline ghế và ngân sách (SEED, M 1 h)

- **Files:** `fixture/shared-demo-v5/finance.ts`, `steps/baseline.steps.ts`, `steps/budget.steps.ts`, `steps/budget-targets.ts`.
- **Test trước:** ghế nền theo §3.10 (không trùng ghế với Request cùng người); 4 phiên bản `APPROVED` năm `Y`; kỳ `Y+1` với đề xuất `SUBMITTED`/`RETURNED`/`REVIEWED`+`SENT`/`BASELINE_NO_HEAD`; đủ đèn kỳ chốt.

### S2a — Request: trạng thái chưa cấp (SEED, M 1,5 h)

- **Files:** `fixture/shared-demo-v5/requests.ts`, `steps/request.steps.ts`, `steps/request-actions.ts`.
- **Test trước:** spec fixture: các trạng thái `AWAITING_REQUESTER_REVISION` (3, có R06 gửi lại kèm `replyNote`), `PENDING` 3, `WAITING_CONTROLLED` 3, `AWAITING_IT_ASSESSMENT` 2, `IT_REJECTED` 2, `AWAITING_SPEND_SUBMISSION` 7 (3 hàng chờ + 2 `AWAITING_RESERVE_CONFIRMATION` + 2 `STOPPED` do kiểm ngân sách `BLOCKED`/`OVER_RESERVE`), `AWAITING_SPEND_DECISION` 3, **cùng 2 bản nháp đơn lẻ `DRAFT` (D01, D02) lưu bằng `POST /api/v1/access-requests/drafts`** (bản nháp không tính vào giới hạn tuần); thẻ `[W8-Rnn]` duy nhất; **mỗi người ≤ 8 Request/tuần** (đếm cả dòng nhóm); **không trùng gói cùng người** (kể cả ghế nền); lý do R06 có tín hiệu tiêm lệnh trong 60 ký tự đầu.

### S2b — Request: đã cấp, kết thúc, nhóm, phiếu, đối chiếu (SEED, M 1,5 h)

- **Files:** `fixture/shared-demo-v5/requests-extra.ts`, `steps/request.steps.ts` (nhóm, phiếu), `steps/returns.steps.ts`.
- **Test trước:** `AWAITING_EXECUTION` 5, `EXECUTING` 2, `COMPLETED` 9, `REJECTED` 2, `WITHDRAWN` 2, `FAILED` 2, `AWAITING_IT_CLOSE` 2 (**đường thử: dòng Request nhóm rút sau khi cấp thất bại — `group-line-withdrawer.service.ts:50` — hoặc Request cấp trực tiếp không bước nhu cầu; đường Request đơn lẻ không dùng được**; không đạt ⟹ chuyển SEED-TABLE §5, tổng đơn lẻ 48, không SQL) và `CANCELLED` 3 **(xác minh đường API; không dựng được ⟹ §5)**; 3 nhóm; 3 phiếu; 1 bản nháp nhóm `DRAFT` (G04, `kind: GROUP`); đúng 3 audit ghi đè (R22, R37, R38); seed trả lời checklist trung thực ở mọi ca khác.

### S3a — MF-2, MF-3, MF-5 (SEED, M 1 h)

- **Files:** `fixture/shared-demo-v5/usage.ts`, `usage-extra.ts`, `steps/{usage,personnel,department-substitutes}.steps.ts`.
- **Test trước:** 3 tác vụ thu hồi của ENG4 (nghỉ đột ngột) và `CANCELLED` R48–R50; DES3 ngày cuối `D0+3`, FIN2 `D0+10`; điều chuyển **DES4** hiệu lực `D0+1` (DES4 không có Request); G3 ×2, G4 ×3, bẫy ×2; khuyến nghị đã quyết ×2; ngày tương đối.

### S3b1 — thiết bị, báo lỗi SaaS, gia hạn (SEED, S 0,5 h)

- **Files:** `fixture/shared-demo-v5/{devices,renewals}.ts`, `steps/{devices,device-new,device-stops}.steps.ts`, `steps/{saas-issues,renewals}.steps.ts` (5 file — mỗi file chỉ phần fixture v5; **giữ spec v4 xanh**).
- **Test trước:** thiết bị theo §3.11; báo lỗi SaaS theo §3.15; gia hạn `PROPOSED`/`DECIDED`/`OUTCOME_RECORDED`.

### S3b2 — thông báo, bàn giao, danh sách phần mềm, chính sách (SEED, S 0,5 h)

- **Files:** `fixture/shared-demo-v5/software-list.ts`, `steps/{notices,software-list,department-substitutes}.steps.ts`.
- **Test trước:** BM-09 1/1/1; bàn giao ITA3→ITA1; danh sách phần mềm + đề xuất; `POL-MF1` đang áp có `1.2-08`, `1.7-08`.

### S4 — dữ liệu AI và hóa đơn (SEED, M 2 h; **chờ A3S, A6a, A6b1b và A6b2 vào `int`**)

- **Files:** `fixture/shared-demo-v5/finance.ts` (hóa đơn), `steps/ai-analysis.steps.ts`, `steps/finance.steps.ts`, `steps/demo-documents.steps.ts`, `steps/pdf-builders.ts` (nhúng dấu hiệu bằng `encodeSimInvoiceMarker` từ `src/core`).
- **Test trước:** hóa đơn W8-INV-01…10 theo trạng thái (4/4/2); PDF `OK` mang dấu hiệu giải mã đúng, `UNAVAILABLE` ⟹ F4 `FAILED`, `UNREADABLE` ⟹ `NOT_READABLE`; INV-01 `CONFIRMED` có bản chụp (A6b); thẻ 3/2/1 theo mức; `POL-MF1` kiểm; không import module `ai-assist` từ `src/cli` (chỉ `src/core`).

### S5 — mở rộng test hai lượt, chuyển test cũ, xóa v4 (SEED, M 2 h)

- **Files:** sửa `test/integration/installation/seed-rerun.integration-spec.ts` (**mở rộng** `it` apply + `it` hai lượt ở :141–:172, không tạo file hai lượt mới), `seed.integration-spec.ts`, `seed-calendar`, `seed-bootstrap`, `_serial/seed-check-runtime`, `test/flows/**`, `test/support/flows/**`, `test/support/seed-demo-v4-states.ts` → `…-v5-states.ts`; xóa `fixture/shared-demo-v4/**` + `shared-demo-v4*.spec.ts`.
- **Test trước:** sau lượt 1 (`exit 0`) và lượt 2 (`exit 2`, không bước nào ≠ `present`) kiểm số đếm SEED-TABLE §6 (theo trạng thái Request, kết quả phụ, audit ghi đè, hóa đơn, thiết bị…); ca "qua nửa đêm giữa hai lượt" (đồng hồ giả) theo luật `seed-calendar`; `statements.length`/`largestTransaction` còn trong giới hạn.
- **Thời gian CI:** mỗi lượt seed cũ ~7 phút (RTT 100 ms trong `seed-rerun`, `it` trần 600000 ms). Đo lượt `apply` v5 ở vòng CI đầu; nếu > 8 phút ⟹ giảm bước chờ (`ghost.decisions`) hoặc tách `it`; **không** nới trần job (`timeout-minutes: 70`). Ghi vào `PROGRESS-w8.md`.
- **Xác minh:** CI tay (`integration-inband` chạy `_serial`, `integration` chạy `installation`); **`gh workflow run nightly.yml --ref feat/w8-seed`** ghi kết quả 5 main flow; flow nào không dựng được trên dataset mới ⟹ báo, không xóa test (Owner quyết). Gỡ v4 sau khi mọi tham chiếu đã chuyển (`grep -rn "shared-demo-v4\|SHARED_DEMO_V4" src test` rỗng).

### S6a — lệnh `seed:reset` (SEED, S 0,5 h)

- **Files:** `scripts/dev/seed-local.mjs` (+ test `seed-local*.test.mjs`), `package.json` (`"seed:reset"`).
- **Test trước (node:test):** `seed:reset` từ chối khi `NODE_ENV!=development`, host không loopback, cổng API đang trả lời, `ENVIRONMENT!=LOCAL_TEST`; đồng ý khi hợp lệ; thoát mã đúng; không in mật khẩu. Không nới "gõ đúng tên database" nếu Owner không chấp nhận phương án A (W8-Q-S4).

### S6b — tài liệu seed và runbook (SEED, S 0,5 h)

- **Files:** `docs/guides/seed.md`, `docs/rules/operational-commands.md` (mục seed; ngoại lệ `seat_month_runs` nếu chưa ghi), `docs/guides/demo-dataset.md` (trỏ). `pnpm rules:check` + `rules:format`.
- **Runbook VPS:** viết sau khi Owner chạy `seed:reset` local một lần (AC-7); ghi những gì đã chạy thật; nhắc seed lại **1–2 ngày trước demo**.

### D1 — hướng dẫn chạy local và script bucket (DOC, M 1,5 h)

- **Files:** `docs/guides/chay-local.md` (mới), xóa `HUONG-DAN-CHAY-LOCAL-BE-WDP.md`, `scripts/dev/create-local-bucket.mjs` (mới), `scripts/README.md`, `README.md`.
- **Test trước:** `pnpm rules:check` (link), `node scripts/dev/create-local-bucket.mjs --help`/chạy với `.env` giả (không gọi mạng) kiểm đường dẫn tương đối.
- **Bước:** viết từng lệnh **sau khi chạy thử**; lấy cổng/biến từ `compose.yaml`, `.env.example`; mục AI (bật `MODEL`, "đổi mode không tự soạn lại"); mục lỗi thường gặp (Git Bash `/` không `\`). Người ngoài làm theo từ máy sạch (AC-8).

## 8. LUẬT CỨNG (chép vào mọi prompt giao việc)

1. **Không đổi hành vi ngoài SPEC.** Gặp luật không rõ, cần migration ngoài `20261216…`, đụng file làn khác, đổi lỗi dùng chung ngoài `Retry-After` ⟹ **dừng gói đó, hỏi Owner**, làm tiếp gói độc lập.
2. **Refactor giữ mọi kiểm tra hiện có** (A1, A0 đổi tên, S5 bỏ v4): test đặc trưng xanh trước và sau; không xóa kiểm tra "vì thừa".
3. **Spec cạnh file** (`*.spec.ts` cạnh nguồn); test lỗi **khẳng định `error.code`** và status.
4. **Không nới test, gate, matcher; không `.skip`; không thêm miễn**; đổi fixture/helper thay vì kỳ vọng; đổi kỳ vọng chỉ khi luật đổi có nguồn và có dòng `FIX-TEST-w8.md`.
5. **Gói thất bại ⟹ lưu patch (`pkg/<gói>.patch`), ghi lý do, dừng làn.** Không "cố xanh" bằng cách bỏ ca.
6. Lỗi thật thấy khi sửa test (500, sai tiền/quyền/luồng) ⟹ **chuyển làn nghiệp vụ**, không che bằng sửa test.
7. Mỗi finding nặng của reviewer phải lần tới code sinh điều kiện và gắn nhãn **hiện tại / dữ liệu cũ / lý thuyết** trước khi đưa Owner.
8. Không `git stash`; không chạm `dev`/`main`/`int/*`; không commit `.env*`, secret, dump; Docker/DB/seed thật chỉ Owner/Bảo.
9. Hậu kiểm/luật tiền-quyền (`TERM`, hạn mức, ngắt mạch, đối chiếu, bản chụp F5) cần **Opus review độc lập** trước khi Owner duyệt; chỉ gọi Fable nếu Owner chỉ định.
10. Báo cáo cuối gói: lệnh đã chạy + kết quả, câu "Full test chỉ chạy trên CI GitHub", skill đã đọc.
11. **Xóa test chỉ theo danh sách Owner đã duyệt (T7)**; xóa **code nguồn** chết là Prompt 4+6.

## 9. Rủi ro điều phối

| Rủi ro                                                             | Xử lý                                                                                             |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| T0 làm test đang xanh chuyển đỏ                                    | dừng, sửa test đó dùng IT khác; > 10 ⟹ hỏi (T0)                                                   |
| A0 bật vòng mặc định làm test của làn khác chạy vòng AI            | A0 liệt kê mọi cửa vào, vào `int` trước, làn khác rebase; CI đo T0 chỉ sau A0                     |
| Hai làn AA/AB cùng sửa `invoice-reading-run.service.ts`            | **chỉ AA** sửa; A4 không sửa file này (`invoiceLocale` gọi `spanToValue` nên tự nhận ánh xạ tiền) |
| `http-exception.filter.ts` dùng chung                              | chỉ AA/A3b; mọi làn khác đọc                                                                      |
| A6b1 (migration) chạm hai module                                   | Hook/Listener; dừng hỏi nếu cần cạnh mới; dải `20261216…`                                         |
| CI chậm/đầy hàng                                                   | mỗi làn ≤ 3 vòng (SEED ≤ 4); gom sửa theo nhóm thông điệp                                         |
| SEED là đường găng                                                 | thời gian thực **≈ 19–20 giờ** (SEED một người); tách S2 ‖ S3 cho hai người ⟹ 16–18 giờ (§1)      |
| S5 chạm `test/flows` (nightly) và thời gian seed CI                | chạy tay nightly trên nhánh; đo lượt seed ở vòng đầu                                              |
| Trạng thái `AWAITING_IT_CLOSE`/`CANCELLED` không dựng được qua API | chuyển SEED-TABLE §5, không SQL                                                                   |
| Giới hạn 10 Request/người/tuần                                     | spec fixture đếm ≤ 8; eval nâng tham số ở DB riêng (SPEC §3.1)                                    |

## 10. Tự rà (`superpowers:writing-plans`)

- **Phủ SPEC:** W8-T-01…06 → TX, T0–T7; W8-AI-01…04 → A0–A3b; W8-SEED-09 → A3S; W8-INV-01…05 → A4; W8-ANL-01 → A5a, 02–04 → A5b, 05 → A8; W8-XCK-01…03 → A6a, 04 → A6b1/A6b2; W8-MSG-01 → A7a1/A7a2, 02–03 → A7b; W8-DOC → D1; W8-SEED-01…08 → S0–S6. Không mục SPEC nào thiếu gói.
- **Nhất quán tên:** `AI_JOB_TIMING`, `ProviderBreaker`, `termRelationOf`, `grantedSeat`, `departmentInCharge`, `encodeSimInvoiceMarker`, `CrossCheckResult.heldPlans`, `basis: 'AT_CONFIRMATION' | 'CURRENT'` dùng một tên xuyên gói; `seed:reset`, `shared-demo-v5`, `AccessRequestState` khớp SPEC/SEED-TABLE.
- **Tỷ lệ:** PLAN chi tiết gói mà không chép thân hàm; chữ ký + tên test + giá trị SPEC.
- **Chưa xác minh (phải mở file ở gói):** tên chính xác file `test/config/*` và từng cửa vào (A0 liệt kê); cơ chế tiêm `reasons` giữa `requests` và `ai-assist` cho bản chụp F5 (A6b1); khuôn mảng `facts` trong `readings` (A5a); đường API tạo `AWAITING_IT_CLOSE`, `CANCELLED`, `FAILED` cho seed (S2b/S3a); nhóm chức năng gán qua API nào (S1a); trường `metadata`/`nội dung` PDF nào nhúng dấu hiệu (S4/A3S).
