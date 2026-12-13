# Prompt cho Neon — code gói F-1 tháng ranh giới (B1 có điều kiện) + F-2 + F-3 (BE)

> **Người làm: Bảo**

> Owner dán nguyên văn phần dưới vào Neon.

---

Bạn code gói **F-1 tháng ranh giới** cho BE đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL, Jest). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Bối cảnh

- Ghế `K2` đếm tháng lịch. Hôm nay tháng chứa ngày hết hạn của quyền cũ bị tính ở **cả** quyền cũ lẫn Request tiếp tục. Owner chốt 03/12 **B1 có điều kiện**:
  Request tiếp tục chỉ tính từ tháng kế tiếp khi quyền cũ đã tính tháng đó.
- Cùng gói sửa hai lỗi đang chạy:
  - **F-2:** record của Request tiếp tục không được tính seat-tháng, chi phí đang chạy, dòng kho, `KPI-4`.
  - **F-3:** lượt 01/01 bỏ phần năm sau của quyền cũ khi Request tiếp tục đã áp.
- Hai lượt review Opus đã xong; lượt 2 kết luận "giao code được". Mọi quyết định nghiệp vụ đã chốt; **không** tự đổi nghiệp vụ.

## Đọc trước (đủ, theo thứ tự)

Tất cả nằm trong worktree tài liệu `D:/FPT/FALL2026/Code/specs-1203` (nhánh `docs/specs-2026-12-03`). Thư mục gói: `D:/FPT/FALL2026/Code/specs-1203/docs/reviews/packages/f1-boundary-month-2026-12-03`.
Nếu máy không có worktree đó: tài liệu nằm trên nhánh `origin/docs/specs-2026-12-03` (**không** có trên `origin/dev`) — đọc bằng
`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/specs-read origin/docs/specs-2026-12-03` (chỉ đọc), hoặc từng file bằng
`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/specs-2026-12-03:docs/reviews/<đường dẫn>`.

1. `SPEC.md` (2.1) — đặc biệt §3 bản đồ file:line, §4 luật, §5 F-2/F-3, §6 ca biên, §11 AC.
2. `PLAN.md` (2.1) — 12 task. Thứ tự **T1 ⟹ T5 ⟹ T2 ⟹ T3 ⟹ T4 ⟹ CK-1 ⟹ T6 ⟹ T7 ⟹ T8a ⟹ T8b ⟹ CK-2 ⟹ T9 ⟹ T10 ⟹ CK-3 ⟹ T11**.
3. `OPEN-QUESTIONS.md` — quyết định đã chốt Q-1…Q-9.
4. `REVIEW-opus.md` (cả "Lượt 2") và `REVIEW-APPLIED.md`.
5. `D:/FPT/FALL2026/Code/specs-1203/docs/reviews/coordinator/2026-12-02/DECISIONS.md:173-179` — gốc quyết định F-1.

Có điểm SPEC/PLAN mâu thuẫn hoặc không làm được ⟹ chọn cách an toàn nhất theo SPEC. Ghi lý do vào `D:/FPT/FALL2026/Code/f1-boundary/docs/reviews/packages/f1-boundary-month-2026-12-03/DECISIONS-CODER.md` (tạo mới trong nhánh code) rồi làm tiếp. **Dừng hỏi** khi việc cần làm là: xóa test, đổi nghiệp vụ ngoài SPEC, thêm migration, hoặc đổi `openapi.json`.

## Môi trường

- Tạo worktree riêng từ repo BE chính:
  `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin && git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b fix/f1-boundary-month D:/FPT/FALL2026/Code/f1-boundary origin/dev`
  ⟹ làm việc trong `D:/FPT/FALL2026/Code/f1-boundary`; chạy `pnpm install` + `pnpm prisma generate` trong đó.
- **Không** đụng working tree chính `Code/BE-dev-software-license-management` (Owner đang dùng nhánh khác) và **không** đụng `Code/specs-1203`.
- Ghi hash `origin/dev` lúc tạo nhánh. SPEC đọc trên `2879dc1a5`; nếu file:line lệch vì `dev` đã đổi thì dò theo tên hàm và ghi vào báo cáo.

## Cách làm mỗi task

- **TDD:** viết test đỏ với đúng số trong PLAN/SPEC ⟹ chạy thấy đỏ ⟹ cài tối thiểu ⟹ chạy thấy xanh.
- **Guard rules:**
  - Không đổi nghiệp vụ ngoài SPEC.
  - Refactor phải giữ các kiểm tra cũ.
  - Spec đặt cạnh file; luật mới có lỗi thì test assert `error.code`.
  - Test cũ chỉ được **đổi số có chủ đích** (PLAN liệt kê) và ghi trong commit message; **không xóa** test.
- **Kiểm nhanh sau mỗi task:** `pnpm typecheck`, `pnpm exec eslint <các file đã đổi>`, `pnpm rules:check`, `pnpm arch:check`, `pnpm jest <spec liên quan>`.
  **Không** chạy full suite hay integration local; integration/http chỉ chạy trên CI GitHub.
- **Checkpoint:**
  - CK-1, CK-2: chạy lệnh trong PLAN (CK-2 = `pnpm check`).
  - CK-1: push nhánh rồi `gh workflow run ci.yml --ref fix/f1-boundary-month`; ghi tên các test integration đỏ, so với danh sách đỏ theo ngày của `dev` (xem run CI mới nhất của `dev`).
  - CK-3: mọi job `ci.yml` xanh, trừ đúng danh sách đỏ theo ngày của `dev` (so **tên** test).
- **T9:** dữ liệu qua API thật, ghim ngày bằng `pretendBusinessToday` (`test/support/pretend-today.ts`), **không** tắt trigger, không SQL chèn thẳng. Ca "bàn giao" chỉ kiểm bằng unit (đã ghi trong PLAN).
- **T10:** `pnpm openapi:export && git diff --stat openapi.json` phải rỗng. File `API-DOCS-CHANGES.md` đặt trong `docs/reviews/packages/f1-boundary-month-2026-12-03` của nhánh code (coordinator chép sang Docs).
- **Commit:** mỗi task một hoặc vài commit nhỏ, message tiếng Anh theo mẫu trong PLAN (vd. `fix(core): when a K2 renewal is charged from (f1 T1)`), **không** dòng attribution/Co-Authored-By.
  Không commit `.env`, file tạm, `NOTE MD`.

## Ràng buộc

- Chỉ sửa trong worktree `Code/f1-boundary`, nhánh `fix/f1-boundary-month`. Push nhánh này được.
- **Không** mở PR, **không** push hay merge `dev`/`main`, **không** deploy, **không** seed VPS.
- Không migration, không thêm dependency.
- Không ghi `granted_on` cho record nối tiếp; không đổi `seatLastDay`.

## Báo cáo lại cho điều phối (Claude)

1. Bảng task ⟹ hash commit ⟹ test đã thêm/đổi (tên spec) ⟹ kết quả kiểm nhanh.
2. Kết quả CK-1, CK-2, CK-3: run id CI, job xanh/đỏ, tên test đỏ so với `dev`.
3. Bảng AC-1…AC-14 của SPEC §11: đạt / chưa, kèm bằng chứng (tên test, run CI).
4. Mọi chỗ lệch SPEC/PLAN, quyết định tự chọn (trỏ `DECISIONS-CODER.md`), file:line đã đổi so với SPEC.
5. `git diff --stat origin/dev...HEAD`; việc còn lại (nếu có).
