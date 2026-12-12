# Prompt code — gói "Đổi gói của một người: GH-4 + thay cho + tự mở thu hồi" (plan-switch, SPEC/PLAN 2.2)

> **Người làm: Owner (qua Neon)**

> Owner dán nguyên văn phần dưới cho Neon. Owner đã chốt Q-1…Q-9 (03/12). Gói này **merge cuối** trong 4 gói 03/12 (sau `it-evidence-file`, `invoice-one-touch`, `f1-boundary-month`).

---

Bạn code gói **plan-switch** cho BE đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước (đủ, theo thứ tự)

Tài liệu **chỉ có trên nhánh `origin/docs/specs-2026-12-03`**, không có trên `origin/dev`. Đọc bằng một trong hai cách:

- worktree chỉ để đọc: `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/specs-read-plan-switch origin/docs/specs-2026-12-03` (detached; không sửa, không
  commit; xóa khi xong bằng `git … worktree remove D:/FPT/FALL2026/Code/specs-read-plan-switch`);
- hoặc từng file: `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/specs-2026-12-03:docs/reviews/packages/plan-switch-2026-12-03/SPEC.md`.

Đường dẫn dưới tính từ `docs/reviews/` của nhánh docs:

1. `coordinator/2026-12-03/DECISIONS.md` mục "Owner chốt 03/12 — đổi gói cùng phần mềm".
2. `packages/plan-switch-2026-12-03/SPEC.md` **2.2**: GH-4 (§3.1), cột mới (§3.2), cấp xong ⟹ thu hồi + thứ tự khóa + chính sách lỗi (§3.3), cùng thuê bao (§3.4), quyền theo vai (§3.6), tiền (§4),
   API + mã lỗi (§5), migration (§6), thông báo/Audit (§7), seed (§8), AC-1…AC-20 (§11).
3. `packages/plan-switch-2026-12-03/PLAN.md` **2.2**: Global Constraints, Review Focus, T1…T10, CK-1…CK-3.
4. `packages/plan-switch-2026-12-03/OPEN-QUESTIONS.md` (Owner chốt 03/12), `REVIEW-opus.md` (đủ, gồm "Lượt 2"), `REVIEW-APPLIED.md`, `RESEARCH.md` (§1–§2, để hiểu vì sao).
5. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:incremental-implementation`, `superpowers:systematic-debugging` khi đỏ lạ,
   `superpowers:verification-before-completion`; migration theo `/create-migration`; kiểm nhanh theo skill `be-quick-check`. Không dùng Claude Code thì đọc tay
   `D:/FPT/FALL2026/Code/plan-switch/.claude/skills/create-migration/SKILL.md` và `…/.claude/skills/be-quick-check/SKILL.md`. Đầu báo cáo liệt kê skill đã đọc/dùng.

**Phạm vi:** chỉ repo BE. **FE ngoài phạm vi** — T10 chỉ viết `FE-NOTES.md` trong nhánh code.

## Nhánh và worktree

- Worktree **riêng**, không đụng working tree chính `D:/FPT/FALL2026/Code/BE-dev-software-license-management`:
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/plan-switch -b feat/plan-switch origin/dev`. Mọi lệnh dưới chạy trong
  `D:/FPT/FALL2026/Code/plan-switch`.
- Bước 0: `pnpm install --frozen-lockfile && pnpm typecheck` xanh trước khi sửa; **tạo mới** `D:/FPT/FALL2026/Code/plan-switch/docs/reviews/packages/plan-switch-2026-12-03/PROGRESS.md` (chỉ tạo
  `PROGRESS.md`, `OVERNIGHT-DECISIONS.md`, `FE-NOTES.md`, `DOCS-CHANGES.md` ở thư mục này; **không** chép SPEC/PLAN sang) và ghi sha gốc, `ls prisma/migrations | tail -3`, và 3 gói
  `it-evidence-file`, `invoice-one-touch`, `f1-boundary-month` đã vào `dev` chưa (`git log origin/dev --oneline | head -20`).
- Migration: ngày **≥ `20261223`** và lớn hơn migration cuối của `dev`; enum `PLAN_SWITCH` ở migration **riêng**.
- Gói đi trước chưa vào `dev` ⟹ vẫn code từ `origin/dev` hiện có; trước lần push cuối `git fetch && git rebase origin/dev`, giải xung đột ở file chung (messages, bảng chữ thông báo,
  `ai-contract-v2.types.ts`, seed, `openapi.json`) **giữ cả hai thay đổi**, rồi `pnpm openapi:export` lại. Test hoàn tất thu hồi phải gắn **tệp bằng chứng** (luật của `it-evidence-file`) nếu
  gói đó đã vào `dev`; chưa vào thì ghi vào `OVERNIGHT-DECISIONS.md` và để test theo luật hiện hành.

## Cách làm

- Làm **đúng thứ tự PLAN**: T1 ⟹ T2 ⟹ T3a ⟹ T3b ⟹ T4 ⟹ CK-1 ⟹ T5a ⟹ T5b ⟹ T5c ⟹ T6 ⟹ T7 ⟹ CK-2 ⟹ T8a ⟹ T8b ⟹ T9 ⟹ T10 ⟹ CK-3.
- **TDD:** mỗi task viết test đỏ trước, chạy thấy đỏ, rồi code, rồi xanh. Mỗi luật mới có spec **assert `error.code`** (và `details.reason` khi có).
- **Guard rules:** không đổi nghiệp vụ ngoài SPEC; refactor giữ mọi kiểm tra cũ; spec đặt cạnh file; không xóa test. **Không** đọc/ghi `replaces_assignment_id` (R-49) cho đổi gói; test
  R-49/MF-3 hiện có không sửa số.
