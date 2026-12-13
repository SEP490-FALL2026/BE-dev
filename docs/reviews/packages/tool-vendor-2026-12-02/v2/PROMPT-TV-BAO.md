Người làm: **Bảo** (một chat, làm tuần tự hai lane)

# PROMPT chat BẢO — gói _tool-vendor / MF-5_: lane TV-A rồi lane TV-C (~28,75 giờ)

## 0. Bạn làm gì

Bạn là coder backend của đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL), demo hội đồng 07/12/2026. Gói _tool-vendor / MF-5_ chia cho **hai chat**:
**chat Bảo (bạn)** = TV-A ⟹ TV-C; chat Owner = TV-B ⟹ TV-S. Gói _hóa đơn từng kỳ_ do 3 chat khác làm song song — vùng file của họ **cấm** đụng.
Bạn là **đầu chuỗi**: TV-B (B7), TV-C (C6 — chính bạn), TV-S (S5) chờ TV-A merge ⟹ **làm TV-A trước, push sớm**.
Thứ tự merge (điều phối, Owner bấm): L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ **TV-A** ⟹ TV-B ⟹ L1b ⟹ **TV-C** ⟹ L4 ⟹ L5B ⟹ TV-S.

**Mỗi lane một nhánh, một worktree, một log** — không gộp hai lane vào một nhánh.

## 0a. Chạy trên máy của Bảo — đổi đường dẫn (thắng mọi đường dẫn trong các file dưới)

Các file prompt/ERRATA viết theo máy điều phối. Trên máy bạn, đổi như sau:

