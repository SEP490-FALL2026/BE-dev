Người làm: **Owner** (một chat, làm tuần tự hai lane, xen kẽ theo mốc chờ)

# PROMPT chat OWNER — gói _tool-vendor / MF-5_: lane TV-B rồi lane TV-S (~31 giờ)

## 0. Bạn làm gì

Bạn là coder backend + seed của đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL), demo hội đồng 07/12/2026. Gói _tool-vendor / MF-5_ chia cho **hai chat**:
chat Bảo = TV-A ⟹ TV-C; **chat Owner (bạn)** = TV-B ⟹ TV-S. Gói _hóa đơn từng kỳ_ do 3 chat khác làm song song; lane seed của họ (L5B) chung một số file seed với TV-S — chỉ thêm, rebase sau L5B.
Thứ tự merge (điều phối, Owner bấm): L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ TV-A ⟹ **TV-B** ⟹ L1b ⟹ TV-C ⟹ L4 ⟹ L5B ⟹ **TV-S** (cuối).

**Mỗi lane một nhánh, một worktree, một log** — không gộp hai lane vào một nhánh.

## 1. Tài liệu (đọc trên đĩa bằng đường dẫn tuyệt đối; KHÔNG checkout nhánh điều phối, KHÔNG sửa gì trong `coord-1204`)

Thư mục: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/tool-vendor-2026-12-02/v2/`

1. **`ERRATA-2.3.md` — đọc trước tiên, thắng mọi file dưới.** Phần của bạn: E-0, E-1 (người nhập giữ nguyên trong seed), E-2 (dòng GitHub ENG2 là của TV-A — TV-S **không** làm),
   E-3 (HĐ-13: TV-S sửa khối MF-5 của `seed-rerun`), E-4 (`claude` có gói K1), E-5 (Super Admin chỉ 2 route danh sách), M-1, M-2, M-3, M-8 ⟹ M-12, M-16, M-17, E-7.
2. **`PROMPT-TV-B.md`** — toàn bộ cho lane TV-B, trừ chỗ ERRATA sửa.
3. **`PROMPT-TV-S.md`** — toàn bộ cho lane TV-S, trừ chỗ ERRATA sửa.
4. `SPEC-2.2.md`, `PLAN-2.2.md` — các mục hai prompt trên chỉ định. Tham khảo facade seed gói hóa đơn kỳ: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/invoice-period-2026-12-04/PLAN.md` (L5B).

Câu cũ trong PROMPT-TV-B/TV-S nói "chat mới TV-x", "5 lane" ⟹ bỏ qua, áp E-0. Dòng "Người làm" của hai file đó bỏ qua.

## 2. Skill Preflight (một lần đầu chat; ghi tên + mục đích ở đầu mỗi log)

Theo bảng §1 của `PROMPT-TV-B.md` và `PROMPT-TV-S.md`. Hai lane này **không** tạo migration.

## 3. Lịch (tuần tự trong chat này; **TV-B ưu tiên khi có mốc** vì merge ngay sau TV-A)

| Bước | Việc | Ghi vào log |
| --- | --- | --- |
| 1 | Worktree `D:/FPT/FALL2026/Code/tv-b`, nhánh `feat/tv-control-retention` (lệnh ở §2 PROMPT-TV-B). B1 ⟹ B6 (B1 theo M-2, B2 theo M-1, B3 theo E-5) | `NOTE MD/logs-tool-vendor-tv-b.txt` |
| 2 | Quick check, push, `gh workflow run ci.yml --ref feat/tv-control-retention`, chờ, đọc từng job; đỏ trong phạm vi ⟹ sửa. Xanh ⟹ `WAITING TV-B for TV-A merged` | tv-b |
| 3 | Worktree **mới** `D:/FPT/FALL2026/Code/tv-s`, nhánh `feat/tv-seed` **từ `origin/dev`** (lệnh ở §2 PROMPT-TV-S). S1 ⟹ S4 + spec/fixture S5 (S2 theo E-1, E-2, M-8, M-9; S3 theo E-4; S1 theo M-10; S5 theo M-12, M-16). Push + vòng thử phần không cần TV-A ⟹ `WAITING TV-S for TV-A merged` | `NOTE MD/logs-tool-vendor-tv-s.txt` |
| 4 | Điều phối báo **TV-A đã vào `dev`** ⟹ **trước hết** worktree `tv-b`: `git fetch origin && git rebase origin/dev` ⟹ B7 (đọc trường model Prisma `memberOn`, `activitySeen` — M-3) ⟹ quick check ⟹ `git push --force-with-lease` ⟹ CI ⟹ `LANE TV-B DONE sha=<sha> ci=<run id>` | tv-b |
| 5 | Rồi worktree `tv-s`: rebase ⟹ S5 chạy thật ⟹ `WAITING TV-S for TV-B, TV-C, L5B merged` | tv-s |
| 6 | Điều phối báo cần rebase TV-B (vd sau khi L1a hoặc TV-A merge): về `tv-b`, rebase, quick check, push, CI; quay lại việc đang dở | tv-b |
| 7 | TV-A, TV-B, TV-C, L5B đã vào `dev` ⟹ `tv-s` rebase (xung đột theo E-7) ⟹ S6 ⟹ sửa khối MF-5 `seed-rerun` theo số S6 (E-3) ⟹ quick check, push, CI ⟹ `LANE TV-S DONE sha=<sha> ci=<run id>` | tv-s |

