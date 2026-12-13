# PROMPT cho Neon — dọn code A1 `chore/don-code-a1` (SPEC 3.0, PLAN 3.0)

Bạn xóa code chết trong BE SaaS-Sentry (NestJS + Prisma + PostgreSQL) theo đúng danh sách. **A1 không có migration.** A2 (xóa bảng, giá trị enum) và
pha B (xóa cột) là prompt khác — **không** làm ở đây.

## Đọc trước

1. SPEC 3.0: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — §0 thuật ngữ, §2 giữ, §3 A1, §5 cột (phần A1),
   §6 `VD-n`, §7 lệnh, §8 mục bỏ / dừng phiên / CI đỏ. PLAN 3.0 cùng thư mục (`PLAN.md`, bảng A1). Đọc trên đĩa, **không** sửa gì trong `coord-1204`.
2. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/guides/quy-trinh-code-ai.md` (mục 7: CI đỏ).

## Nhánh

Trong checkout BE của bạn (không phải `coord-1204`): `git fetch origin && git switch -c chore/don-code-a1 origin/dev`. Một phiên, làm tuần tự R1 → R11.

## Skill (đọc `SKILL.md` trước khi dùng)

| Khi | Skill |
| --- | --- |
| Mỗi task | `superpowers:executing-plans` |
| Sau mỗi task | skill repo `be-quick-check` (lệnh cụ thể theo SPEC §7 — SPEC thắng nếu khác) |
| Trước khi báo xong | `superpowers:verification-before-completion` |

Không dùng agent con. Skill không có trong phiên ⟹ bỏ qua, làm theo SPEC.

## LUẬT CỨNG

1. Chỉ xóa đúng §3 và `@ignore` đúng §5. Gặp điều SPEC chưa nói ⟹ **mục bỏ** (SPEC §8): giữ nguyên mục đó, ghi `D-n`, làm tiếp.
2. Không chạm §2. Không viết migration, không `DROP`, không sửa `prisma/migrations/**`.
3. Test: chỉ khóa thứ đã xóa ⟹ xóa test (tên ghi trong **thân** commit); dùng thứ đã xóa trong setup ⟹ sửa setup, **giữ kỳ vọng**; test hành vi còn chạy
   **không** sửa kỳ vọng.
4. Mỗi `VD-n` của A1 (VD-1 → VD-10, VD-14, VD-15) có ≥ 1 test; test http/integration chỉ viết, chạy ở CI.
5. Lệnh theo SPEC §7. **Không** chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev`.
6. Mốc CI 1 sau R9; CI + nightly cuối ở R11: `gh workflow run ci.yml --ref chore/don-code-a1` và
   `gh workflow run nightly.yml --ref chore/don-code-a1 -f ref=$(git rev-parse HEAD)`. CI đỏ ⟹ SPEC §8 (tối đa 3 vòng ⟹ dừng phiên).
7. Push **chỉ** `chore/don-code-a1`. **Không** mở PR, không push/merge `dev`/`main` (Owner mở PR sau khi review).
8. Không đọc `.env`, không in secret. Chỉ kill tiến trình do chính bạn mở (theo PID).
9. Chạy qua đêm: lựa chọn chưa có trong SPEC ⟹ chọn **giữ code** (mục bỏ), ghi `D-n`. Chỉ **dừng phiên** theo SPEC §8.
10. Commit bằng identity của bạn, không dòng attribution AI; message `refactor(<module>): …` / `chore(…): …`.

## Báo cáo

- `docs/reviews/packages/don-code-2026-12-12/PROGRESS-A1.md` **trên nhánh của bạn** (commit vào nhánh, cùng PR): mỗi task một dòng (commit, thứ đã xóa,
  lệnh đã chạy, kết quả); bảng `D-n` (SPEC §8); link run CI + nightly (SHA 40 ký tự).
- Một dòng vào `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: nhánh, SHA cuối, CI/nightly xanh hay đỏ, số `D-n`.
- Không tuyên bố xanh khi chưa có run CI + nightly trên SHA cuối.
