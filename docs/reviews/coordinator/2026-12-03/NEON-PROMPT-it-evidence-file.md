# Prompt code — gói "bằng chứng IT Admin có tệp" (it-evidence-file, SPEC/PLAN 2.3)

> **Người làm: Bảo** (qua Neon hoặc công cụ riêng). Owner dán nguyên văn phần dưới.

---

Bạn code gói **it-evidence-file** cho BE đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước (đủ, theo thứ tự)

Tài liệu **chỉ có trên nhánh `origin/docs/specs-2026-12-03`**, **không** có trên `origin/dev` (nên cũng không có trong worktree code). Đọc từ nhánh docs bằng một trong hai cách:

- worktree chỉ để đọc: `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/specs-read origin/docs/specs-2026-12-03` (detached; không sửa, không commit ở đây;
  xóa khi xong bằng `git … worktree remove D:/FPT/FALL2026/Code/specs-read`);
- hoặc từng file: `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/specs-2026-12-03:docs/reviews/packages/it-evidence-file-2026-12-03/SPEC.md`.

Đường dẫn dưới tính từ `docs/reviews/` của nhánh docs:

1. `coordinator/2026-12-03/DECISIONS.md` mục "Owner chốt 03/12 — bằng chứng IT Admin có tệp" (và `coordinator/2026-12-02/DECISIONS.md:141-150`).
2. `packages/it-evidence-file-2026-12-03/SPEC.md` **2.3**: bảng 31 chỗ / 24 route (§3.2), mã lỗi chung (§5), migration (§6), hành vi EF-xx (§7), test đỏ dự kiến (§11.2), phát hành (§12.1).
3. `packages/it-evidence-file-2026-12-03/PLAN.md` **2.3**: Global Constraints, Review Focus, T1–T23, checkpoint CK-1…CK-3.
4. `packages/it-evidence-file-2026-12-03/OPEN-QUESTIONS.md` (D-1…D-6 Owner chốt 03/12), `REVIEW-opus.md` (đủ, gồm "Lượt 2" và "Lượt 3"), `REVIEW-APPLIED.md`.
5. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:incremental-implementation`, `superpowers:systematic-debugging` khi đỏ lạ,
   `superpowers:verification-before-completion`; migration theo `/create-migration`; kiểm nhanh theo skill `be-quick-check`. Không dùng Claude Code thì đọc tay
   `D:/FPT/FALL2026/Code/it-evidence-file/.claude/skills/create-migration/SKILL.md` và `…/.claude/skills/be-quick-check/SKILL.md`. Đầu báo cáo liệt kê skill đã đọc/dùng.

**Phạm vi:** chỉ repo BE. **FE ngoài phạm vi** — không mở repo FE; T23 chỉ viết ghi chú FE trong nhánh code.

## Nhánh và worktree

- Tạo worktree **riêng**, không đụng working tree chính `D:/FPT/FALL2026/Code/BE-dev-software-license-management` (Owner đang dùng nhánh khác):
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/it-evidence-file -b feat/it-evidence-file-required origin/dev`. Mọi lệnh dưới chạy trong `D:/FPT/FALL2026/Code/it-evidence-file`.
- PLAN ghi tên nhánh `feat/it-evidence-file`; **dùng tên `feat/it-evidence-file-required`** (chốt của điều phối).
- Bước 0 của PLAN: `pnpm install --frozen-lockfile && pnpm typecheck` xanh trước khi sửa; **tạo mới** `D:/FPT/FALL2026/Code/it-evidence-file/docs/reviews/packages/it-evidence-file-2026-12-03/PROGRESS.md`
  (thư mục chưa có trên nhánh code; chỉ tạo `PROGRESS.md` và `OVERNIGHT-DECISIONS.md` ở đây, **không** chép SPEC/PLAN sang) và ghi sha gốc + `ls prisma/migrations | tail -3`. Migration cuối của `dev` mới hơn `20261222…` ⟹ đổi ngày migration, giữ hậu tố.

## Cách làm

