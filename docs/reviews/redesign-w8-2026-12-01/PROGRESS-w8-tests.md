# W8 TEST — tiến độ

Skill đã đọc: `superpowers:using-superpowers`, `agent-skills:using-agent-skills`,
`superpowers:systematic-debugging`, `superpowers:test-driven-development`,
`superpowers:executing-plans`, `.claude/skills/be-quick-check/SKILL.md`,
`superpowers:verification-before-completion`, `superpowers:dispatching-parallel-agents`,
`superpowers:using-git-worktrees`, `agent-skills:git-workflow-and-versioning`,
`agent-skills:incremental-implementation`, `ponytail:ponytail` (full).

## Phạm vi và resume

- Worktree `D:/FPT/FALL2026/Code/w8-tests`, nhánh `fix/w8-tests`, nền `07cd642b6`
  (`origin/int/redesign-w8`, fetch thành công 01/12/2026).
- Thứ tự: TX → T0 → T1 → T2 → T3 → T4 → T5 → T6. T7 không làm, không xóa test.
- ERRATA thắng tài liệu khác. Không sửa src, gate/manifest/config, assertion hoặc file AI/SEED.
- Owner bổ sung bảo vệ máy: không local HTTP/integration/e2e/flows/Docker/DB/seed;
  lint chỉ file sửa, `NODE_OPTIONS=--max-old-space-size=4096`; Jest unit chỉ spec sửa,
  `CI=true`, `--maxWorkers=2`; lệnh nặng tuần tự. Full test chỉ chạy trên CI GitHub.
- Primary sửa/kiểm/push tuần tự; subagent `tx_readonly_audit` chỉ đọc và trả bằng chứng TX.
- Cron Windows `Codex-W8-Tests-Ping-2h30`: Ready, interval `PT2H30M`, thread
  `01a22dc3-c5b0-7f70-be71-fd9035576ab3`. Script và log ở `NOTE MD/CodexCron/`.
  NextRun lúc kiểm: 04:16:31 ngày 01/12/2026 UTC+07. Chỉ chạy khi user đăng nhập;
  queue/resume thực chưa được thử để không tiêm ping vào lượt đang thực thi.

## Chuẩn bị và nền

- `git fetch origin`: sandbox chặn SSH; chạy lại với quyền được review, exit 0.
- SPEC tồn tại ở `origin/int/redesign-w8`; tạo worktree đúng nhánh, không merge/rebase.
- `pnpm.cmd install --frozen-lockfile --prefer-offline`: exit 0 (1070 packages),
  lượt sandbox EACCES được thay bằng lượt có quyền mạng; `pnpm.cmd prisma:generate`: exit 0.
- Thư mục baseline prompt không tồn tại. Đã tải lại `gh run view 46116992628
--repo SEP490-FALL2026/BE-dev --log-failed`: run failure, SHA
  `595cdc4872de98495cd6657da5a2ebdd0f7839c1`.
- Trích log bằng `NOTE MD/CodexCron/ci-failures.mjs` (có assert self-check):
  **637 tên đỏ, 108 file**, log Jest lặp hai phần nên loại duplicate `(file, name)`.
  Dữ liệu khôi phục ở `NOTE MD/ci-baseline-46116992628/`; không gọi đây là CI mới.

## Gói

| Gói | SHA                                 | Trạng thái                                                                 | Kiểm tra / CI                                                                   | Hết đỏ / còn đỏ / đỏ mới                                 |
| --- | ----------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------- |
| TX  | `9e2c330ae`                         | đã push; 16 ca/4 file chờ Owner; không xóa                                 | rules:check 565 files/4240 links/0 errors; diff --check exit 0                  | chưa áp dụng                                             |
| T0  | `649549951` + `cd552651`        | CI đầu failure; 6 regression PASS; đang sửa hồi quy fixture                | CI 46490975786: HTTP/inband/E2E xanh, quality 4 unit đỏ; integration 560 tên đỏ | hết đỏ 81 / còn nền 556 / mới 8 (4 integration + 4 unit) |
| T1  | diagnostic `116e98f62`; fix commit kế tiếp | đủ 55 tên nền/byCode rỗng; helper/callers + 7 regression chờ CI | typecheck/lint/arch/rules/openapi exit 0; gates 19 suites/371 tests; CI sau T2        | chưa đo fix                                              |
| T2  | —                                   | chưa bắt đầu                                                               | —                                                                               | chưa đo                                                  |
| T3  | —                                   | chưa bắt đầu                                                               | —                                                                               | chưa đo                                                  |
| T4  | —                                   | chưa bắt đầu                                                               | —                                                                               | chưa đo                                                  |
| T5  | —                                   | chưa bắt đầu                                                               | —                                                                               | chưa đo                                                  |
| T6  | —                                   | chưa bắt đầu                                                               | —                                                                               | chưa đo                                                  |

## Quyết định và nợ

Xem `OVERNIGHT-DECISIONS-w8-tests.md`. Không có kết luận full suite xanh.
Đọc tracker, quyết định, git log và trạng thái CI trước khi resume; không làm lại gói xong.
