# PLAN — Đợt 5 phần 2: AI hỗ trợ duyệt (29/11/2026, bản 2.0)

> **Bản 2.0:** soát cuối 1.9 + W5A-10/11 (SPEC §22): `spendApprovalLineDecide`; mỗi gói tự đặt số operation; gate `AUDIT_ACTION_CALLEES`/`user-messages`;
> B5 thêm file cam kết đầu năm; ca F5 sang B8.
>
> **Bản 1.9:** Owner thu hồi W5A-9 — **B5** (cờ Finance) và **B8** (F5) trở lại §5; khôi phục B1 `hasConfirmedCrossCheck`, B4 recorder mang cờ, B6 ba khóa, B11
> cột F4 của F5; §1.2: B5 sau B12 (trước CI lần 1), B8 sau B11; số operation 486. §5b bỏ.
>
> **Bản 1.8:** kiểm cuối 1.7 (SPEC §21): T4 dời thêm mã lỗi/ánh xạ HTTP/hàm gập; T6 kiểm không còn import `queue-summary`; B6 thêm `PUBLIC_CONTRACT_EXPORTS`; B4/B12
> truyền `analysisId`; số operation 485; **§1.2 một người, một nhánh** (Codex qua đêm).
>
> **Bản 1.7:** Owner **W5A-9** — **B5** (cờ Finance) và **B8** (F5) chuyển sang §5b _Giai đoạn sau báo cáo_ (ngoài làn/cổng hiện tại); audit
> `CROSS_CHECK_OVERRIDDEN` vẫn ở B3/B4/B12; B1 bỏ `hasConfirmedCrossCheck`, B4 bỏ sửa recorder, B6 chỉ 2 khóa công tắc, B11 bỏ cột F5. Số operation lượt này +3. **Đợt 6 rút gọn:** F4 (B11) dùng route hóa đơn hiện có, xếp ngay sau B9; Cổng 3
> chỉ còn smoke BE ↔ AI dev.
>
> **Bản 1.6:** SPEC 1.6 §18: cạnh `requests → devices` về B2 (`tiers.cjs` thành file gộp); T4 `insertRunning(tx)`, `hasAnyForSubjects`; B6 chữ ký
> `openStepsAfter`; B9 quét bước mới trước.
>
> **Bản 1.5:** theo SPEC 1.5 §17: bỏ extension point (B9 tự quét bước mở); K1 `source_revision`; `replyNote` vào C0; W5A-8 (đang giữ gồm phần mềm gắn máy — B2
> thêm method `DevicesApi`/`LicensingDeviceActivationApi`, T3 thêm cạnh `requests → devices`); B5 đủ đường cờ, chỉ Finance; S5 về B11; lịch `-ai` từ B8.
>
> **Bản 1.4:** Owner trả lời 29/11 (`W5A-1…7`): thêm **B12** (Request nhóm — đối chiếu + xác nhận lần hai theo dòng, M) và **B13** (Request nhóm — thẻ theo
> người + dòng hàng đợi, S); B2/B3/B4 chỉ `APPROVE`; mọi `OQ` đã có trả lời. Ba người code (Owner-Codex, Owner-Neon, Bảo-Codex) + repo AI: chia theo làn ở §1.
>
> **Bản 1.3:** theo SPEC 1.3 §15: B9 listener chỉ ghi dấu, vòng chạy ngoài tx (`runOnce`, đồng hồ tiêm, tắt êm, `finish` có điều kiện, F4 ưu tiên);
> T2 chỉ bucket F4; `PUBLIC_CONTRACT_EXPORTS`, `seed-steps.ts`, `requests/README.md` là file gộp; Cổng 2 bỏ T3; gộp `int` sau T6.
>
> **Bản 1.2:** theo SPEC 1.2 §14: T3 vào Cổng 1; làn biz lấy code làn kỹ thuật qua `int/redesign-w5a`; B9 vòng chạy ở DB + extension point lúc giao bước;
> B2 khóa theo `requestId`, trần 500; B3 bỏ ý Request nhóm `SKIP`; B5 `flags?` tùy chọn; B7 helper `setAiSwitch` + lọc mức; T6 đủ danh sách; C0 `.prettierignore`.
>
> **Bản 1.1:** theo SPEC 1.1 (review 1.0 — SPEC §13): B3/B4 chia theo **bước** (1.2 / 1.7) để dịch vụ dùng chung và mọi route nhiều mục đổi cùng gói; gỡ tóm tắt
> chuyển sang **T6** (làn kỹ thuật sở hữu `ai-service/`, `invocation/`, `queue-summary/`); T4 dời mapper/kẹt/chế độ nguồn + schema đọc v1, migration enum riêng; B2
> đọc theo lô; B5 qua recorder; B9 vòng đời `request_analyses`; C0 `.gitattributes`.
>
> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:executing-plans` (một agent tuần tự từng gói trong một làn — `docs/guides/quy-trinh-code-ai.md`) +
> `superpowers:test-driven-development` + repo skill `.claude/skills/be-quick-check/SKILL.md`; gói migration thêm `.claude/skills/create-migration/SKILL.md`; gói
> route thêm `agent-skills:api-and-interface-design`; luôn `superpowers:verification-before-completion`. Bước dùng checkbox `- [ ]`.

**Goal:** thay tóm tắt hàng đợi bằng thẻ đánh giá có căn cứ theo vai + đối chiếu chính sách/xác nhận lần hai + F5 + F4; model chỉ đọc lý do ở repo AI qua
contract v2.

**Architecture:** luật đối chiếu câu ở `requests`/`policies`; thẻ, phần model, F4, F5 ở `ai-assist` (chuyển tầng sau `optimization`); repo AI chỉ gán nhãn/trích
span qua `/v2/*`; BE chạy được bằng luật + giả lập.

**Tech Stack:** NestJS 11, Prisma 7, PostgreSQL, Redis (`@nest-lab/throttler-storage-redis`), zod; repo AI: FastAPI, pydantic 2, Modal, llama.cpp, Qwen3.5-4B
Q4_K_M, pypdf.

**Spec:** [SPEC.md](SPEC.md) bản 2.0 · trả lời Owner [QUESTIONS.md](QUESTIONS.md) (`W5A-1…11`, không còn câu mở).

## Ràng buộc chung (mọi gói ngầm gồm mục này — giá trị chép từ SPEC)

- **LUẬT CỨNG** = CODE-PROMPT đợt 4 dòng 39–99 (1–22) + 23 (model mock ở mọi test BE, CI BE không gọi Modal) + 24 (không sửa file đợt 6 — SPEC §9).
- Model không tự quyết: không câu sự kiện, không hạ mức (N3), không gọi route ghi; chưa có kết quả ⟹ `provisional=true`. Mọi output có nguồn + độ tin cậy.
- Contract v2: `contractVersion "2"`, `/v2/analyses/access-request`, `/v2/extractions/invoice`; `parsed` là record theo mẫu khóa (SPEC §5.2); bộ vàng, `MANIFEST.sha256`,
  `.gitattributes -text` (SPEC §5.6).
- Giới hạn: phân tích 1–6 Request, ≤ 24 căn cứ, ≤ 12 việc M1, ≤ 6 cặp, ≤ 8 câu hỏi; F4 ≤ 5 MiB (5–10 MiB ⟹ `INVOICE_READING.FILE_TOO_LARGE` 422), ≤ 3 trang, ≤ 12 000
  ký tự, ≤ 10 dòng. Hạn: 105 s < 120 000 ms < kẹt 150 s; thử lại việc **một** lần.
- `decide` của `NeedDecisionService`/`SpendDecisionService` nhận `crossCheck: { mode: 'ENFORCE'|'COLLECT'|'SKIP'; confirmations }` **bắt buộc**, không mặc định.
- **7 route quyết** (SPEC §6.2.1): lẻ need/spend, phiếu need/spend, lô, dòng nhóm need/spend. `confirmations?: [{ requestId, questionCode, note? }]` — lẻ ≤ 1, phiếu ≤ 6,
  lô ≤ 50 (nhóm: `{ employeeId, questionCode, note? }` ≤ 100); xác nhận chỉ khi `APPROVE` (W5A-2); kết quả chấm/khóa xác nhận có `lineEmployeeId?`; `results[].mismatches?: [{ questionCode, factCode, heldPlanName, groupName }]`.
- Mã lỗi mới: `POLICY.CROSS_CHECK_UNCONFIRMED` 422 · `DECISION_ANALYSIS.NOT_FOUND` 404 · `DECISION_ANALYSIS.NOT_STEP_HOLDER` 403 ·
  `DECISION_ANALYSIS.EMPLOYEE_REQUIRED` 422 · `INVOICE_READING.DOCUMENT_NOT_FOUND` 404 · `INVOICE_READING.FILE_TOO_LARGE` 422 · `INVOICE_READING.NOT_FOUND` 404 ·
  `AI.RATE_LIMITED` 429 (mô tả nêu cả `HTTP_TOO_MANY_REQUESTS`); `reason` mục mới `CROSS_CHECK_UNCONFIRMED`, `CROSS_CHECK_PENDING` (Tự chốt T19).
- Audit mới `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN`, `AI_FEEDBACK.RECORDED`; `AI_INVOCATION.*` giữ tên, thêm `feature` — đăng ký vào danh mục audit đợt 6 nếu đợt 6 vào
  trước (gate `audit-action-catalog`).
- Contract: `softwareName`/`planName` ≤ 200, `label` ≤ 500, `replyNote ≤ 1000 | null`; cắt theo code point. Đang giữ = `PERSONAL` + phần mềm gắn máy trên máy đang giữ
  (W5A-8). `source_revision = <subject_kind>:<subject_id>:<fingerprint>:<attempt>`. `flags[]` ở `budgetCommitmentList` chỉ cho FINANCE (B5).
- Migration dải `20261215…` (`DB-15`; đợt 6 vào trước ⟹ đợt 6 dùng `20261213…` (thấp hơn) — đợt 5 không phải đổi; ngược lại theo `DB-15`); enum `ADD VALUE` migration riêng (không hoàn tác — `DB-05`); không FK chéo module. Không thêm dependency BE. Repo AI thêm `pypdf` (ghim) chỉ ở AI-4.
- Mô tả OpenAPI không mã nội bộ (LUẬT 8). Route mới phẳng; `NESTED_ARRAYS` chỉ 3 mục `results.mismatches` (Tự chốt T21 — Owner duyệt ở Cổng 1).
- Mã lỗi/thông điệp mới theo khung vi/en `Accept-Language` của đợt 6 (giả định — SPEC §9); không còn OQ mở.

## Trọng tâm review (đầu vào SPEC ngụ ý mà bảng ca chưa phủ — mỗi dòng có test ở gói sở hữu)

1. **Lý do có chỉ dẫn chèn** ⟹ mức không bao giờ nhẹ hơn luật thuần — B9 `analysis-postcheck.policy.spec.ts` ca `adversarial-*` + property test.
2. **Dữ liệu đổi giữa lần gửi đầu và lần xác nhận** ⟹ xác nhận thừa bỏ qua, cặp mới vẫn đòi xác nhận — B3, B4 ca `data-changed-between-calls`.
3. **Bước giao lại cho người khác sau khi thẻ đã soạn** ⟹ người cũ 403, người mới thấy theo vai mình — B7 ca `reassigned-step`.
4. **Trang hàng đợi 20 Request** ⟹ số truy vấn không tăng theo số Request — B2 (luật) và B6 (căn cứ) ca `batch-20` (spy repo đếm lời gọi).
5. **Hai Request cùng lý do mẫu, cùng người giữ bước** ⟹ hai lần gọi, không `23505` (K1) — B9 ca `same-fingerprint-two-requests`.
6. **API khởi động lại / hai tiến trình / 20 việc lúc GPU lạnh** ⟹ không dòng nào chờ mãi, không chạy trùng, không việc nào hỏng vì chờ lượt — B9 ca `restart`,
   `two-runners`, `cold-queue-20` (client mock trả chậm 110 s lần đầu, 10 s sau).

## 1. Làn, nhánh, cổng

| Làn             | Ai                                     | Nhánh                                     | Gói                                      |
| --------------- | -------------------------------------- | ----------------------------------------- | ---------------------------------------- |
| **Chung**       | điều phối (Opus) viết, Owner duyệt     | `docs/redesign-w5-ai-spec`                | **C0**                                   |
| **BE biz**      | Neon / Owner-Codex / Owner-Neon (§1.1) | `feat/redesign-w5a-biz` (từ `origin/dev`) | B1 → B13 (**13 gói**)                    |
| **BE kỹ thuật** | Bảo hoặc agent kỹ thuật                | `feat/redesign-w5a-tech`                  | T1, T2, T4, T3, T6 (5 gói) + T5 tùy chọn |
| **Repo AI**     | agent khác                             | `AI-module-SEP` `feat/contract-v2`        | AI-1 → AI-5 (5 gói)                      |
| Gộp             | Owner                                  | `int/redesign-w5a`                        | —                                        |

Hai làn BE **không sửa chung file** (§3.1) — trừ file gộp (§3.2) chỉ thêm/xóa dòng. Trong một làn: tuần tự.

**Lấy code làn kia:** B1–B4 không cần code làn kỹ thuật (cạnh `requests → devices` ở `tiers.cjs` do **B2** tự thêm). Đóng Cổng 1 ⟹ Owner gộp `feat/redesign-w5a-{biz,tech}` vào `int/redesign-w5a`; làn biz `git merge
origin/int/redesign-w5a` vào `feat/redesign-w5a-biz` **trước** B6 (B6 cần T3, B7 cần T4, B9 cần T1/T2/T4 để biên dịch). T6 cần B7 xanh: sau khi B7 xong, Owner gộp
lại `int`, làn kỹ thuật merge `origin/int/redesign-w5a` rồi làm T6. **Sau T6:** Owner gộp `int` lần nữa; làn biz merge `origin/int/redesign-w5a`
**trước B10** (B10 gỡ khóa cũ và sửa `seed-steps.ts` sau khi T6 đã bỏ `aiSteps`). Không cherry-pick, không rebase nhánh người khác (`docs/guides/quy-trinh-code-ai.md` bước 3).

### 1.1. Gợi ý chia cho ba người (Owner chốt lịch)

Hai người không làm cùng một làn cùng lúc (làn tuần tự). Nếu Owner chia làn biz cho hai người, tách **hai nhánh con không chung file**:

| Nhánh con                   | Gói                           | Thư mục chính (không trùng nhánh kia)                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feat/redesign-w5a-biz-req` | B1, B2, B3, B4, B12, B5       | `policies/**`, `requests/policy-cross-check/`, `requests/need-decision/`, `requests/spend-approval/`, `requests/spend-effects/`, `requests/year-start-commitments/`, `requests/group-line-decisions/`, `requests/group-request/group-decision.dto.ts`, `requests/request-ticket/request-ticket.dto.ts`, `budgets/**`, `catalog/plan/plan.repo.ts`, `licensing/assignment/assignment.repo.ts`, `licensing/device-activation/*` (đọc lô), `devices/public/devices.api.ts` + repo đọc |
| `feat/redesign-w5a-biz-ai`  | B6, B7, B9, B11, B8, B13, B10 | `ai-assist/decision-analysis*/`, `ai-assist/invoice-*/`, `requests/public/requests-decision-facts.api.ts`, `requests/public/requests-purchase-invoice-read.api.ts`, `operating-parameters/parameter-definitions.policy.ts`, seed, README                                                                                                                                                                                                                                           |

**Lịch:** `-ai` có thể bắt đầu bằng **B8 bản hai cột** (F5 không cần gói nào khác; cột F4 thêm khi B11 xong). B6 trở đi cần B2 (`PolicyCrossCheckService`), T3 (tầng), T4 (bảng) ⟹ chỉ làm **sau Cổng 1**, khi
Owner đã gộp `-req` + làn kỹ thuật vào `int/redesign-w5a` và `-ai` `git merge origin/int/redesign-w5a`. Chung hai nhánh con: `catalog/public/catalog.api.ts`,
`licensing/public/licensing.api.ts` (B2 ở `-req`; B6, B11 ở `-ai`) ⟹ thêm method cuối lớp, coi như file gộp §3.2. Bảo-Codex: làn kỹ thuật. Repo AI: agent riêng.

### 1.2. Một người, một nhánh (Owner giao Codex chạy qua đêm)

Khi một người làm cả đợt (thay cho §1 hai làn và §1.1):

- **Nhánh** `feat/redesign-w5a` từ `origin/dev`; không nhánh làn, **không** bước gộp `int`, không _Bàn giao_ giữa làn.
- **C0 đầu tiên trên chính nhánh này**: tạo bộ vàng + manifest + `.gitattributes`/`.prettierignore` (phía BE), ghi `D-1` _chờ Owner/điều phối duyệt C0_ và **đi
  tiếp**; repo AI chép bộ vàng sau khi duyệt.
- **Thứ tự:** C0 → T1 → T2 → T4 → T3 → B1 → B2 → B3 → B4 → B12 → **B5** → **CI lần 1** → B6 → B7 → B9 → B11 → **B8** → B13 → **CI lần 2** → T6 → B10 → **CI lần 3**. T5
  **bỏ**. B5 cần B1 (`hasConfirmedCrossCheck`), B4 (recorder), B12 (nhóm) — không cần làn kỹ thuật (migration `budgets` riêng). B8 dùng bản đọc F4 của B11 làm cột
  thứ ba (chưa có ⟹ hai cột).
- **Đã chạy theo bản 1.8?** Gói đã xong **giữ nguyên**; B5, B8 làm thành **gói bổ sung** trên cùng nhánh sau khi xong các gói kia, rồi chạy thêm một lần CI; B5 bổ
  sung luôn phần đã cắt ở B1 (`hasConfirmedCrossCheck`) và B4 (recorder mang cờ), B8 bổ sung khóa Finance (B6) và cột F4 (B11).
- **Theo dõi:** một file `PROGRESS-w5a.md` (dòng mỗi gói: sha, lệnh kiểm, test chính, `D-n`) và `OVERNIGHT-DECISIONS-w5a.md` (mọi `D-n`).
- **T21** (`NESTED_ARRAYS` 3 mục) chưa duyệt ⟹ thêm mục registry, ghi `D-n` _cần Owner_, đi tiếp.
- **CI lần n:** `gh workflow run ci.yml --ref feat/redesign-w5a`; phân loại đỏ theo từng test so với run nền (cổng 0); sửa rồi chạy lại job đỏ (§7 G4).
- **Để sau** khi repo AI xong: Cổng 3 (smoke F4 với AI app dev) và AI-5.

### Cổng

| Cổng       | Khi                                                | Điều kiện qua                                                                                                                                                                        |
| ---------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **0**      | trước mọi gói                                      | `origin/dev` sạch; run CI nền `gh workflow run ci.yml --ref dev`, ghi id + **test đỏ theo từng tên test** vào `PROGRESS-biz.md`; Owner đã trả lời W5A-1…11; xác nhận Tự chốt T10–T24 |
| **C0**     | bộ vàng xong                                       | Owner/điều phối duyệt `contract-v2/`; repo AI chép nguyên byte; test manifest xanh **cả hai** repo (sau `git clone` mới, `autocrlf=true`) ⟹ mở song song                             |
| **1**      | B1–B4 + T1–T4                                      | gộp `int/redesign-w5a`; CI đầy đủ tay; test mới xanh; test đỏ khác đỏ cả nền (theo tên test); `FIX-TEST-w5a.md`                                                                      |
| **2**      | B5, B6, B7, B8, B9, B11, B10, B12, B13 + T6 (+ T5) | như 1 + S1–S7, S9, S10 có test xanh; gate `audit-action-catalog` (nếu đợt 6 đã vào) xanh; đột biến B9 đã chạy                                                                        |
| **AI**     | AI-1…AI-4                                          | `uv run pytest -q` xanh; smoke SPEC §7.4 trên app **dev** đạt, báo cáo + GPU-giây                                                                                                    |
| **1b**     | B12 (sau B4)                                       | CI tay: `cross-check-group` xanh; spec nhóm cũ xanh không đổi kỳ vọng                                                                                                                |
| **3 (F4)** | sau Cổng 2 và AI-4 trên app dev                    | B11 xanh trên CI; smoke tay BE (dev) ↔ AI app dev một PDF mẫu; Owner duyệt rồi mới AI-5                                                                                              |

### Đồ thị

```text
Cổng 0 ─► C0 ─┬─► BE-tech: T1 ─► T2 ─► T4 ─► T3 ─► [Cổng 1] ··· [sau B7 xanh] T6 ─► (T5)
              ├─► BE-biz : B1 ─► B2 ─► B3 ─► B4 ─► [Cổng 1] ─► B12 ─► B5 ─► B6 ─► B7 ─► B9 ─► B11 ─► B8 ─► B13 ─► B10 ─► [Cổng 2] ─► [Cổng 3: smoke F4 với AI dev]
              └─► AI     : AI-1 ─► AI-2 ─► AI-3 ─► AI-4 ─► [Cổng AI] ··· (BE T6 deploy) ─► AI-5
