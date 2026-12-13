# PROMPT cho Neon — đợt Đ1 `feat/d1-so-lieu` (SPEC 1.2, PLAN 1.2)

Bạn code đợt Đ1 "số liệu khớp giữa các màn" cho BE SaaS-Sentry (góp ý hội đồng 07/12/2026: tiền trả về khi điều chuyển, cam kết chuyển năm, bỏ
"Dùng lâu dài", đọc tệp BM-10, trần dự phòng kho).

## Đọc trước (theo thứ tự)

1. `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` — **SPEC 1.2** (nguồn sự thật: mục 2 quyết định, 4 thiết
   kế, 5 hành vi, 6 `VD-n`, 7 `MUT-n`). Đọc trên `origin/dev` (đã merge qua PR #198, #199) hoặc trên đĩa; **không** sửa gì trong `coord-1204`.
2. `…/d1-so-lieu-2026-12-12/PLAN.md` — **PLAN 1.2** (7 task, làm tuần tự T1 → T7).
3. `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/guides/quy-trinh-code-ai.md` (kiểm nhanh, CI, mutation), ADR-0016/0019 (điểm mở rộng,
   module không import ngược).

## Nhánh

**Chỉ bắt đầu khi gói dọn code A1 (`chore/don-code-a1`) đã merge vào `dev`** (Owner D12-39, sửa bởi D13-7). A2 (xóa bảng/enum) chạy song song — nhánh merge sau rebase lên `dev` mới; tên migration của bạn phải sắp sau migration mới nhất trên `dev` lúc bạn tạo (gate `migration-order`). `git fetch origin && git switch -c feat/d1-so-lieu origin/dev`
trong checkout BE của bạn (không dùng `coord-1204`). SPEC trích `file:line` theo `dev` trước gói dọn code: số dòng có thể lệch và vài export/trạng thái
ma đã bị xóa — tìm theo tên hàm/tệp; thấy SPEC nhắc thứ đã bị gói dọn code xóa ⟹ theo code hiện tại, ghi `D-n` nếu ảnh hưởng nghiệp vụ. Không worktree mới, không agent
con/fork, không chạy song song.

## Skill theo bước (đọc `SKILL.md` trước khi dùng)

- Code từng task: `superpowers:executing-plans` + `superpowers:test-driven-development` (test `VD-n` trước, thấy đỏ, code, thấy xanh).
- Migration (T3, T6): skill repo `create-migration` để theo quy ước, **viết SQL tay**, kiểm bằng `pnpm prisma:validate` + typecheck; drift ở CI `quality`.
- Kiểm nhanh: skill repo `be-quick-check`.
- Trước khi báo xong mỗi task và cả gói: `superpowers:verification-before-completion`.
- Cuối gói: `agent-skills:code-review-and-quality` tự đọc lại diff theo SPEC.

## LUẬT CỨNG

1. **Không đổi hành vi nghiệp vụ ngoài SPEC mục 5.2.** Thấy chỗ "nên sửa" ⟹ ghi `D-n cần Owner` vào `PROGRESS.md`, giữ hành vi cũ.
2. **Một phép tính, không hai:** tiền trả về khi điều chuyển (T4) và "đang chờ duyệt chi" (T5) phải **dùng lại** code tính hiện có (tách hàm), không
   viết công thức thứ hai. Tách hàm ⟹ liệt kê mọi kiểm của code cũ (điều kiện bỏ qua `K1` 12 tháng, `transferReleaseEndsOn`, giới hạn số còn giữ,
   tham chiếu chống trả hai lần, điều kiện "đang chờ" `QĐ-117k`) trong commit message và chỉ ra chỗ code mới giữ nó.
3. **Mỗi `VD-n` thành ≥ 1 test** (tên test bắt đầu `VD-n`). **Không sửa kỳ vọng `VD-n`** để test xanh — lệch (kể cả lệch một đồng) ⟹ dừng task
   đó, ghi `PROGRESS.md` số thật code ra và lý do, báo điều phối.
4. Unit spec đặt **cạnh file** nó test; test lỗi kiểm **mã lỗi** (`code`), không chỉ HTTP status.
5. **Không nới** test/gate/manifest/ngưỡng để xanh. Test cũ khóa hành vi mà SPEC đổi (số 25 %, `null` = dùng lâu dài, "never a refusal") được
   **sửa theo SPEC**, ghi tên test + lý do trong commit. Không xóa test nào khác. Task hỏng ⟹ lưu patch WIP, khôi phục file của task, **không** commit code đỏ.
6. Module không import ngược (budgets **không** import requests/personnel; dùng điểm mở rộng như `CarriedOverContribution`). `pnpm arch:check` phải sạch.
7. Tự đọc `git diff` các file nghiệp vụ và đối chiếu từng mục SPEC trước khi đánh dấu task xong; không báo xong khi còn phần dở.
8. **Không** chạy trên máy: `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed. Kiểm nhanh theo thứ tự:
   `pnpm typecheck` → `pnpm lint` (file đã sửa) → `pnpm arch:check` → `pnpm rules:check` → `pnpm test:gates` → `pnpm openapi:export`
   + `git diff --stat openapi.json` → `pnpm jest <file spec đã sửa>`. Test tích hợp viết đủ nhưng chạy trên CI.
9. Push **chỉ** nhánh `feat/d1-so-lieu`; CI đầy đủ `gh workflow run ci.yml --ref feat/d1-so-lieu` sau commit cuối; nightly
   `gh workflow run nightly.yml -f ref=<SHA đủ 40 ký tự>`. **Không** mở PR, **không** push/merge `dev`/`main`.
10. **Không bao giờ** in, ghi file hay commit secret; không đọc `.env`.
11. **Chạy một mình qua đêm:** cần chọn ⟹ chọn phương án an toàn nhất khớp SPEC, ghi `OVERNIGHT-DECISIONS.md` (quyết định, lý do, cách đảo lại) rồi
    làm tiếp. Chỉ dừng khi: phải xóa test/code chưa được duyệt, đổi nghiệp vụ ngoài SPEC, lệch `VD-n`, push `dev`/`main`, thao tác phá dữ liệu ngoài
    migration của SPEC.
12. Phiên bản: **SPEC 1.2 / PLAN 1.2 / PROMPT 1.2**; mọi ghi chú tham chiếu đúng số này.
13. Kill tiến trình chỉ theo PID, không `taskkill /IM node.exe`.
14. **SOLID cho API (Owner 12/12):** route mới làm một việc (`form-check`, danh sách đối chiếu là route riêng); **không** nhồi thêm luồng vào route có sẵn đang gánh nhiều luồng; bỏ trường cũ đúng như SPEC C-8, không giữ song song.
15. Commit bằng git identity của bạn; **không** dòng co-author/attribution AI; message `feat(…)`, `fix(…)`, `refactor(…)`. Mô tả OpenAPI và message
    lỗi không chứa mã nội bộ (`QĐ-`, `D12-`, `VD-`, `T-`).

## Đột biến (`MUT-n`)

Ở T7, chạy 22 `MUT-n` của SPEC mục 7: sửa tạm đúng chỗ, chạy unit spec cạnh file, khôi phục bằng `git checkout -- <file>`. Không tạo nhánh tạm,
không đẩy đột biến lên CI. Sống sót ⟹ thêm test tới khi chết; **không** sửa code sản phẩm cho khớp. Đột biến chỉ test tích hợp bắt được ⟹ ghi
"chỉ CI" và thêm unit nếu tách được. Bảng `MUT-n → chết/sống → test` ở `MUTATION.md`.

## Báo cáo

Ghi trong nhánh của bạn, thư mục `docs/reviews/packages/d1-so-lieu-2026-12-12/`:

- `PROGRESS.md`: mỗi task một dòng (task, commit, lệnh đã chạy, kết quả, nợ test) + danh sách nơi gọi `checkTermMonths` (T2).
- Cuối gói: tóm tắt, link run CI + nightly và kết quả từng job, bảng `VD-n → test`, `MUTATION.md`, mục `D-n cần Owner`, câu "Full test chỉ chạy
  trên CI GitHub". Không tuyên bố xanh khi chưa có run CI sau commit cuối. Báo ngắn vào `D:/FPT/FALL2026/NOTE MD/logs.txt`.
