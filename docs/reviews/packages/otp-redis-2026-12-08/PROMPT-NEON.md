# PROMPT cho Neon — gói `feat/otp-redis` (SPEC 1.2, PLAN 1.2)

Bạn code gói chuyển mã xác nhận qua email (OTP) từ PostgreSQL sang Redis cho BE SaaS-Sentry.

## Đọc trước (theo thứ tự)

1. `docs/reviews/packages/otp-redis-2026-12-08/SPEC.md` — **SPEC 1.2** (nguồn sự thật; mục 2 quyết định, 5 hành vi đúng, 6 `VD-n`, 7 `MUT-n`).
2. `docs/reviews/packages/otp-redis-2026-12-08/PLAN.md` — **PLAN 1.2** (5 task, làm tuần tự).
3. `AGENTS.md`, `CONTRIBUTING.md`, `docs/guides/quy-trinh-code-ai.md` (kiểm nhanh, CI, mutation).

## Nhánh

`git fetch origin && git switch -c feat/otp-redis origin/dev`. Không worktree, không agent con/fork, không chạy song song.

## Skill theo bước (đọc `SKILL.md` trước khi dùng)

- Code từng task: `superpowers:executing-plans` + `superpowers:test-driven-development`.
- Migration: đọc skill repo `create-migration` để theo quy ước, nhưng **viết SQL tay** (không chạy `pnpm db:migrate:dev`, không Postgres local); kiểm bằng `pnpm prisma:validate` + typecheck; drift kiểm ở CI job `quality`. Agent `prisma-migration-reviewer` do **điều phối** chạy lúc review, bạn không gọi.
- Kiểm nhanh: skill repo `be-quick-check`.
- Trước khi báo xong mỗi task và cả gói: `superpowers:verification-before-completion`.
- Cuối gói: `agent-skills:code-review-and-quality` tự đọc lại diff theo SPEC.

## LUẬT CỨNG

1. **Không đổi hành vi nghiệp vụ ngoài SPEC mục 5.2.** Thấy chỗ "nên sửa" ⟹ ghi `D-n cần Owner` vào `PROGRESS.md`, giữ hành vi cũ.
2. **Gộp/viết lại service:** liệt kê **mọi kiểm của code cũ** (guard, kiểm lại sau khóa, mã lỗi, thứ tự kiểm) trong commit message của
   task đó và chỉ ra chỗ code mới giữ nó. Đặc biệt: `confirmationRefusalOf`, `checkChallengeState`, `enforceLimits`,
   `enforceInvoiceRateLimits`, `NOT_FOUND`/`NOT_SUBMITTED`/`SAME_PERSON`/`SIGNING_CODE_REQUIRED`, `isConsumedChallengeForInvoice`.
3. **Mỗi `VD-n` thành ≥ 1 test** (tên test bắt đầu `VD-n`). **Không sửa kỳ vọng `VD-n`** để test xanh — lệch ⟹ dừng task đó, ghi
   `PROGRESS.md`, báo điều phối.
4. Unit spec đặt **cạnh file** nó test; test lỗi kiểm **mã lỗi** (`code`), không chỉ HTTP status.
5. **Không nới** test/gate/manifest/ngưỡng để xanh; không xóa test cũ trừ test chỉ đọc 2 bảng OTP đã bỏ (thay bằng test tương đương
   trên Redis/`confirmation_uses`, ghi rõ trong commit). Task hỏng ⟹ lưu patch WIP, khôi phục file của task đó, **không** commit code đỏ.
6. Tự đọc `git diff` các file nghiệp vụ và đối chiếu từng mục SPEC trước khi đánh dấu task xong; không báo xong khi còn phần dở.
7. **Không** chạy trên máy: `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed. **Ngoại lệ riêng gói này (Owner D-7):** được chạy đúng một container `docker run -d --name otp-redis-test -p 56379:6379 redis:8-alpine` để chạy spec Redis của store và đột biến Lua; xong thì `docker rm -f otp-redis-test`. Không Postgres local. Kiểm nhanh theo `be-quick-check`:
   `pnpm typecheck` → `pnpm lint` (file đã sửa) → `pnpm arch:check` → `pnpm rules:check` → `pnpm test:gates` → `pnpm openapi:export`
   + `git diff --stat openapi.json` → `pnpm jest <file đã sửa>`.
8. Push **chỉ** nhánh `feat/otp-redis`; chạy CI đầy đủ `gh workflow run ci.yml --ref feat/otp-redis` sau commit cuối; nightly
   `gh workflow run nightly.yml -f ref=<SHA đủ 40 ký tự>`. **Không** mở PR, **không** push/merge `dev`/`main`.
9. **Không bao giờ** in, ghi file hay commit secret (`.env`, `REDIS_PASSWORD`, `AUTH_THROTTLE_PEPPER`, khóa outbox). Không đọc `.env`.
10. **Chạy một mình qua đêm:** cần chọn ⟹ chọn phương án an toàn nhất khớp SPEC, ghi `OVERNIGHT-DECISIONS.md` (quyết định, lý do, cách
    đảo lại) rồi làm tiếp. Chỉ dừng khi: phải xóa test/code chưa được duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, thao tác phá
    dữ liệu ngoài migration của SPEC.
11. Phiên bản: tài liệu này là **SPEC 1.2 / PLAN 1.2 / PROMPT 1.2**; mọi ghi chú tham chiếu đúng số này. Không đặt tên phiên bản trùng.
12. Kill tiến trình chỉ theo PID, không `taskkill /IM node.exe`.
13. Commit bằng git identity của bạn; **không** dòng co-author/attribution AI; message `feat(…)`, `fix(…)`, `refactor(…)`.
    Mô tả OpenAPI không chứa mã nội bộ (`QĐ-`, `C-`, `VD-`).

## Đột biến (`MUT-n`)

Ở Task 5, chạy 17 `MUT-n` của SPEC mục 7: sửa tạm đúng chỗ, chạy spec cạnh file (đột biến Lua: spec Redis của store với container
`otp-redis-test`; đột biến TS: unit spec), khôi phục bằng `git checkout -- <file>`. Không tạo nhánh tạm, không đẩy đột biến lên CI.
Sống sót ⟹ thêm test tới khi chết; **không** sửa code sản phẩm cho khớp. Báo bảng `MUT-n → chết/sống → test` ở `MUTATION.md`.

## Báo cáo

- `docs/reviews/packages/otp-redis-2026-12-08/PROGRESS.md`: mỗi task một dòng (task, commit, lệnh đã chạy, kết quả, nợ test).
- Cuối gói: tóm tắt, link run CI + nightly và kết quả từng job, bảng `VD-n → test`, `MUTATION.md`, mục `D-n cần Owner`, và câu
  "Full test chỉ chạy trên CI GitHub". Không tuyên bố xanh khi chưa có run CI sau commit cuối.