- Làm **đúng thứ tự PLAN** T1 ⟹ T23, dừng ở từng checkpoint (CK-1 kiểm local; CK-2 CI lần 1; CK-3 CI xanh + seed thật). T4…T14 chỉ cần T1–T3, làm tuần tự theo số.
- **TDD:** mỗi task viết test đỏ trước, chạy thấy đỏ, rồi code, rồi xanh. Mỗi luật mới có spec **assert `error.code`** (và `details` với `EVIDENCE_FILE_REQUIRED`).
- **Guard rules:** không đổi nghiệp vụ ngoài SPEC; refactor giữ mọi kiểm tra cũ; spec đặt cạnh file; không xóa test — test cũ đỏ vì luật đổi thì **đổi kỳ vọng** theo SPEC §11.2.
- **Quyết định Owner chốt 03/12 (làm đúng, không tự đổi):** D-1 một bộ tệp chung khi hoàn tất thu hồi; D-2 hẹp — đóng Request/dòng chỉ đòi tệp khi có tác vụ cấp cần
  hủy, không tác vụ + tệp ⟹ `EVIDENCE_FILE_INVALID` `NOT_APPLICABLE` (T7); D-3 — `deviceVoid`, `saasIssueMarkDuplicate`, `subscriptionLineSeatCorrection` **cũng bắt buộc tệp** (T12–T14);
  D-4 lý do quyết định trong hệ thống và dừng thu thập không đổi; D-5 người báo SaaS xem tệp + câu chuẩn; D-6 hẹp — đọc tệp theo người phụ trách qua `EvidenceReadAccess`, ngoài phạm vi ⟹ 404 (T3); máy dùng `judgeDeviceActor` với người giữ hiện tại, máy trong kho ⟹ mọi IT Admin (T11).
- Phát hành mặc định một đợt BE + FE: làm đủ các Step "bật". Code ghi `NULL` vào cột chữ chỉ ở Step "bật" (PLAN Global Constraints) để còn tách PR nếu điều phối yêu cầu.

## Kiểm tra

- Mỗi task: `pnpm typecheck` · `pnpm exec eslint <file đã đổi>` · `pnpm rules:check` · `pnpm arch:check` · `pnpm jest <spec unit liên quan>`; task có route thì thêm
  `pnpm test:http -- <tên>`, task migration/gate thì `pnpm test:gates`.
- **Không chạy full suite local** (integration/e2e/flows). Integration chạy trên **CI GitHub**: `gh workflow run ci.yml --ref feat/it-evidence-file-required` ở CK-2, sau T16–T19, và CK-3.
- **CK-3:** vòng **seed thật** (seed v5b) trên DB Docker tạm theo `docs/guides/seed.md` (compose riêng, xóa sau khi xong); mọi bước seed xanh, các chỗ SPEC §10 đọc lại ≥ 1 tệp;
  `pnpm openapi:export` + `pnpm arch:docs:check` xanh.
- Không in token/secret; không chép email/tên thật vào test/seed.

## Commit, push

- Commit **nhỏ** theo task, message tiếng Anh, **không** dòng attribution/co-author. Ví dụ: `feat(evidence): shared EVIDENCE_FILE_REQUIRED error (it-evidence T1)`.
- Push nhánh `feat/it-evidence-file-required`. **Không** mở PR, **không** merge/push `dev`/`main`, **không** deploy.
- Quyết định tự chọn khi SPEC im lặng: chọn phương án an toàn nhất theo SPEC, ghi `D:/FPT/FALL2026/Code/it-evidence-file/docs/reviews/packages/it-evidence-file-2026-12-03/OVERNIGHT-DECISIONS.md` (tạo mới). Dừng và hỏi nếu phải xóa test/code
  chưa duyệt, đổi nghiệp vụ ngoài SPEC, hoặc phá dữ liệu.

## Báo cáo lại cho điều phối (Claude)

Theo **từng task** T1…T23: trạng thái (xong / dở / chặn), hash commit, file chính đã đổi, lệnh kiểm đã chạy + kết quả. Thêm:

- Kết quả từng lần CI (link run, số job xanh/đỏ, spec đỏ còn lại + nguyên nhân).
- Spec đỏ **ngoài** danh sách SPEC §11.2 và cách đã xử lý.
- Seed thật: xanh/đỏ, thời gian chạy trước/sau.
- Nội dung `OVERNIGHT-DECISIONS.md` và việc còn lại; `git -C D:/FPT/FALL2026/Code/it-evidence-file log --oneline origin/dev..HEAD`.
