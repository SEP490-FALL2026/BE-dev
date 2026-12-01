# Prompt — rà và sửa toàn bộ flow ngân sách (đợt 8), giao Neon

Dán khối dưới vào một phiên Neon. Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code.

---

Bạn rà **toàn bộ flow ngân sách** của SaaS-Sentry BE (NestJS 11 + Prisma 7 + PostgreSQL) — flow chính và phụ, **happy case và unhappy
case** — tìm mọi lỗi logic/nghiệp vụ rồi sửa cho chuẩn. Làm việc tuần tự, không dừng để hỏi; chỗ SPEC/QĐ im lặng thì tự chọn phương án an toàn,
ghi `D-n`.

## 0. Chuẩn bị

```bash
cd D:/FPT/FALL2026/Code/BE-dev-software-license-management
git fetch origin
git worktree add -b fix/w8-budget-audit D:/FPT/FALL2026/Code/w8-budget-audit origin/int/redesign-w8
cd D:/FPT/FALL2026/Code/w8-budget-audit && pnpm install --frozen-lockfile --prefer-offline && pnpm prisma:generate
```

Skill Preflight (đọc đủ `SKILL.md`): `superpowers:systematic-debugging`, `superpowers:test-driven-development`,
`superpowers:verification-before-completion`, repo `.claude/skills/be-quick-check/SKILL.md`. Đọc repo `AGENTS.md`, `CLAUDE.md`, `docs/rules/*.md`.

**Không làm trùng:** lỗi chi phí năm sau (Y+1: ghế bỏ qua `expected_end_date`, ghế có Request không dùng phần năm sau đã lưu) đang được sửa ở nhánh
`fix/w8-budget-next-year` — không sửa lại; nếu thấy chỗ liên quan thì ghi chú. Bằng chứng dữ liệu thật:
`docs/reviews/coordinator-2026-12-02/BUDGET-NEGATIVE-INVESTIGATION.md`.

## 1. Phạm vi flow

`src/modules/budgets/**` (chu kỳ, trần năm, đề xuất/trả về, phiên bản B1→B7, phê duyệt, điều chỉnh bổ sung/chuyển, cam kết + chia tháng + giải phóng theo
ngày + chi + chuyển đầu năm, seat-month, shared-pool-line, running-uncommitted, budget-view/dashboard, review định kỳ, cảnh báo ngưỡng, job đầu năm),
`src/modules/requests/spend/**`, `spend-submission`, `spend-approval`, `reserve-confirmation`, `spend-effects`, `purchase-invoice/**` (xác nhận,
chênh lệch kho, discrepancy, tiết kiệm thực tế), `src/modules/licensing/assignment/assignment-seat-month.repo.ts`, `src/core/seat-month-cost.ts`.
Căn cứ: `D:/FPT/FALL2026/Docs/Decisions/project-decisions.md` (mọi QĐ ngân sách: QĐ-91*, QĐ-97*, QĐ-99*, QĐ-101n, QĐ-103*, QĐ-104*, QĐ-109a,
QĐ-111an, QĐ-116af/as, QĐ-117i/k, QĐ-120e…) và BRD (FR-5.15…5.18 và các mục ngân sách).

## 2. Cách rà — ma trận phủ

Với **mỗi flow**: liệt kê happy path và **mọi unhappy path** — sai dữ liệu đầu vào, sai vai/phạm vi phòng, sai trạng thái/chuyển trạng thái, chưa có hoặc đã
khóa chu kỳ/phiên bản/ngân sách, vượt gốc/vượt dự phòng/không có ngân sách duyệt/báo giá hết hạn, trả về và gửi lại, rút ở từng bước, thao tác đồng thời và
khóa, job chạy lại (idempotent), ranh giới năm/tháng và múi giờ `Asia/Ho_Chi_Minh` vs UTC, làm tròn bigint/VND, dữ liệu của bản cũ.
Mỗi ca ghi: điểm vào (route/job), hành vi đúng theo QĐ/BRD, hành vi thật (file:line), mã lỗi/status, test đang phủ (spec nào) hay **chưa phủ**.
Kiểm thêm: tính trùng giữa đang giữ/đã chi/đang chờ/đang chạy; giải phóng/chi đúng tháng; bước kiểm ngân sách và bảng ngân sách dùng **cùng định nghĩa**.

Ghi `docs/reviews/coordinator-2026-12-02/BUDGET-FLOW-AUDIT.md`: ma trận flow × ca × trạng thái (OK / BUG / UNTESTED), bảng lỗi (nặng trước) mỗi lỗi có
đường kích hoạt + nhãn **hiện tại / dữ liệu cũ / lý thuyết** + mức Critical/Important/Minor.

## 3. Sửa

- Mỗi lỗi: **test đỏ trước** (unit cạnh file; integration khi cần DB), sửa tối thiểu, commit riêng `fix(budgets|requests): … (redesign W8 BA-n)`.
- Ca UNTESTED quan trọng (tiền, quyền, trạng thái): thêm test khóa hành vi đúng.
- **Không đổi nghiệp vụ ngoài QĐ**; QĐ mâu thuẫn hoặc thiếu ⟹ ghi `D-n` "cần Owner", không tự đổi luật.
- Không nới test/gate, không `skip/only`; `logger.error` không nhận object Error (`describeForOperator`/`traceForOperator`); spec cạnh file; test lỗi assert
  `error.code`; tôn trọng gate cỡ file (500 dòng code, spec 400/800) và trần thư mục.

## 4. Kiểm và CI

Bảo vệ máy: **không** chạy test http/integration/e2e/flows, Docker/DB ở máy. Ở máy chỉ: `pnpm typecheck`; lint file sửa
(`NODE_OPTIONS=--max-old-space-size=4096`); `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates`; jest unit file sửa (`CI=true --maxWorkers=2`).
Push `origin fix/w8-budget-audit`, `gh workflow run ci.yml --ref fix/w8-budget-audit --repo SEP490-FALL2026/BE-dev`, so tên test đỏ với run nền của
`int/redesign-w8` mới nhất (lấy dòng `● … › …` từ `gh run view <id> --log-failed`, bỏ `● `/`\r`, `sort -u`): **0 tên đỏ mới**.

## 5. Báo cáo cuối

Ghi đè `D:/FPT/FALL2026/NOTE MD/logsNeon.txt`: skill đã đọc; ma trận tóm tắt (số ca OK/BUG/UNTESTED theo flow); bảng commit → lỗi → test; CI id + so tên;
mọi `D-n` (đánh dấu cái cần Owner). Điều phối review bằng Opus rồi gộp vào `int`.
