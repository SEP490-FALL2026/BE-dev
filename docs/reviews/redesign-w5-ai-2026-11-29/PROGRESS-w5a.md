# PROGRESS — W5a

Skill-first: đã đọc `ponytail` (full), `superpowers:using-superpowers`, `superpowers:executing-plans`, `superpowers:test-driven-development`, `.claude/skills/be-quick-check/SKILL.md`, `superpowers:verification-before-completion`, `superpowers:using-git-worktrees`, `openai-docs` và `writing-good-tests.md`.

SPEC/PLAN/QUESTIONS bản 2.0; làm một mình, tuần tự, một nhánh. SPEC/PLAN và LUẬT CỨNG thắng workflow chung của skill. Unit chạy theo file; integration/http chỉ viết và chạy trên CI.

## Nền và phạm vi

- `git fetch origin` thành công; SPEC hiện diện trên `origin/dev` tại `f7995cba8d0c82814ae482f58a3a5487796abb20`.
- Worktree `D:/FPT/FALL2026/Code/w5a`, nhánh `feat/redesign-w5a`, đã push upstream. Identity `baophi852 <baophi852@gmail.com>`.
- Checkout gốc có hai file archive đợt 6 bị xóa chưa commit; giữ nguyên, không thao tác các file đó.
- `pnpm.cmd install --frozen-lockfile --prefer-offline`: exit 0, 1070 packages; `pnpm.cmd prisma:generate`: exit 0, Prisma 7.9.1. Sandbox chặn network ban đầu; lệnh chạy lại với quyền network thành công.
- Baseline được Owner chỉ định: CI `46116992628` (637 test đỏ/108 file theo prompt; chưa tải kết quả để xác minh độc lập).
- Task Scheduler `Codex-W5a-Ping-2h`: đã đăng ký `Ready`, chu kỳ 2 giờ, thời hạn 24 giờ, gửi `codex queue --resume` vào thread `01a22846-ef7c-7373-81ae-64fa01b7e505`. Script/log: `D:/FPT/FALL2026/NOTE MD/CodexCron/w5a-ping.ps1`, `w5a-ping.log`. Chưa có lượt chạy tự động; file `w5a-stop` chặn ping khi kết thúc.

## Gói

| Gói                           | Trạng thái             | SHA       | Ca SPEC             | Lệnh kiểm / số thật                                                                                                 | CI                                |
| ----------------------------- | ---------------------- | --------- | ------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| C0                            | xong BE; D-1 chờ duyệt | be9cc527  | §5.6, S7            | 15 JSON; clone mới autocrlf=true 30/30 SHA-256; typecheck/arch/rules/OpenAPI exit 0; 349 gates pass                 | chưa chạy; pydantic ngoài phạm vi |
| T1                            | xong-unit, chờ CI      | 29fc188e  | §5.1–5.5, §8.1      | 80 pass/0 fail; 349 gates; typecheck/lint/arch/rules/export/capabilities exit 0; 2 đột biến bị diệt và restore xanh | chưa chạy                         |
| T2                            | xong-unit, chờ CI      | 9927fead  | §6.6, S5            | 4 test mới + fallback: 9 pass/0 fail; 349 gates; typecheck/lint/arch/rules/export exit 0; 2 integration chỉ viết    | chưa chạy                         |
| T4                            | xong-unit, chờ CI      | commit T4 | §6.4.2, §6.7, §6.12 | 206 pass/0 fail; 349 gates; typecheck/lint/arch/rules/export/prisma validate+generate exit 0; integration chỉ viết  | chưa chạy                         |
| T3                            | chưa làm               | —         | §10 T10             | —                                                                                                                   | chưa chạy                         |
| B1 → B2 → B3 → B4 → B12 → B5  | chưa làm               | —         | §6.2                | —                                                                                                                   | CI lần 1 chưa chạy                |
| B6 → B7 → B9 → B11 → B8 → B13 | chưa làm               | —         | §6.3–6.10           | —                                                                                                                   | CI lần 2 chưa chạy                |
| T6 → B10                      | chưa làm               | —         | §6.11               | —                                                                                                                   | CI lần 3 chưa chạy                |

