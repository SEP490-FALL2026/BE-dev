# EGM Đợt 3b — 14-implementation-readiness-0.8 (Codex `gpt-6.2-sol` high qua agent bọc Sonnet, SPEC 0.8 §15) — nguyên văn

1. **Khóa advisory chính xác — Đã đóng.** §15 so khớp hàng đang chờ của đúng PID bằng `classid = 0`, `objid = testKey` và `objsubid = 1`. VD-13 bước 1 vẫn yêu cầu cạnh chờ tới `holder`. [SPEC.md:403](/D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/SPEC.md:403), [SPEC.md:398](/D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/SPEC.md:398), [PostgreSQL `pg_locks`](https://www.postgresql.org/docs/17/view-pg-locks.html)
2. **Hợp đồng helper truyền khóa — Đã đóng.** Cả hai helper nhận `testKey`. VD-13 truyền khóa fixture, VD-14–16 truyền `null`. `readLockWaits` trả `waitsTestAdvisory: boolean`, bằng `false` khi khóa là `null`. [SPEC.md:404](/D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/SPEC.md:404), [PLAN.md:127](/D:/FPT/FALL2026/Code/_docs-1217/docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/PLAN.md:127)

Qua đối chiếu chỉ đọc, không phát hiện lỗi mới do §15 khiến coder phải đoán hoặc test treo hay xanh giả. Không sửa tệp, không chạy test/build.

Giao code được