Chéo (qua `int/redesign-w5a` sau Cổng 1): B6 ◄ T3 (EXISTING_UNUSED); B7 ◄ T4 (đọc request_analyses rỗng); B9 ◄ T1, T2, T4; T6 ◄ B7 (#1–#3 xanh); B10 ◄ T6; B11 ◄ T1, T2, T4, B9 (smoke với AI-4 dev ở Cổng 3).
```

## 2. Bộ kiểm nhanh (mỗi gói, mỗi commit)

```text
pnpm typecheck
pnpm exec eslint <mọi .ts đã sửa/thêm>
pnpm exec prettier --check <mọi file đã sửa/thêm>
pnpm arch:check
pnpm arch:capabilities --module <ai-assist|requests|policies|budgets>
pnpm rules:check
pnpm test:gates
pnpm openapi:export && git --no-pager diff --stat openapi.json      # chỉ operation của gói
pnpm arch:routes && pnpm arch:docs:check                            # gói thêm/đổi/gỡ route
CI=true pnpm test -- <mọi *.spec.ts đã chạm/thêm>
pnpm prisma:validate && pnpm prisma:generate                        # T4
```

Không chạy ở máy: `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, migration (LUẬT 9). Repo AI: `uv run ruff check . && uv run pytest -q
--basetemp=./.pytest_temp`; `-m modal` chỉ ở gói ghi rõ, theo E1–E6.

## 3. Bảng file → gói

### 3.1. File của gói

`ai-assist/` = `src/modules/ai-assist/` (tương tự `requests/`, `policies/`, `budgets/`, `licensing/`, `catalog/`, `optimization/`, `operating-parameters/`).
**Làn kỹ thuật sở hữu riêng** `ai-assist/ai-service/**`, `ai-assist/invocation/**`, `ai-assist/queue-summary/**`, `prisma/models/ai-assist.prisma`,
`requests/public/requests-ai-source.api.ts`, `test/support/{ai-assist-fakes,fake-ai-service,ai-summary-harness}.ts`. Làn biz cần đổi ở đó ⟹ _Bàn giao_.

| Gói | Làn   | File (**C** tạo / **S** sửa / **X** xóa)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C0  | chung | C `docs/reviews/redesign-w5-ai-2026-11-29/contract-v2/*.json` (gồm `requests[].replyNote`, chuỗi 200, ca ngoài BMP `analysis.request.non-bmp.json`), `MANIFEST.sha256`; S `.gitattributes` (BE: `contract-v2/** -text`, `test/fixtures/ai-contract-v2/** -text`); repo AI: C `.gitattributes` (`tests/fixtures/contract_v2/** -text`); S `.prettierignore` (BE: `contract-v2/`, `test/fixtures/ai-contract-v2/`) — gói **duy nhất** sửa `.gitattributes`/`.prettierignore` của cả hai repo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| T1  | tech  | C `ai-assist/ai-service/ai-contract-v2.types.ts` (+ spec); S `ai-service.types.ts` (abstract thêm 2 method), `ai-service-client.service.ts` (+ spec), `ai-service-simulated-client.service.ts` (+ spec), `ai-service-simulated.policy.ts` (+ spec), `ai-service.errors.ts`; C `test/fixtures/ai-contract-v2/*`; S `test/support/ai-assist-fakes.ts` (fake v2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| T2  | tech  | C `src/infrastructure/security/account-rate-limit.ts` (+ spec); S `security.module.ts`; C `test/integration/platform/account-rate-limit.integration-spec.ts`; S `docs/rules/security-jobs.md` (đoạn rate-limit)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| T4  | tech  | S `prisma/models/ai-assist.prisma`; C `prisma/migrations/20261215000000_w5a_ai_feature_enum_values/`, `20261215000100_w5a_ai_analysis_tables/`; S `invocation/invocation.types.ts`, `invocation-content.json.ts` (+ spec), `invocation-content.repo.ts`, `invocation.repo.ts`, `invocation-audit-event.mapper.ts`; C `invocation/invocation-legacy-v1.types.ts`, `invocation/provider-mode.service.ts` (+ spec), `invocation/request-analysis.repo.ts`, `invocation/invoice-reading.repo.ts`; S `queue-summary/queue-summary-audit-event.mapper.ts`, `queue-summary.types.ts`, `queue-summary.service.ts` (dùng phần đã dời); S `public/ai-purge.api.ts` (+ spec); C `test/integration/ai-assist/ai-analysis-schema.integration-spec.ts`; S `test/gates/architecture-boundaries.gate-spec.ts` (`PRISMA_MODEL_OWNER` `:33`: `RequestAnalysis`, `PurchaseInvoiceReading`, `DecisionAnalysisFeedback` → `'ai-assist'`)                                                                                                                                                                                                                                                                      |
| T3  | tech  | S `scripts/arch/tiers.cjs` (`:9,13` chuyển `ai-assist` — file gộp §3.2, B2 đã thêm cạnh `SAME_TIER`), `docs/rules/module-structure.md` (bảng tầng), `docs/decisions/0019-module-tiers-and-public-api.md` (ghi chú bổ sung) — Tự chốt T10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| T6  | tech  | X `ai-assist/queue-summary/**`, `requests/public/requests-ai-source.api.ts`, `test/http/ai-assist/queue-summary.http-spec.ts`, `test/integration/ai-assist/queue-summary*.integration-spec.ts`, `test/support/ai-summary-harness.ts`; S `ai-service/ai-service.types.ts`, `ai-service-client.service.ts` (+ spec), `ai-service-simulated*.ts` (+ spec) — bỏ `summarizeQueue`/v1 gửi; S `test/support/ai-assist-fakes.ts:26-27`, `fake-ai-service.ts`, `api-collection-registry-events.ts:379`, `api-collection-registry-nested.ts:337`, `api-coverage-manifest.ts:102-104`, `openapi-example-route-codes-ai-assist.ts`, `src/cli/seed/steps/ai.steps.ts` + `ai.steps.spec.ts` (bỏ phần tóm tắt); X `test/integration/requests/requests-ai-source.integration-spec.ts`; S `test/gates/module-graph.gate-spec.ts:232` (**chỉ xóa** mục `RequestsAiSourceApi`), `test/integration/ai-assist/invocation-content-http.integration-spec.ts:199-203`, `ai-service/ai-service-clients.service.spec.ts:11`, `src/cli/seed/seed-steps.ts:89`                                                                                                                                                       |
| T5  | tech  | S `src/infrastructure/queue/queue-registry.ts`; C `src/worker/ai-analysis-queue.job.ts` (+ spec); S `src/worker/worker.module.ts`; C `ai-assist/public/ai-analysis-relay.api.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| B1  | biz   | C `policies/checklist/cross-check-items.policy.ts` (+ spec); S `policies/initial/pol-mf1.types.ts`, `checklist/checklist.policy.ts` (+ spec), `checklist.repo.ts`, `checklist-record.service.ts`, `public/policy-checklist.types.ts`, `public/policy-checklist.api.ts`, `library/library-content.policy.ts` (+ spec — W5A-5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| B2  | biz   | C `requests/policy-cross-check/` (`policy-cross-check.policy.ts` + spec, `policy-cross-check.service.ts` + spec, `.types.ts`, `.errors.ts`, `.http-errors.ts`); S `catalog/public/catalog.api.ts` + `catalog/plan/plan.repo.ts` (`similarPlanIdsOf`), `licensing/public/licensing.api.ts` + `licensing/assignment/assignment.repo.ts` (`personalHoldingsIn`) — thêm method, không thêm file vào `public/`; S `devices/public/devices.api.ts` (`devicesHeldBy`) + repo đọc của `devices`, `licensing/public/licensing-device-activation.api.ts` (`openPlansOfDevices`) + repo đọc của `licensing/device-activation/` (W5A-8; đợt 6 không chạm — SPEC §9); S `scripts/arch/tiers.cjs` (`SAME_TIER` `:16-21`: `requests: ['budgets', 'devices']` — file gộp §3.2), `docs/rules/module-structure.md` (dòng cạnh cùng tầng), `docs/decisions/0019-module-tiers-and-public-api.md` (ghi chú), `docs/generated/module-graph.md` (`pnpm arch:graph`), `requests/requests.module.ts` (import `DevicesModule`), `devices/registry/registry.repo.ts` (đọc lô, dùng qua `RegistryRepo` đã tiêm — `devices.api.ts:34-43`); C `test/integration/requests/cross-check-device-bound.integration-spec.ts` |
| B3  | biz   | **Bước 1.2:** S `requests/need-decision/need-decision.service.ts` (+ spec), `need-decision.controller.ts`, `ticket-need-decision.service.ts` (+ spec; ánh xạ `:91-100`), `ticket-need-decisions.controller.ts`, `access-request/access-request.dto.ts`, `request-ticket/request-ticket.dto.ts` (thân + `results[].mismatches?` của need); C `requests/policy-cross-check/cross-check-audit-event.mapper.ts`; C `test/integration/requests/cross-check-confirmation.integration-spec.ts` (phần 1.2), `cross-check-multi.integration-spec.ts` (phần phiếu need); S `test/http/requests/*need-decision*.http-spec.ts`; C `test/support/api-collection-registry-nested-w5a-b3.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| B4  | biz   | **Bước 1.7:** S `requests/spend-approval/spend-decision.service.ts` (+ spec), `spend-approvals.controller.ts`, `ticket-spend-decision.service.ts` (+ spec), `ticket-spend-decisions.controller.ts`, `spend-batch-decision.service.ts` (+ spec; `:92-95`), `spend-item-outcome.policy.ts` (+ spec), `spend-approval-view/spend-approval.dto.ts`; S `request-ticket/request-ticket.dto.ts` (chỉ phần spend — sau B3); S hai file integration của B3 (thêm phần 1.7 + lô); S `test/http/requests/*spend*.http-spec.ts`; C `test/support/api-collection-registry-nested-w5a-b4.ts`; S `spend-approval/spend-decision-recorder.service.ts`, `spend/spend-decision.policy.ts` (`analysisId`; chuyển `crossCheck` cho B5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| B5  | biz   | S `prisma/models/budgets.prisma`; C `prisma/migrations/20261215000200_w5a_commitment_flags/`; S `budgets/public/budgets.api.ts`, `budgets.types.ts`, `budgets/commitment/*` (repo, dto, mapper); S `requests/spend-effects/spend-effects.service.ts` (+ spec), `spend-approval/spend-decision-recorder.service.ts` (cờ trong bộ nhớ `:70`); S `policies/public/policy-checklist.api.ts` (`hasConfirmedCrossCheck`); C `test/integration/budgets/commitment-flags.integration-spec.ts`; S `requests/group-line-decisions/group-spend-hold.service.ts` (`:41`, cờ Request nhóm); S `budgets/budget/commitment.repo.ts` (`holdYearStart` `:234-253` mang cờ), `budgets/commitment/budget-commitments.controller.ts` + mapper (`flags` chỉ FINANCE, `:53`); S `requests/year-start-commitments/year-start-commitments-batch.service.ts` (`:135`, truyền cờ), `budgets/commitment/commitment.service.ts` (`:317`, `YearStartHoldInput` thêm `flags?`)                                                                                                                                                                                                                                         |
| B6  | biz   | C `requests/public/requests-decision-facts.api.ts` (+ spec; gồm `openStepsAfter`); C `ai-assist/decision-analysis/facts/` (`analysis-facts.service.ts`, `analysis-visibility.policy.ts` + spec, `analysis-facts.types.ts`); S `licensing/public/licensing.api.ts` (`departmentEquivalentsOf`, `freeSeatsOfPlans`), `optimization/public/*` (1 method đọc, sau T3); S `operating-parameters/parameter-definitions.policy.ts` (+ spec) — **thêm** 3 khóa (`AI_APPROVER_ASSIST_ENABLED`, `AI_INVOICE_READING_ENABLED`, `AI_FINANCE_RECONCILIATION_ENABLED`); `RequestsDecisionFactsApi.openStepsAfter(cursor, limit)` (cho vòng quét B9)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| B7  | biz   | C `ai-assist/decision-analysis/rules/` (`analysis-level.policy.ts`, `analysis-findings.policy.ts`, `analysis-sentences.policy.ts` + spec); C `ai-assist/decision-analysis/decision-analysis.service.ts` (+ spec), `.controller.ts`, `.dto.ts`, `.errors.ts`, `.http-errors.ts`, `.types.ts`; C `test/integration/ai-assist/decision-analysis-roles.integration-spec.ts`, `decision-analysis-rules.integration-spec.ts`, `test/http/ai-assist/decision-analysis.http-spec.ts`; C `test/support/ai-analysis-harness.ts` (helper **duy nhất** `setAiSwitch(key, value)` — gọi `test/support/operating-parameter-http.ts` của đợt 6 G0 nếu đã có; chỗ thêm `reason` khi C-PAR vào)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| B8  | biz   | C `requests/public/requests-purchase-invoice-read.api.ts` (+ spec); C `ai-assist/invoice-reconciliation/*`; C `test/http/ai-assist/invoice-reconciliation.http-spec.ts`, `test/integration/ai-assist/invoice-reconciliation.integration-spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| B9  | biz   | C `ai-assist/decision-analysis-model/` (`analysis-fingerprint.policy.ts`, `analysis-context.policy.ts`, `analysis-postcheck.policy.ts`, `analysis-run.service.ts`, `analysis-feedback.service.ts` + controller/dto, spec từng file); S `ai-assist/decision-analysis/decision-analysis.service.ts`; C `test/integration/ai-assist/decision-analysis-model.integration-spec.ts`, `decision-analysis-scan.integration-spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| B10 | biz   | S `operating-parameters/parameter-definitions.policy.ts` (+ spec; **gỡ** `AI_ACCESS_REQUEST_SUMMARY_ENABLED`, sau T6), `ai-assist/README.md`, `requests/README.md`; C `src/cli/seed/steps/ai-analysis.steps.ts` (+ spec); S `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:173,412`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| B11 | biz   | C `ai-assist/invoice-reading/*` (`invoice-span.policy.ts` + spec, `invoice-reading.service.ts` + spec, `invoice-reading-run.service.ts`, controller, dto, errors, http-errors); S `catalog/public/catalog.api.ts` (`readPurchaseDocument`), `catalog/contract/document.service.ts` (đọc tệp qua object storage); C `test/integration/ai-assist/invoice-reading.integration-spec.ts`, `test/http/ai-assist/invoice-reading.http-spec.ts`; C `test/integration/ai-assist/ai-account-rate-limit.integration-spec.ts` (S5); S `ai-assist/invoice-reconciliation/reconciliation.policy.ts` (cột F4 — nếu B8 đã có; không thì B8 thêm)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| B12 | biz   | S `requests/group-line-decisions/group-need-decision.service.ts` (+ spec; `:127-137`), `group-spend-checklist.service.ts` (+ spec; `:37-52`), `group-spend-decision.service.ts`, `group-lines.controller.ts` (mô tả lỗi), `requests/group-request/group-decision.dto.ts` (`:33-70`); C `test/integration/requests/cross-check-group.integration-spec.ts`; S `test/http/requests/*group*line*.http-spec.ts`; S `group-line-decisions/group-need-verdict-writer.service.ts` (`analysisId` vào audit 1.2 nhóm)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| B13 | biz   | S `ai-assist/decision-analysis/decision-analysis.service.ts`, `.dto.ts`, `.controller.ts` (`?employeeId=`, dòng người ở #3), `decision-analysis/facts/analysis-facts.service.ts`, `decision-analysis-model/analysis-context.policy.ts` (+ spec; `GROUP`); S `requests/public/requests-decision-facts.api.ts` (dòng nhóm); C `test/integration/ai-assist/decision-analysis-group.integration-spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

### 3.2. File gộp (chỉ thêm/xóa dòng; cổng sinh lại)

`ai-assist/ai-assist.module.ts`, `ai-assist-http.module.ts`, `requests/requests.module.ts`, `requests-http.module.ts`, `policies/policies.module.ts`, `budgets/*.module.ts`,
`scripts/arch/tiers.cjs` (B2 thêm `SAME_TIER`, T3 chuyển tầng `ai-assist`), `openapi.json`, `docs/generated/{module-graph,routes}.md`, `test/support/api-coverage-manifest*.ts`, `openapi-example-*.ts`, `test/gates/module-graph.gate-spec.ts` `PUBLIC_CONTRACT_EXPORTS`
(`:60` — **B6** thêm `RequestsModule: RequestsDecisionFactsApi`, B8 `RequestsPurchaseInvoiceReadApi`; T6 chỉ xóa `RequestsAiSourceApi` `:232`),
`src/cli/seed/seed-steps.ts` (T6 xóa `aiSteps` `:89`, B10 thêm bước), `src/modules/requests/README.md` (B10; đợt 6 cũng sửa — PLAN đợt 6 rút gọn), `api-collection-registry-nested.ts` (spread
file mảnh `*-w5a-<gói>.ts`), danh mục audit đợt 6 (nếu đã vào), `PROGRESS-*.md`, `FIX-TEST-w5a.md` (chỉ người gộp ghi).

## 4. Khuôn bước một gói (BE)

- [ ] **0.** Nhánh làn sạch; đọc SPEC § của gói + mục gói; mở `pkg/<gói>.md`, ghi `đang làm` + sha nền.
- [ ] **1.** Test đỏ đúng **Test trước** (mã + status, `it.each`). Unit gọi code thật, chỉ mock biên.
- [ ] **2.** `CI=true pnpm test -- <spec>` ⟹ FAIL đúng lý do.
- [ ] **3.** Code tối thiểu theo **Interfaces**, chỉ file của gói. Gói sửa luồng cũ (B3, B4, B12, T4, T6): liệt kê guard/throw/`catch` cũ ⟹ `Kiểm giữ:` (LUẬT 2).
- [ ] **4.** Chạy lại ⟹ `0 failed`; spec cũ chỉ **thêm** dòng (T6: xóa spec đi cùng code bị xóa, ghi đếm `it` trước–sau — LUẬT 16).
- [ ] **5.** Integration/http viết đúng file, fixture QĐ-118 (SPEC đợt 4 §11.2) ⟹ `viết, chưa chạy`.
- [ ] **6.** Bộ kiểm nhanh §2 exit 0.
- [ ] **7.** Ca SPEC → test → `file:line` vào `pkg/<gói>.md`.
- [ ] **8.** Commit `feat(<module>): … (redesign W5A <gói>)` + `Test chính:`, `Kiểm giữ:`, `D-n`; push nhánh làn.

## 5. Chi tiết gói

### C0 — S (chung) — bộ vàng contract v2

- **Files:** bảng 3.1. Nội dung: `analysis.request.json` (2 Request, 3 căn cứ, 3 việc M1, 1 cặp, 2 khe), `analysis.response.ok.json`, `analysis.response.invalid-json.json`,
  `invoice.request.json` (PDF tổng hợp 1 trang, base64), `invoice.response.ok.json` (shape), `error.<CODE>.json` × 9, `MANIFEST.sha256`.
- **Acceptance:** đúng SPEC §5.2/§5.3; không dữ liệu thật; `git clone` mới trên Windows (`autocrlf=true`) ⟹ `sha256sum -c MANIFEST.sha256` OK ở cả hai repo.

### T1 — M (tech) — client v2 + giả lập v2

- **Produces:** `AiServiceClient.analyzeAccessRequest(request: AccessRequestAnalysisRequestV2, signal: AbortSignal): Promise<AccessRequestAnalysisResponseV2>`;
  `readInvoice(request: InvoiceExtractionRequestV2, signal): Promise<InvoiceExtractionResponseV2>`; lỗi `AiServiceDocumentUnreadableError`,
  `AiServiceContextRejectedError` (400/413); zod ở `ai-contract-v2.types.ts` (record `z.record(z.string().regex(…), …)`).
- **Test trước:** parse vàng + manifest; `fetch` giả trả byte vàng ⟹ `toEqual`; 429 ⟹ thử lại 1 lần; 422 ⟹ `AiServiceDocumentUnreadableError` không thử lại; 400 ⟹
  `AiServiceContextRejectedError`; `invocationId` khác ⟹ `OTHER_INVOCATION`; `modelId:"stub"` ⟹ unavailable; giả lập SPEC §5.4 (lý do < 20 ⟹ `NO_TASK`; tên đang
  giữ ⟹ `CONSISTENT`).

### T2 — S (tech) — rate-limit theo tài khoản

- **Produces:** `AccountRateLimiter.consume(input: { bucket: 'ai-invoice-reading'; appUserId: string; limit: number; windowMs: number }): Promise<{ allowed: boolean; retryAfterMs: number }>`,
  khóa `ai:<bucket>:<appUserId>`, dùng `ThrottlerStorage` đã đăng ký; export từ `SecurityModule`; module nghiệp vụ import `infrastructure` được
  (`docs/rules/module-structure.md:15`, Tự chốt T22).
- **Test trước:** lần `limit+1` ⟹ `allowed:false`; integration Redis thật: hai app chung Redis đếm gộp; Redis không tới ⟹ dự phòng, không ném; khóa dưới `<p>:rl:ai:`.

### T4 — M (tech) — migration + lần gọi tổng quát (**trước** B9)

- **Migration:** `20261215000000_w5a_ai_feature_enum_values` (chỉ `ALTER TYPE "AiFeature" ADD VALUE IF NOT EXISTS` ×2 — không hoàn tác, `DB-05`);
  `20261215000100_w5a_ai_analysis_tables` (`request_analyses` gồm `step_id`, `attempt`, `not_before`; `purchase_invoice_readings` gồm `started_at`, `finished_at`,
  `error_code`, `attempt`, `not_before`; `decision_analysis_feedback`; unique có điều kiện SPEC §6.4.2/§6.10; CHECK; FK `invocation_id` nullable `RESTRICT`; **không**
  FK sang bảng module khác). Đợt 6 vào `dev` trước ⟹ đợt 6 dùng `20261213…` (thấp hơn) — đợt 5 không phải đổi; ngược lại theo `DB-15` (`DB-15`). Khai chủ bảng ở `PRISMA_MODEL_OWNER`.
- **Produces:** `AiFeature` +2; `InvocationContentRecord.context/parsed` union theo `feature` + `invocation-legacy-v1.types.ts`; `aiInvocationEvent(kind, …)` ở
  `invocation-audit-event.mapper.ts` (thay `queue-summary-audit-event.mapper.ts:70-81`); `RUN_STUCK_AFTER_MS` ở `invocation/`; **dời thêm** `SUMMARY_ERROR_CODES` (`queue-summary.types.ts:14-27`, + `AI.QUEUE_EXPIRED`) ⟹
  `invocation/invocation-error-codes.ts`, ánh xạ `AI.DISABLED`/`AI.PROVIDER_UNAVAILABLE` (`queue-summary.http-errors.ts:24-37`) ⟹ `invocation/invocation.http-errors.ts`, hàm gập
  NFKC (`queue-summary-output.policy.ts:207-233`) ⟹ `invocation/text-fold.policy.ts` (tóm tắt import lại từ đây tới T6); `ProviderModeService.current(feature)`
  (từ `queue-summary.service.ts:155-163`); `sourceRevisionOf(subjectKind, subjectId, fingerprint, attempt): string`; `RequestAnalysisRepo` (`findLive`,
  `insertPending` — `ON CONFLICT … DO NOTHING` rồi đọc dòng sống, `hasAnyForSubjects(subjects: { kind: 'REQUEST' | 'TICKET' | 'GROUP'; id: string }[])`, `latestFailed(subject, fingerprint)`, `claimNext()` — câu tự commit `FOR
UPDATE SKIP LOCKED … AND status='PENDING'` lọc `not_before <= now()`, `attachInvocation(tx, id, invocationId)`; `AiInvocationRepo.insertRunning(tx, input & { startedAt })` (mới — `markRunning` `invocation.repo.ts:124-131` không nhận tx), `finish` (`WHERE status='RUNNING'`),
  `releaseToPending(id)`, `expireRunning()`, `expirePending()`), `InvoiceReadingRepo` (cùng bộ + `findOwned`, `completedByDocumentIds`).
- **Test trước:** codec round-trip mỗi feature + đọc bản v1 cũ; purge mọi feature; integration schema: unique có điều kiện (`23505` khi hai dòng sống cùng dấu vân tay;
  được khi dòng cũ `FAILED`), CHECK `23514`; hai connection `claimNext` cùng lúc ⟹ hai dòng khác nhau hoặc một `null`; `not_before` tương lai ⟹ không nhận;
  `sourceRevisionOf` hai subject khác nhau cùng dấu vân tay ⟹ khác nhau.
- **Kiểm giữ:** spec tóm tắt hiện có xanh không đổi kỳ vọng sau khi dời.

### T3 — XS (tech) — tầng `ai-assist` (Tự chốt T10)

- Chuyển `'ai-assist'` sang mảng cùng `'dashboards'` (`scripts/arch/tiers.cjs:9,13`); cạnh `requests → devices` ở `SAME_TIER` đã do B2 thêm (gộp giữ cả hai dòng);
  sửa bảng tầng; `pnpm arch:check`, `pnpm arch:graph` exit 0.

### T6 — S (tech) — gỡ tóm tắt hàng đợi (sau B7 xanh trên CI)

- Theo bảng 3.1 và SPEC §6.11. Lần gọi `ACCESS_REQUEST_QUEUE_SUMMARY` cũ vẫn đọc qua `aiInvocationContentGet` (schema đọc v1 của T4).
- Bước cuối T6: `git grep -n "queue-summary" src test` **rỗng** (mọi thứ còn dùng đã dời sang `invocation/` ở T4).
- `test/http/platform/openapi-presentation.http-spec.ts:293`: **mỗi gói thêm/gỡ route tự đặt** = số hiện tại + route thêm − gỡ (B7 +3, B9 +1, B11 +2, B8 +1, T6 −3 ⟹ 479
  → 482 → 483 → 485 → 486 → 483); gói dừng không kéo dây chuyền; gộp đợt 6 rút gọn (+3) ⟹ 486.
- **Test trước:** http 404 cho 3 route; integration đọc nội dung lần gọi cũ 200; gate `audit-action-catalog` (nếu có) xanh **và** bảng `AUDIT_ACTION_CALLEES`
  không còn trỏ `queue-summary/` (SPEC §9). Ghi đếm `it` trước–sau.

### T5 — M (tech, tùy chọn, Tự chốt T12) — BullMQ qua outbox

- `request_analyses` làm `RelaySource`; hàng `'ai-analysis'` `concurrency: 1`; consumer gọi facade `ai-assist`; giữ luật kẹt/thử lại của B9. Chỉ khi Cổng 2 xong.

### B1 — S (biz) — câu đối chiếu trong `policies`

- **Produces:** `CROSS_CHECK_ITEMS: Readonly<Record<string, 'SAME_GROUP_HELD'>>` + chữ chuẩn từng câu (Bộ chính sách dòng 102/128); `ChecklistVerdict.answers[].crossCheck?`;
  `PolicyChecklistApi.record(…, crossCheckResults?: { subjectId: string; lineEmployeeId: string | null; questionCode: string; systemResult: 'PASS' | 'FAIL' |
'NOT_CHECKED'; confirmedNote: string | null }[])`; `PolicyChecklistApi.hasConfirmedCrossCheck(requestId, { lineEmployeeIds? }, tx?)` (lần 1.2 `APPROVE` mới nhất — **B1 làm**, B5 dùng; B5 chỉ thêm nếu B1 đã chạy theo bản 1.8);
  luật thư viện (`library-content.policy.ts:22-33`): mã câu đối chiếu **có mặt** ở phiên bản mới (kể cả thêm lần đầu, bỏ rồi thêm lại) ⟹ chữ phải đúng chữ chuẩn và
  `check:'PERSON'`, khác ⟹ `POLICY_LIBRARY.CROSS_CHECK_TEXT_FIXED` (mã đặt theo `library.errors.ts`; W5A-5); bỏ câu vẫn được.
- **Test trước:** `1.2-08`/`1.7-08` đúng chữ chuẩn, `PERSON`; chỉ đánh dấu khi câu có trong phiên bản đang áp; codec ghi/đọc (cả `lineEmployeeId`) + bản ghi cũ; đổi chữ ⟹
  từ chối; bỏ câu ⟹ nhận; bỏ rồi thêm lại với chữ khác ⟹ từ chối; thêm lại với `SYSTEM` ⟹ từ chối; `hasConfirmedCrossCheck` lấy lần 1.2 mới nhất.

### B2 — M (biz) — luật `SAME_GROUP_HELD` + chế độ chấm (thuần + đọc lô)

- **Produces:** `CatalogApi.similarPlanIdsOf(planIds, { includeSameApplication: true }, tx?): Promise<Map<string, { planIds: string[]; truncated: boolean }>>` (một
  truy vấn; nhóm _Khác_ loại như `plan.repo.ts:324`; trần 500 mỗi gói — `similar-seats.service.ts:16`; W5A-7); `LicensingApi.personalHoldingsIn(pairs: { key;
employeeId; planIds }[], day, tx?)` (một truy vấn, `PERSONAL` — `assignment.repo.ts:378-393`); **W5A-8:** `DevicesApi.devicesHeldBy(employeeIds, day, tx?):
Promise<Map<string, string[]>>` (mới, cạnh `holderRegistrationIds` `devices.api.ts:105`, dùng `RegistryRepo` đã tiêm), `LicensingDeviceActivationApi.openPlansOfDevices(deviceIds, tx?):
Promise<Map<string, string[]>>` (mới, bản lô của `openOfDevice` `:62`); `heldPlansOf(pairs)` gộp hai nguồn **khóa theo `key`** (`requestId` hoặc
  `requestId:lineEmployeeId`); `evaluateCrossChecks(...)` — `truncated` ⟹ `NOT_CHECKED` + `DATA_MISSING`; `findMismatches(results, confirmations, decision)` (thuần; chỉ
  `APPROVE` — W5A-2; khóa `(requestId, lineEmployeeId ?? '', questionCode)`); `PolicyCrossCheckService.check(tx, { stepCode, items: { requestId, lineEmployeeId? }[],
answers, confirmations, mode })`; `PolicyCrossCheckUnconfirmedError` ⟹ 422.
- **Test trước:** SPEC §8.1 dòng 1 (`it.each`) + `cross-check-device-bound.integration-spec.ts` (máy có phần mềm gắn máy cùng nhóm ⟹ `FAIL`; máy đã thu về ⟹ `PASS`);
  Trọng tâm 4 (20 Request ⟹ số truy vấn cố định); một người 6 gói ⟹ 6 kết quả khóa theo `requestId`; > 500 gói cùng nhóm ⟹ không chấm.

### B3 — M (biz) — xác nhận lần hai bước **1.2** (lẻ + phiếu need)

- `NeedDecisionService.decide(actor, id, input, judged?, crossCheck)` — `crossCheck` bắt buộc; route lẻ truyền `ENFORCE`; `TicketNeedDecisionService` chấm trước mọi mục
  (Tự chốt T19) rồi truyền `COLLECT`; ánh xạ `PolicyCrossCheckUnconfirmedError` ⟹ `SKIPPED CROSS_CHECK_UNCONFIRMED` + `mismatches` ngay tại `:91-100`. Route Request
  nhóm không gọi `decide` (`need-decision.service.ts:98`; `group-need-decision.service.ts:127-137` tự chấm) ⟹ nhóm làm ở B12 (W5A-1). Thân: `confirmations?`,
  `analysisId?` (Tự chốt T20). Một audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` mỗi Request có xác nhận.
- **Test trước (`it.each`):** lẻ: (A) `APPROVE` + _Có_ ở `1.2-08` lệch ⟹ 422 + `mismatches[0] = {requestId, questionCode:'1.2-08', factCode, heldPlanName,
groupName}`, 0 dòng `decision_checklists`; (B) gửi lại kèm xác nhận ⟹ 200, `systemResult='FAIL'`, `confirmedNote`, 1 audit; (C) `PASS` ⟹ như cũ; (D) `RETURN`/`REJECT`
  ⟹ không chấm; (E) dữ liệu đổi giữa hai lần; (F) mobile cùng route. Phiếu: 3 mục (1 lệch) ⟹ không ghi mục nào, `CROSS_CHECK_UNCONFIRMED` + 2 `CROSS_CHECK_PENDING`;
  gửi lại kèm xác nhận ⟹ 3 `APPROVED`. Spec đợt 4 của phiếu xanh không đổi kỳ vọng.
- Phiếu chỉ chấm mục **đã qua guard** (`ticket-need-decision.service.ts:56-82`); mục bị chặn giữ lý do cũ, không `mismatches` (SPEC §6.2(8)). Audit/cờ chỉ khi ghi thành công.
- **Kiểm giữ:** guard của `need-decision.service.ts:57-110`, `ticket-need-decision.service.ts:41-100`.

### B4 — M (biz) — xác nhận lần hai bước **1.7** (lẻ + phiếu spend + lô)

- `SpendDecisionService.decide(…, crossCheck)` bắt buộc; route lẻ `ENFORCE`; phiếu spend + lô chấm trước mọi mục rồi `COLLECT`; lô `RETURN` ⟹ `SKIP`;
  `spendItemOutcome` (`spend-item-outcome.policy.ts:46-60`) thêm ánh xạ lỗi mới cho cả `BATCH` và `TICKET`. Thân như B3,
  lô ≤ 50.
- **Test trước:** như B3 cho 1.7 lẻ + phiếu; lô 2 Request (1 lệch) ⟹ không ghi, `results` giữ thứ tự cũ; lô `RETURN` ⟹ không chấm; spec lô cũ xanh không đổi kỳ vọng.
- `analysisId` (T20) vào audit quyết định 1.7: sửa recorder **chỉ** để truyền `analysisId` (`spend-decision-recorder.service.ts:71-81`,
  `spend/spend-decision.policy.ts:66`); recorder cũng chuyển `crossCheck` xuống cho B5 mang cờ.
- Audit `CROSS_CHECK_OVERRIDDEN` + cờ chỉ khi kết quả `DECIDED` + `APPROVED` (ca `RECHECKED_RETURNED_TO_*` — `spend-item-outcome.policy.ts:53-55` — không ghi).
- Lô/phiếu chi chỉ chấm mục **đã qua guard** (`spend-batch-decision.service.ts:51-54,82`); `GROUP_NEEDS_LINES` và lý do cũ ưu tiên hơn `CROSS_CHECK_PENDING`.
- **Kiểm giữ:** guard của `spend-decision.service.ts:55-190`, `spend-batch-decision.service.ts:55-125`.

### B5 — M (biz) — cờ Finance (Tự chốt T11)

- Migration M2. `holdForRequest` input thêm `flags?: ('APPROVED_DESPITE_CROSS_CHECK')[]`. Cờ đi trong bộ nhớ `decide` → recorder (`:70`) → `effects.hold(…, flags?)`
  (tùy chọn) → `holdForRequest`. `group-line-decisions/group-spend-hold.service.ts:41` **mang** cờ khi có người được duyệt ở 1.7 đã xác nhận (1.7, hoặc 1.2 trước đó
  qua `hasConfirmedCrossCheck(requestId, { lineEmployeeIds })` — chỉ người được duyệt ở 1.7). `holdYearStart` (`budgets/budget/commitment.repo.ts:234-253`) mang cờ qua
  `hasConfirmedCrossCheck`. Tiền năm nay 0 (`spend-effects.service.ts:63-75`) ⟹ không cam kết, cờ chỉ ở audit. `budgetCommitmentList` trả `flags[]` chỉ cho FINANCE,
  MANAGER `[]`.
- **Test trước:** duyệt 1.7 có xác nhận ⟹ `flags = ['APPROVED_DESPITE_CROSS_CHECK']`; xác nhận ở 1.2, 1.7 sạch ⟹ có cờ; nhóm: người được duyệt có xác nhận ⟹ có cờ,
  người bị từ chối có xác nhận ở 1.2 ⟹ không; cam kết đầu năm ⟹ có cờ; tiền năm nay 0 ⟹ không dòng cam kết, có audit; MANAGER đọc ⟹ `flags: []`.

### B6 — M (biz) — gom căn cứ theo vai

- **Produces:** `RequestsDecisionFactsApi.factsOf(employeeId, requestIds, tx?)` (chỉ Request người gọi giữ bước mở; dùng `PolicyCrossCheckService` cho `SAME_GROUP_HELD`);
  `RequestsDecisionFactsApi.openStepsPage(employeeId, skip, take)` (cho #3); `RequestsDecisionFactsApi.openStepsAfter(cursor: { createdAt: string; stepId: string } |
null, limit: number): Promise<{ items: { stepId; requestId; organizationId; stepKind: 'NEED' | 'SPEND'; assigneeEmployeeId; assigneeAppUserId; ticketId: string |
null; isGroup: boolean }[]; next: { createdAt; stepId } | null }>` (chỉ bước đang mở có người giữ có tài khoản; cho vòng quét B9); `AnalysisFactsService.collect(actor, requestIds)`; `filterByRole(facts, role)` (thuần). Thêm 3
  khóa công tắc (`AI_APPROVER_ASSIST_ENABLED`, `AI_INVOICE_READING_ENABLED`, `AI_FINANCE_RECONCILIATION_ENABLED`). B6 thêm `RequestsModule: RequestsDecisionFactsApi` vào `PUBLIC_CONTRACT_EXPORTS`
  (`test/gates/module-graph.gate-spec.ts:60`, kiểm ở `:268-269`).
- **Test trước:** `analysis-visibility.policy.spec.ts` (vai × căn cứ); Trọng tâm 4; Request nhóm ⟹ đánh dấu `GROUP` (B13 thẻ theo người — W5A-6).

### B7 — M (biz) — luật mức + route #1, #2, #3

- **Produces:** `findingsOf(facts, readings | null)`, `levelOf(findings)`, `sentenceOf(finding, facts)`; `DecisionAnalysisService.forRequest|forTicket|list`; lỗi 404/403/422.
  Đọc `request_analyses` (bảng rỗng ⟹ `modelStatus` `OFF`/`PENDING` theo công tắc, chưa xếp việc — B9 thêm).
  #3 nhận `level?` (danh sách, `NO_ISSUE_FOUND|CONSIDER|ASK_MORE`) — lọc trước khi phân trang, trần 200 bước, vượt ⟹ `truncated: true` (SPEC §6.5). Mọi test bật/tắt
  công tắc AI dùng `setAiSwitch` (SPEC §9).
- **Test trước:** bảng §6.3.2; `policyPassed` theo `QĐ-117d`; integration S1, S3 + Trọng tâm 3; http shape + 403/404/422.

### B8 — S (biz) — F5 (Tự chốt T14, T15)

- **Produces:** `RequestsPurchaseInvoiceReadApi.reconciliationSource(id)`; `reconciliationOf(source, fileReading | null): ReconciliationRow[]`; route #5.
- **Test trước:** `it.each` từng trường; không F4 ⟹ `file = null`; công tắc tắt (hoặc `AI_ENABLED=OFF`) ⟹ vẫn hai cột; không phải Finance ⟹ 403; integration
  `invoice-reconciliation.integration-spec.ts`: F4 `COMPLETED` + công tắc bật ⟹ ba cột + tô `fileMismatch` khi `VERIFIED` khác IT nhập (W5A-10), `NEEDS_CHECK` không tô; nhiều
  tệp ⟹ tệp `position` nhỏ nhất có bản đọc; `SUBSCRIPTION`/`LICENSE_LOT` ⟹ ô cam kết `null`; F5 qua `documentId`.

### B9 — M (biz) — phần model của thẻ

- **Consumes:** T1, T4; B6 `RequestsDecisionFactsApi.openStepsAfter`. **Produces:** `fingerprintOf(context, contextVersion, providerMode): string` (sha256 của JSON ngữ
  cảnh gửi model, khóa sắp xếp; gồm `stepKind`, `replyNote`); `composeAnalysisContext(facts, role)` (cắt theo code point); `postCheck(context, parsed)` (H1–H5) +
  `toStoredReadings(…)` (đổi `R001`/`F01` sang `requestId`/`factCode`/`lineEmployeeId`); `AnalysisRunService` (SPEC §6.4.2): quét bước mở mỗi `ANALYSIS_SCAN_MS = 30 000`
  (ánh xạ bước → subject `REQUEST`/`TICKET`/`GROUP`, lọc `hasAnyForSubjects`; bước mới trước, nhiều trang tới trần 10/nhịp; bước đóng lúc nhận việc ⟹
  `DONE` + `AI.SOURCE_STALE`), `latestFailed` trước khi chèn, `claimNext` (F4 trước), một tx `insertRunning` `ai_invocations` (actor = người giữ bước lúc nhận việc,
  `source_revision = sourceRevisionOf(…)`) + nội dung + `attachInvocation`, rồi gọi mạng; `finish` `WHERE status='RUNNING'`; kẹt ⟹ `AiInvocationRepo.expire` cùng tx;
  `NO_VALID_OUTPUT` ⟹ `DONE` + `readings=null`; thử lại `attempt=2` với `not_before = now()+30 s`; warm-up `/v1/warmup` không chờ khi có việc sau ≥ 60 s nghỉ; tắt êm (trả
  dòng về `PENDING`); `runOnce()`, `AI_ANALYSIS_LOOP_ENABLED`, `Clock`. **Không** extension point, **không** ghi gì trong tx giao bước, **không** `consume` hạn mức.
  Feedback #4 (T13).
- **Test trước:** fingerprint (đổi số tiền ⟹ không đổi; đổi lý do/`replyNote`/`stepKind` ⟹ đổi), postcheck (`adversarial-*`), property N3; integration
  `decision-analysis-model` + `decision-analysis-scan` (client **mock**): dedup, `same-fingerprint-two-requests` (K1), quét bắt bước mới + bước worker giao lại,
  `NO_VALID_OUTPUT` không chạy lại, `attempt=2` hỏng ⟹ dừng tới khi đổi lý do, `restart`, `two-runners`, `cold-queue-20` (mock 504 ở 105 s lần đầu ⟹ thử lại sau 30 s),
  warm-up một lần, kết quả đến sau kẹt ⟹ bỏ, F4 chen trước, tắt tiến trình giữa lời gọi ⟹ dòng về `PENDING`, công tắc tắt khi đã `DONE` ⟹ `OFF`, feedback #4 theo vai,
  #3 `total=0`, S6.
- **Đột biến (tay, `git restore` sau):** `levelOf` hạ mức ⟹ property đỏ; bỏ kiểm chuỗi con H2 ⟹ adversarial đỏ; bỏ `SKIP LOCKED` ⟹ `two-runners` đỏ; bỏ `subject_id`
  khỏi `source_revision` ⟹ `same-fingerprint-two-requests` đỏ; bỏ `latestFailed` ⟹ ca dừng đỏ.

### B10 — S (biz) — gỡ khóa cũ + seed + README (sau T6)

- Gỡ `AI_ACCESS_REQUEST_SUMMARY_ENABLED`; seed: chính sách có `1.2-08`/`1.7-08` (Tự chốt T24 = A), hồ sơ demo đủ ca; hiệu chỉnh `REASON_MIN_CHARS` (W5A-3); sửa
  `operating-parameters-http.integration-spec.ts:173,412` — ghi tỷ lệ
  `ASK_MORE` vào `pkg/B10.md`; README hai module.
- **Test trước:** definitions không còn khóa cũ; bước seed unit.

### B11 — M (biz) — F4 (route hóa đơn hiện có; sau B9)

- **Consumes:** T1 `readInvoice`, T2, T4 `InvoiceReadingRepo`, vòng chạy B9 (F4 ưu tiên). Ánh xạ trường theo route hiện có (`purchase-invoice.dto.ts:28-99`, SPEC
  §6.10); chỉ điền sẵn hóa đơn **một dòng**, nhiều dòng ⟹ danh sách để IT nhập, không ô _Đơn vị xuất hóa đơn_ (W5A-11); không sửa `requests/purchase-invoice/**`.
- **Produces:** `spanToValue(span, kind, locale)`; `InvoiceReadingService.create|get` (POST lần hai cùng tệp ⟹ bản cũ); routes #6, #7; cột F4 của F5 (`invoice-reconciliation/reconciliation.policy.ts`, sau B8); chạy trong API qua
  hàng tuần tự của B9.
- **Test trước:** span (số/ngày mơ hồ, span ngoài `sourceText`, bốn đối chiếu); integration (client mock): 404 tệp người khác, 422 > 5 MiB, 403 công tắc, 429, 422 dịch
  vụ ⟹ `NOT_READABLE`, POST lần hai (trả bản cũ, **không trừ lượt**), quyền kiểm trước hạn mức; **S5** — C
  `test/integration/ai-assist/ai-account-rate-limit.integration-spec.ts` (Redis thật: lần 21 trong giờ ⟹ 429 `AI.RATE_LIMITED`; Redis không tới ⟹ dự phòng, không 5xx).

### B12 — M (biz) — Request nhóm: đối chiếu + xác nhận lần hai theo dòng (W5A-1; sau B4)

- **Consumes:** B2 `PolicyCrossCheckService.check` (`key = requestId:employeeId`), B1 `record(…, crossCheckResults)`. Cờ Finance của nhóm thuộc **B5** (ngay sau B12):
  B5 thêm truyền `flags` ở `group-line-decisions/group-spend-hold.service.ts:41`.
- **Produces:** thân `lineNeedDecisionBodySchema`/`lineSpendDecisionBodySchema` thêm `confirmations?: [{ employeeId, questionCode, note? }]` (≤ 100), `analysisId?`;
  chấm sau `checklists.judge` cho dòng `APPROVE`; lệch ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED` (`details.mismatches[].employeeId`), không ghi gì; audit có `employeeIds`.
- **Test trước:** SPEC §8.1 dòng `cross-check-group` (`it.each`); spec nhóm cũ (`group-need-decision.service.spec.ts`, `group-spend-*.spec.ts`) xanh không đổi kỳ vọng.
- **Kiểm giữ:** guard của `group-need-decision.service.ts:60-150`, `group-spend-checklist.service.ts:37-75` (LINES_MISMATCH, reason, HAS_NO).

### B13 — S (biz) — Request nhóm: thẻ theo người + dòng hàng đợi (W5A-6; sau B9)

- **Produces:** #1 `?employeeId=` (bắt buộc với nhóm ⟹ 422 `DECISION_ANALYSIS.EMPLOYEE_REQUIRED`; ngoài dòng ⟹ 404; Request một người có `employeeId` ⟹ 422
  `VALIDATION_ERROR`); `RequestsDecisionFactsApi.factsOf` trả căn cứ theo (Request, người); ngữ cảnh model `GROUP` (≤ 12 cặp người–căn cứ); #3 mỗi người một dòng.
- **Test trước:** SPEC §8.1 dòng `decision-analysis-group`.

## 6. Gói repo AI (agent khác; nhánh `feat/contract-v2`)

Khuôn: đọc SPEC §5, §7; test đỏ ⟹ code ⟹ `uv run ruff check . && uv run pytest -q`; `-m modal` theo **E1–E6**; push nhánh, không merge `main`.

| Gói  | Cỡ  | Việc                                                                                                                                       | Test trước                                                                           | Phụ thuộc                      |
| ---- | --- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------ |
| AI-1 | S   | `AI_APP_NAME` (dev/demo), `ModalRunner(app_name)`, ghim digest `LLAMA_IMAGE`, marker `modal`, README mục test Modal + E1–E6                | `test_front.py` app name; `pytest -q` không chạy ca `modal`                          | Cổng 0                         |
| AI-2 | S   | `contract_v2.py` (record theo mẫu khóa) + chép vàng nguyên byte (không sửa `.gitattributes` — C0 sở hữu)                                   | `test_contract_v2.py` parse vàng, sha256 = manifest                                  | C0                             |
| AI-3 | M   | `/v2/analyses/access-request`: prompt `ara-prompt-v1`, `schema_v2.py` (thuộc tính có tên), stub v2, `max_tokens`; smoke 12 ca trên app dev | `test_analysis_app.py`, `test_schema_v2.py`, `test_grammar_contract.py` (`-m modal`) | AI-2                           |
| AI-4 | M   | `/v2/extractions/invoice`: `pypdf` ghim, trần 5 MiB/3 trang/12 000, 422, prompt `inv-prompt-v1`, thân ≤ 7 MiB riêng route; smoke F4        | `test_invoice_app.py` (PDF tổng hợp), ca âm 422, span ⊂ `sourceText`                 | AI-2                           |
| AI-5 | S   | gỡ v1 (`/v1/summaries/…`, `contract.py`, prompt v1, eval v1 — giữ báo cáo cũ)                                                              | `test_app.py` 404 route cũ                                                           | BE T6 đã deploy + Owner đồng ý |

## 7. Cổng CI (BE)

- [ ] **G1.** Mỗi gói có `pkg/<gói>.md` + push; tự đọc diff, đối chiếu ca SPEC → test → `file:line` (LUẬT 6).
- [ ] **G2.** Owner gộp hai làn vào `int/redesign-w5a`; xung đột chỉ ở file §3.2 ⟹ giữ mọi dòng; khác ⟹ dừng.
- [ ] **G3.** `pnpm prisma:generate && pnpm openapi:export && pnpm arch:graph && pnpm arch:routes`; bộ kiểm nhanh đủ (`pnpm lint`).
- [ ] **G4.** `gh workflow run ci.yml --ref int/redesign-w5a`; đỏ ⟹ `gh run view <id> --log-failed`; phân loại **theo từng test** so với run nền cổng 0: test mới đỏ ⟹ gói
      sở hữu sửa; xanh-nền mà đỏ ⟹ hồi quy; đỏ cả nền ⟹ nợ, ghi `FIX-TEST-w5a.md` (tên test, run nền, lý do thật); spec "nợ cũ" mà số test đỏ tăng ⟹ giải thích từng
      test (LUẬT 21).
- [ ] **G5.** Đóng cổng khi bảng _Cổng_ §1 đủ; PROGRESS; báo Owner.

## 8. Rủi ro

| Rủi ro                                                 | Mức        | Giảm                                                                             |
| ------------------------------------------------------ | ---------- | -------------------------------------------------------------------------------- |
| F5 đọc bảng hóa đơn                                    | trung bình | facade đọc riêng (B8); B11 bước 0                                                |
| Gate danh mục audit đợt 6 đỏ vì action mới / action gỡ | cao        | bên vào sau thêm dòng; T6 và B3 kiểm gate                                        |
| Khởi động lạnh GPU                                     | cao        | mức tạm ngay; thử lại một lần; `/v1/warmup`; `AI_DEMO_WARM=1` chỉ buổi demo      |
| Model gắn nhãn sai nghĩa                               | trung bình | chỉ làm nặng mức; cụm trích cạnh căn cứ; nút _Sai_                               |
| Lệch contract hai repo / CRLF đổi byte                 | trung bình | vàng + manifest + `.gitattributes -text`                                         |
| Chi phí Modal                                          | trung bình | E2–E5                                                                            |
| B3/B4 đổi chữ ký `decide` dùng chung                   | trung bình | tham số bắt buộc ⟹ `typecheck` bắt mọi nơi gọi; spec đặc tả đợt 4 xanh không đổi |

## 9. Tự rà (`superpowers:writing-plans`)

- **Phủ SPEC:** §5 ⟹ C0, T1, AI-2…AI-4; §6.2 ⟹ B1–B5, B12; §6.3 ⟹ B6, B7; §6.4 ⟹ T4, B9 (+T5); §6.5 ⟹ B3, B4, B7–B9, B11; §6.6 ⟹ T2, B9, B11; §6.7 ⟹ T4, B3, B9;
  §6.8 ⟹ B6, B10; §6.9 ⟹ B8; §6.10 ⟹ B11, AI-4; §6.11 ⟹ T6, B10, AI-5; §6.12 ⟹ T4, B5; §7 ⟹ AI-1…AI-5; §8 ⟹ cột _Test trước_.
- **Kiểu nhất quán:** `AccessRequestAnalysis*V2`, `InvoiceExtraction*V2` (T1) ở T4, B9, B11; `RequestAnalysisRepo`, `InvoiceReadingRepo`, `ProviderModeService`,
  `aiInvocationEvent` (T4) ở B9, B11, T6; `CROSS_CHECK_ITEMS` (B1) ở B2–B4; `PolicyCrossCheckService.check`, `similarPlanIdsOf`, `personalHoldingsIn` (B2) ở B3, B4, B6;
  `RequestsDecisionFactsApi` (B6) ở B7, B9; `crossCheck` (B3/B4) ở B5.
- **Trọng tâm review:** 5 dòng, mỗi dòng có test ở gói sở hữu.
- **Ranh giới làn:** không file nào ở cả hai làn ngoài §3.2 (`ai-service/`, `invocation/`, `queue-summary/`, `ai-assist.prisma`, `requests-ai-source.api.ts`, ba file
  `test/support` AI chỉ làn kỹ thuật; `parameter-definitions.policy.ts`, `licensing.api.ts`, `catalog.api.ts` chỉ làn biz).