## Pre-flight giao diện

| Sản xuất → dùng   | Giao diện                                      | Kết luận                                                        |
| ----------------- | ---------------------------------------------- | --------------------------------------------------------------- |
| C0 → T1           | byte vàng, `replyNote`, code point             | T1 parse và kiểm SHA; chưa có schema trước C0                   |
| T1/T4 → B9/B11    | contract v2, repo DB, lỗi client               | giữ v1 gửi tới T6, giữ v1 đọc lịch sử lâu dài                   |
| B1/B2 → B3/B4/B12 | câu PERSON chuẩn, luật theo key, mode bắt buộc | chỉ APPROVE; group theo người; không nới guard cũ               |
| B4/B12 → B5       | cờ trong bộ nhớ trước ghi checklist            | cần cả xác nhận nhu cầu trước đó và dòng được duyệt             |
| B6/B7 → B9/B13    | facade bước mở và căn cứ theo vai              | vòng tự quét, không listener/ghi trong tx giao bước             |
| B11 → B8          | F4 qua documentId                              | VERIFIED so tuyệt đối; nhiều dòng không điền quantity/unitPrice |
| B7/CI → T6 → B10  | thay 3 route trước gỡ tóm tắt/khóa             | không gỡ trước CI xanh                                          |

## Đột biến

| Gói | Đột biến                                          | Đỏ → restore xanh                                                      |
| --- | ------------------------------------------------- | ---------------------------------------------------------------------- |
| T1  | UTF-16 thay code point; bỏ retry                  | 2 fail/18 pass → 20 pass; 7 fail/30 pass → 37 pass                     |
| T2  | bỏ `!isBlocked`                                   | 1 fail/3 pass → 4 pass                                                 |
| T4  | bỏ SKIP LOCKED (SQL unit); bỏ subject id; bỏ NFKC | 1 fail/2 pass → 3 pass; 2 fail/1 pass → 3 pass; 1 fail/4 pass → 5 pass |

Chi tiết lệnh `git restore` và giới hạn bằng chứng trong `pkg/T1.md`, `pkg/T2.md`, `pkg/T4.md`. Chưa chạy đột biến DB trên CI.

## Mã lỗi/thông điệp mới

`AI.QUEUE_EXPIRED` (T4, nội bộ; không thêm thông điệp HTTP). Các lỗi client T1 không tạo mã HTTP mới; mapper v1 giữ nguyên.

Full test chỉ chạy trên CI GitHub.

## Bằng chứng bổ sung

- Baseline đã tải artifact và `--log-failed`, xác minh bằng lệnh: 637 test đỏ / 108 file. Parser giữ tên từng test, thông điệp và failure block ở `D:/FPT/FALL2026/NOTE MD/CodexCron/w5a-baseline-46116992628-tests.json` (637 khóa duy nhất). Run: https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628; head `595cdc4872de98495cd6657da5a2ebdd0f7839c1`.
- Cron xác minh lại: `PT2H`, `P1D`, lần kế `2026-11-30T02:11:41+07:00`.
- C0: clone cục bộ mới ở `D:/FPT/FALL2026/NOTE MD/CodexCron/w5a-c0-clone`, `core.autocrlf=true`, 30/30 SHA-256 đúng. Không kiểm bản repo AI.
- T1: thêm hai method bắt buộc vào fake `UnconfiguredModel` trong `ai-service-clients.service.spec.ts` để consumer hiện có biên dịch; không đổi assertion/kỳ vọng. File thuộc capability `ai-service/**` của làn kỹ thuật (PLAN §3.1).
- T1: schema red ban đầu do thiếu module (0 test chạy); sau triển khai, ca base64 5 MiB đỏ thật (`RangeError` ở regex), sửa round-trip Buffer và 20/20 schema test xanh. Không gọi đây là red của toàn bộ 20 assertion.
