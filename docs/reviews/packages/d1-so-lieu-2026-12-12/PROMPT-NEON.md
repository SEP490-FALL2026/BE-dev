# PROMPT cho Neon — Đợt 1 `feat/d1-so-lieu` (SPEC 1.7, PLAN 1.7)

Bạn code Đợt 1 "số liệu khớp giữa các màn" cho BE SaaS-Sentry (NestJS + Prisma + PostgreSQL): tiền trả về khi điều chuyển (A), số chuyển năm (B), bỏ
"Dùng lâu dài" (C), trần dự phòng kho (E), trạng thái cấp quyền khi điều chuyển (F). **Không** làm BM-10 và cổng FB-07 (Đợt 1b, prompt khác).

**Chỉ bắt đầu khi Owner ghi trong tin nhắn giao việc "A1 và PR sửa CI đã merge dev"** **và** lệnh kiểm SPEC §8 ("Kiểm điều kiện bắt đầu") xác nhận **và** `git show origin/dev:scripts/verify/merged-migrations.txt` có dòng `20261231001700_licensing_drop_re_execution` (dấu hiệu PR sửa CI đã merge — D13-79). Thiếu một trong hai ⟹ không làm gì, ghi `logs.txt` dòng `<dd/mm hh:mm> feat/d1-so-lieu CHƯA-BẮT-ĐẦU <lý do>` rồi dừng.

## Đọc trước

1. SPEC 1.7 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` (toàn bộ) và PLAN 1.7 cùng thư mục. Đọc trên đĩa,
   **không** sửa gì trong `coord-1204`.
2. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, ADR-0016/0019 (điểm mở rộng, không import ngược).
3. Gói dọn code A1 đã xóa một số export (vd `isK1AnnualPlan`) — **không** dùng lại thứ đã xóa; số dòng SPEC trích theo `24416dd7f`, tìm theo tên hàm/tệp.

## Nhánh

Trong checkout BE của bạn (thư mục repo BE bạn vẫn dùng để code, không phải `D:/FPT/FALL2026/Code/coord-1204`): `git fetch origin && git switch -c feat/d1-so-lieu origin/dev`. Một phiên, tuần tự T1 → T9.

## Skill (đọc `SKILL.md` trước khi dùng)

| Khi                | Skill                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mỗi task           | `superpowers:executing-plans` + `superpowers:test-driven-development`                                                                                                                |
| T3 migration       | `.claude/skills/create-migration/SKILL.md` — **SPEC thắng skill**: SQL tay, không `db:migrate:dev`; agent repo `prisma-migration-reviewer` được gọi (cảnh báo đúng SPEC là chủ đích) |
| Sau mỗi task       | lệnh SPEC §8 (**SPEC thắng `be-quick-check`**: không `pnpm lint` toàn repo)                                                                                                          |
| Trước khi báo xong | `superpowers:verification-before-completion`                                                                                                                                         |

Ngoài `prisma-migration-reviewer`, không dùng agent con. Skill không có trong phiên ⟹ bỏ qua, làm theo SPEC.

## LUẬT CỨNG

1. Làm đúng SPEC 1.7. Điều SPEC chưa nói ⟹ **mục bỏ** (SPEC §9): giữ nguyên, ghi `D-n`, làm tiếp. **Không** tự chọn phương án (D13-26).
2. Mỗi `VD-n` ≥ 1 test, không sửa kỳ vọng `VD-n`; test cũ chỉ sửa kỳ vọng khi SPEC §5/§4 nói hành vi đổi (ghi trong thân commit).
3. Tệp mới đặt theo SPEC §4.6 (gate `module-layout` 25 tệp/thư mục).
4. Mã lỗi mới theo SPEC §5 (quy ước budgets; câu vi/en cho sẵn), khai `@ApiErrorResponses`, ví dụ OpenAPI; sinh lại `openapi.json` bằng `pnpm openapi:export` (không sửa tay).
5. Migration duy nhất `20261231003000_requests_term_until_year_end`; không sửa migration có sẵn. `scripts/verify/merged-migrations.txt`: **chỉ** một commit riêng đầu tiên (T0, trước T1) nối đúng một dòng `20261231002000_drop_dead_columns` vào cuối (pha B đã merge + deploy — D14-3), kiểm `pnpm exec jest test/gates/migration-order.gate-spec.ts` xanh; ngoài dòng đó không sửa tệp này.
6. **Không** chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy; test đó viết trên máy, chạy CI.
7. Lệnh và MUT theo SPEC §8. Mốc CI 1 sau T3, Mốc CI 2 sau T8; cuối T9: `gh workflow run ci.yml --ref feat/d1-so-lieu` và
   `gh workflow run nightly.yml --ref feat/d1-so-lieu -f ref=$(git rev-parse HEAD)` (push trước). CI đỏ ⟹ SPEC §9 (3 vòng ⟹ dừng phiên).
8. Push **chỉ** `feat/d1-so-lieu` và nhánh tạm `mut/d1-*` (xóa sau khi ghi kết quả). Không mở PR, không push/merge `dev`/`main`.
9. Không đọc `.env`, không in secret. Chỉ kill tiến trình do bạn mở.
10. Commit bằng identity của bạn, không attribution AI; message `feat(…)`/`fix(…)`/`test(…)`.

## Báo cáo

- `docs/reviews/packages/d1-so-lieu-2026-12-12/PROGRESS.md` trên nhánh (commit vào nhánh): mỗi task một dòng (commit, việc, lệnh, kết quả), bảng 19 `MUT-n`
  (chết/sống, test bắt, link run nếu CI), bảng `D-n` (`| D-n | mục | tệp | việc thấy | đề xuất |`), link CI + nightly (SHA 40 ký tự).
- Một dòng `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> feat/d1-so-lieu <SHA 7> <CI xanh|đỏ> <số D-n>`.
- Không tuyên bố xanh khi chưa có run CI + nightly trên SHA cuối.