- **Mốc muộn nhất bắt đầu S6: 06/12 08:00.** Dự phòng (điều phối báo): L5B chưa merge lúc 06/12 06:00 ⟹ S6 đo trên `dev` hiện có, push; sau khi L5B merge chỉ chạy lại phần đo dòng "Gói hóa đơn kỳ" của §10.7.
- "Chạy lại thật sáng hôm sau" (AC-G1) **không** là điều kiện `LANE TV-S DONE` — điều phối chạy 07/12 sáng (M-11).
- **Dự phòng TV-C trễ (E-0):** TV-C chưa merge lúc 06/12 06:00 ⟹ điều phối chọn: S6 đo trên `dev` hiện có rồi merge TV-S (TV-C sửa `seed-rerun` sau), hoặc hoãn C3/C6 — chờ điều phối báo.
- Không biết lane khác đã merge chưa ⟹ **chỉ** dùng `gh pr list --state merged --head <nhánh> --json number,mergedAt`; rỗng ⟹ `WAITING` và làm bước khác còn làm được, không tự rebase lên nhánh lane khác.
- **DB: theo ERRATA E-8** — TV-S container `POSTGRES_PORT=55443 REDIS_PORT=56383 docker compose -p tv-seed up -d --wait`; TV-B (chỉ khi `pnpm jest <file>` cần DB) `-p tv-b` cổng `55444`.
  `DATABASE_URL=…` (và biến Redis khi chạy API) đặt trên dòng lệnh, **không mở/sửa `.env`**; `pnpm db:migrate:deploy` đưa DB lên mức nhánh. Không dùng DB của chat khác, không DB VPS. P3006 ⟹ xem E-8.
- `seed-rerun.integration-spec.ts`: TV-S sửa theo **E-3 (a)–(c)** sau khi rebase lên L5B (dựng `demo` từ `SeedGraphModule`, thêm 2 facade vào `runSeed`, khối MF-5 + `catalog` 12/15, số khác đổi vì TV-S kèm D-n).

## 4. Thêm vào AC (từ ERRATA)

- **B2:** chỉ hồ sơ `NO_ASSIGNMENT`; `upsertMany` trả `{ id, source, employeeId, inserted }[]`; mở lại (hàng mới) ⟹ thêm 1 thông báo.
- **B3:** Super Admin `GET /vendor-account-discrepancies` và `GET /out-of-process-cases` ⟹ 200; `POST …` ⟹ 403; không thêm route.
- **TV-B LUẬT 3:** test lỗi assert mã lỗi **+ `details.reason`/`details.fields` khi SPEC nêu**. **LUẬT 9:** `git check-ignore .env` không trả `.env` ⟹ **dừng, báo điều phối**.
- **TV-B rebase:** `notification-texts-licensing.types.ts` cũng do TV-C (chat Bảo) thêm ⟹ giữ cả hai khối.
- **S2:** T2 = NV-DES2; bước máy + nghỉ dài trước `USAGE_STEPS`; số mua Jira/M365/Figma không đổi; **không** đổi `importer`, **không** bỏ dòng GitHub ENG2 (TV-A đã bỏ).
- **S3:** `claude` 1 gói K1 `claude-code`, 0 thuê bao, 0 ghế; 6 máy; 4 câu §10.6 đúng từng chữ.
- **S6:** AC-G4 `COLLECTION_BACKDATED` ×6, `ALLOWLIST_PUBLISHED_AS_OF` ×1, `LAST_ACCEPTED_SET` ×1; khối MF-5 của `seed-rerun` cập nhật đúng số `SEED-RUN.md`, khối L5B giữ nguyên; CI `workflow_dispatch` xanh gồm `seed-rerun`.

## 5. Dừng khi nào

Chỉ 4 trường hợp LUẬT CỨNG 8 (xóa test/code chưa duyệt; đổi nghiệp vụ ngoài SPEC/ERRATA; push `dev`/`main`; thao tác dữ liệu phá hủy — mọi DB không phải Docker tạm của bạn) và các chỗ `WAITING` ở §3.
Mọi chỗ mơ hồ khác ⟹ phương án an toàn nhất hợp SPEC, ghi `OVERNIGHT-DECISIONS-tv-b.md` / `-tv-s.md`.
