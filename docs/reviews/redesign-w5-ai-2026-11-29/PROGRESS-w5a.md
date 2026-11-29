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

| Gói                           | Trạng thái | SHA | Ca SPEC             | Lệnh kiểm / số thật | CI                 |
| ----------------------------- | ---------- | --- | ------------------- | ------------------- | ------------------ |
| C0                            | đang làm   | —   | §5.6, S7            | —                   | chưa chạy          |
| T1                            | chờ C0     | —   | §5.1–5.5, §8.1      | —                   | chưa chạy          |
| T2                            | chưa làm   | —   | §6.6, S5            | —                   | chưa chạy          |
| T4                            | chưa làm   | —   | §6.4.2, §6.7, §6.12 | —                   | chưa chạy          |
| T3                            | chưa làm   | —   | §10 T10             | —                   | chưa chạy          |
| B1 → B2 → B3 → B4 → B12 → B5  | chưa làm   | —   | §6.2                | —                   | CI lần 1 chưa chạy |
| B6 → B7 → B9 → B11 → B8 → B13 | chưa làm   | —   | §6.3–6.10           | —                   | CI lần 2 chưa chạy |
| T6 → B10                      | chưa làm   | —   | §6.11               | —                   | CI lần 3 chưa chạy |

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

Chưa chạy; chưa có luật mới được triển khai.

## Mã lỗi/thông điệp mới

Chưa có.

Full test chỉ chạy trên CI GitHub.