- **Quyết định Owner chốt 03/12 (làm đúng, không tự đổi):** Q-1 GH-4 chặn, bắt khai "thay cho", không cờ ngoại lệ; Q-2 kiểm ngân sách theo toàn bộ gói mới (không công thức mới); Q-3 hạn
  thu hồi = ngày cấp + 2 ngày làm việc; Q-4 dòng Request nhóm bị từ chối `HOLDS_OTHER_PLAN`; Q-5 chỉ ghi `DOCS-CHANGES.md` (Docs repo không sửa); **Q-6 KHÔNG làm đổi tại chỗ** — cấp đổi
  gói trên cùng thuê bao trả `409 PROVISIONING.SWITCH_SAME_SUBSCRIPTION` (T6); Q-7 `K1` trả trước: trả song song, `planSwitch.fromPaidThroughOn` cho người duyệt, không ghi hoàn tiền; Q-8 quyền
  đang có tác vụ thu hồi vẫn làm "thay cho", cấp xong chỉ thêm lý do; Q-9 quyền theo vai (chuỗi không Request + người giữ đang là Super Admin/Người duyệt chi) không tính GH-4, không bị thu hồi.
- **Điểm dễ sai (đọc kỹ SPEC):** tìm bản ghi sống bằng API **đi tới** `liveSuccessorOf` (không dùng `listRightChainsOf` — đi lùi), trả bản ghi cuối chuỗi `valid_until IS NULL` **kể cả `valid_from` tương lai**
  (gia hạn thuê bao ghi trước kỳ); khóa người thụ hưởng + tác vụ thu hồi của bản ghi sống ở móc **`beforeLock`** của `ProvisioningService.complete` (trước khi tác vụ cấp bị khóa; mẫu `claim`) —
  **không** khóa trong `ProvisioningGrantCompletion.write` (T5a) — không giữ được thứ tự này thì **dừng và báo**, không tự chuyển sang job sau commit; bảng chính sách lỗi `openRevocation` SPEC §3.3; Request tiếp tục trễ
  (`redirect`, có `toleratedSeatId`) không bị GH-4; Người duyệt chi **không** gửi Request (422 `REQUEST_PARTY.INELIGIBLE`, cổng có sẵn — không nới); T6 so đích với **mọi** bản ghi chuỗi đi tới còn giữ;
  `NOT_GRANTED` đọc qua `LicensingApi.hasPendingGrantTask`; dùng đúng `k1PaidThroughOn` (`src/core/term-limit.ts:282-292`) và `addWorkingDays` (`src/core/working-days.ts:29`).

## Kiểm tra

- Mỗi task: `pnpm typecheck` · `pnpm exec eslint <file đã đổi>` · `pnpm rules:check` · `pnpm arch:check` · `pnpm jest <spec unit liên quan>`; task có route thêm `pnpm test:http -- <tên>`;
  task migration/gate thêm `pnpm test:gates`.
- **Không chạy full suite local** (integration/e2e/flows). Integration trên **CI GitHub**: `gh workflow run ci.yml --ref feat/plan-switch` ở CK-1, CK-2, CK-3.
- **CK-3:** CI đủ job xanh; seed thật v5b trên DB Docker tạm theo `docs/guides/seed.md` (compose riêng, xóa sau khi xong) — mọi bước xanh, R49 có `planSwitch`, R55 để lại một tác vụ
  `PLAN_SWITCH` mở; `pnpm openapi:export` + `pnpm arch:docs:check` xanh.
- Không in token/secret; không chép email/tên thật vào test/seed.

## Commit, push

- Commit **nhỏ** theo task, message tiếng Anh, **không** dòng attribution/co-author. Ví dụ: `feat(requests): GH-4 one paid plan per application (plan-switch T3a)`.
- Push nhánh `feat/plan-switch`. **Không** mở PR, **không** merge/push `dev`/`main`, **không** deploy.
- SPEC im lặng: chọn phương án an toàn nhất theo SPEC, ghi `D:/FPT/FALL2026/Code/plan-switch/docs/reviews/packages/plan-switch-2026-12-03/OVERNIGHT-DECISIONS.md`. Dừng và hỏi nếu phải xóa test/code
  chưa duyệt, đổi nghiệp vụ ngoài SPEC, đụng ý nghĩa `replaces_assignment_id`, hoặc phá dữ liệu.

## Báo cáo lại cho điều phối (Claude)

Theo **từng task** T1…T10: trạng thái (xong / dở / chặn), hash commit, file chính đã đổi, lệnh kiểm đã chạy + kết quả. Thêm:

- Kết quả từng lần CI (link run, số job xanh/đỏ, spec đỏ còn lại + nguyên nhân).
- Bảng AC-1…AC-20 ⟹ tên test.
- Thứ tự khóa ở T5a: đã giữ được chưa, test AC-17 chạy mấy lần, có 40P01 không.
- Xung đột khi rebase với 3 gói đi trước và cách giải.
- Seed thật: xanh/đỏ, thời gian chạy.
- Nội dung `OVERNIGHT-DECISIONS.md`; `git -C D:/FPT/FALL2026/Code/plan-switch log --oneline origin/dev..HEAD`.