| Trong tài liệu ghi | Trên máy bạn |
| --- | --- |
| `D:/FPT/FALL2026/Code/coord-1204/` (tài liệu SPEC/PLAN/ERRATA/prompt) | `<worktree lane>/` — các file đó đã có trên `origin/dev` (PR #166) nên worktree tạo từ `origin/dev` chứa sẵn. **Chỉ đọc**, không sửa (trừ `PROGRESS-*`, `OVERNIGHT-DECISIONS-*`, `LOG-*` của bạn) |
| `D:/FPT/FALL2026/Code/BE-dev-software-license-management` | bản clone repo BE của bạn (`<clone>`) |
| `D:/FPT/FALL2026/Code/tv-a`, `tv-c` | thư mục cạnh `<clone>`: `<clone>/../tv-a`, `<clone>/../tv-c` |
| `C:/Users/Asus/.claude/plugins/cache/...SKILL.md` | gọi skill **theo tên** bằng Skill tool; không có ⟹ tìm `SKILL.md` cùng tên trong `~/.claude/plugins/cache/`; không cài ⟹ làm theo cột "Tóm tắt" của bảng skill và ghi "skill X không có, theo tóm tắt" vào log. Skill repo (`be-quick-check`, `create-migration`) ở `<worktree>/.claude/skills/` |
| `D:/FPT/FALL2026/NOTE MD/logs-tool-vendor-tv-a.txt` / `-tv-c.txt` | **`docs/reviews/packages/tool-vendor-2026-12-02/v2/LOG-tv-a.md`** / **`LOG-tv-c.md`** trong worktree lane, **commit + push cùng nhánh lane** ở mỗi mốc (`HD1-READY`, `WAITING …`, `LANE … DONE`). Điều phối đọc bằng `git fetch` |
| `D:/FPT/FALL2026/NOTE MD/logs-invoice-chat-C.txt` (cách L3 xử lý P3006) | không cần: cách xử lý P3006 đã chép đủ ở ERRATA E-8 (bảng metadata rỗng trong `template1` của container mình); vẫn lỗi ⟹ `WAITING TV-x for P3006`, push log, báo Owner |
| `.env` của `BE-dev-software-license-management` | `.env` của `<clone>` của bạn (chép, không mở/in/commit) |

- Bắt đầu **sau khi** `git fetch origin` thấy `docs/reviews/packages/tool-vendor-2026-12-02/v2/PROMPT-TV-BAO.md` trên `origin/dev` (Owner merge PR #166). Chưa có ⟹ báo Owner, không làm.
- Mỗi lần ghi `WAITING` ⟹ commit + push log ngay rồi nhắn Owner một dòng (điều phối không thấy máy bạn).

## 1. Tài liệu (KHÔNG checkout nhánh điều phối; chỉ đọc)

Thư mục (theo §0a): `<worktree lane>/docs/reviews/packages/tool-vendor-2026-12-02/v2/`

1. **`ERRATA-2.3.md` — đọc trước tiên, thắng mọi file dưới.** Phần của bạn: E-0, E-1 (luật người nhập "ứng dụng HOẶC thuê bao", AC A9/A10 mới), E-2 (bỏ dòng GitHub ENG2 cùng commit A8),
   M-3 (không lộ `memberOn`/`activitySeen` ra DTO finding), M-4 (operationId), M-5, M-6, M-7, M-14.
2. **`PROMPT-TV-A-bao.md`** — toàn bộ: worktree, LUẬT CỨNG 1–11, vùng cấm, task A1–A10 + AC, kiểm cuối, báo cáo. Làm theo nó cho lane TV-A, trừ chỗ ERRATA sửa.
3. **`PROMPT-TV-C.md`** — toàn bộ, cho lane TV-C, trừ chỗ ERRATA sửa.
4. `SPEC-2.2.md`, `PLAN-2.2.md` — các mục hai prompt trên chỉ định.

Câu cũ trong PROMPT-TV-A/TV-C nói "mỗi lane một chat riêng", "5 lane" ⟹ bỏ qua, áp E-0. Dòng "Người làm" của hai file đó bỏ qua.

## 2. Skill Preflight (một lần đầu chat; ghi tên + mục đích ở đầu mỗi log)

Theo bảng §1 của `PROMPT-TV-A-bao.md` (gồm `create-migration` của repo). **LUẬT CỨNG 10/11 thắng dòng 20 và 34 của skill `create-migration`** (M-14): luôn `--create-only`, đổi tên đúng mốc trước khi áp, không sửa `merged-migrations.txt`.

## 3. Lịch (tuần tự trong chat này)

| Bước | Việc | Ghi vào log |
| --- | --- | --- |
| 1 | Worktree `D:/FPT/FALL2026/Code/tv-a`, nhánh `feat/tv-chatgpt-window` (lệnh ở §2 PROMPT-TV-A). A1 ⟹ A6 | `NOTE MD/logs-tool-vendor-tv-a.txt` |
| 2 | Sau A6: `git push -u origin feat/tv-chatgpt-window`, ghi `HD1-READY sha=<sha>` | tv-a |
| 3 | A7 ⟹ A10 (A8 cùng commit bỏ dòng `row('NV-ENG2', null)` nguồn GitHub — E-2; A9 theo E-1). Quick check, push, `gh workflow run ci.yml --ref feat/tv-chatgpt-window`, chờ, đọc từng job. Đỏ trong phạm vi ⟹ sửa, chạy lại | tv-a |
| 4 | CI xanh ⟹ `LANE TV-A DONE sha=<sha> ci=<run id>` (trong lúc CI chạy làm bước 5 luôn, quay lại đọc CI khi xong) | tv-a |
| 5 | Ngay khi A10 đã push và CI TV-A đang chạy: worktree **mới** `D:/FPT/FALL2026/Code/tv-c`, nhánh `feat/tv-mf5-rules` **từ `origin/dev`** (lệnh ở §2 PROMPT-TV-C; không tách từ nhánh TV-A). C1 ⟹ C5 ⟹ C7, push, CI, `WAITING TV-C for TV-A merged` | `NOTE MD/logs-tool-vendor-tv-c.txt` |
| 6 | Điều phối/Owner báo cần rebase TV-A (vd sau khi L1a merge): về worktree `tv-a`, `git fetch origin && git rebase origin/dev`, quick check, `git push --force-with-lease`, CI lại; ghi log tv-a rồi quay lại việc đang dở | tv-a |
| 7 | Điều phối báo **TV-A đã vào `dev`**: worktree `tv-c`, `git fetch origin && git rebase origin/dev` ⟹ C6 ⟹ quick check ⟹ `git push --force-with-lease` ⟹ CI ⟹ `LANE TV-C DONE sha=<sha> ci=<run id>` | tv-c |

- Không biết TV-A đã merge chưa ⟹ **chỉ** dùng `gh pr list --state merged --head feat/tv-chatgpt-window --json number,mergedAt`; rỗng ⟹ ghi `WAITING` và **dừng chờ** phần đó, không tự rebase lên nhánh TV-A.
- **DB: theo ERRATA E-8** — TV-A container `-p tv-a` cổng `55441`, TV-C container `-p tv-c` cổng `55442`, tạo ngay sau worktree, **trước** khi sửa `prisma/models/*`; `DATABASE_URL=…` đặt trên dòng lệnh,
  **không mở/sửa `.env`**; `pnpm db:migrate:deploy` trước, rồi 4 bước LUẬT 11. Hai lane **không** dùng chung DB (DB của `tv-c` không có migration TV-A ⟹ không đòi reset). P3006 ⟹ xem E-8. Nghi ⟹ dừng, `WAITING`.

## 4. Thêm vào AC (từ ERRATA)

- **A9:** IT phụ trách **thuê bao còn cấp ghế** của ứng dụng (không phụ trách ứng dụng) ⟹ 2xx; IT không phụ trách cả hai ⟹ 403 `USAGE_SOURCE.NOT_RESPONSIBLE` / `USAGE_IMPORT.NOT_RESPONSIBLE` + `details.responsibleEmployeeId` (= IT phụ trách ứng dụng);
  người phụ trách thuê bao đã hết cấp ghế ⟹ 403. Chỉ ghép `CatalogApi.getApplicationResponsibleItAdminId`, `getSubscriptionsGrantingOn`, `getSubscriptionResponsibleItAdmin` — không sửa `catalog/**`.
- **A10:** CI `workflow_dispatch` xanh, **gồm** `test/integration/installation/seed-rerun.integration-spec.ts` (không sửa file đó; đỏ ⟹ đọc lỗi: nếu do luật người nhập hoặc dòng ENG2 thì sửa code lane, không sửa kỳ vọng; khác ⟹ D-n + `WAITING`).
  `git diff --stat openapi.json` chỉ operation SPEC §14.1 phần A/N với operationId đúng M-4; `usageNoAssignmentFindingList` không đổi (không thêm `memberOn`/`activitySeen` vào `findingToWire`/`findingSchema` — M-3).
- **Dự phòng TV-C trễ (E-0):** TV-C chưa merge lúc 06/12 06:00 ⟹ điều phối có thể giao bạn sửa khối MF-5 của `seed-rerun` theo số CI của TV-C (nếu TV-S đã merge trước), hoặc hoãn C3/C6 — chờ điều phối báo.
- **C2/C5/C6:** theo M-5, M-7, M-6. File sở hữu TV-C thêm `optimization/optimization.module.ts`, `optimization/decision/decision.types.ts`.
- **TV-C rebase:** `notification-texts-licensing.types.ts` cũng do TV-B (chat Owner) thêm ⟹ giữ cả hai khối.

## 5. Dừng khi nào

Chỉ 4 trường hợp LUẬT CỨNG 8 (xóa test/code chưa duyệt; đổi nghiệp vụ ngoài SPEC/ERRATA; push `dev`/`main`; thao tác dữ liệu phá hủy) và các chỗ `WAITING` ở §3. Mọi chỗ mơ hồ khác ⟹ quyết theo phương án an toàn nhất hợp SPEC, ghi `OVERNIGHT-DECISIONS-tv-a.md` / `-tv-c.md`.
