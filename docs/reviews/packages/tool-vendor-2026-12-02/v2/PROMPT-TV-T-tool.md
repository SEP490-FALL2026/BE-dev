> **04/12 — CHUYỂN SAU DEMO** (Owner; `ERRATA-2.3.md` E-0). Không giao trước demo.

Người làm: ____ (Owner điền) — **chat mới TV-T**; **Phú review** trước khi merge

# PROMPT TV-T — gói _tool-vendor / MF-5_: Tool collector sửa phần nhẹ về dữ liệu cá nhân (repo `Tool-SEP`, ~5 giờ)

## 0. Vai trò và bối cảnh

Bạn là coder Python của Tool collector (`Tool-SEP`, Windows desktop + CLI) trong đồ án SaaS-Sentry. Gói _tool-vendor / MF-5_ (demo 07/12/2026) có 5 lane; lane này **chỉ** ở repo `Tool-SEP`,
**không** đụng repo BE. Demo **không** chạy phần gửi lên BE thật, nhưng Tool được trình bày/chạy thử cho thầy cô ⟹ sửa phần nhẹ về dữ liệu cá nhân (audit `AUDIT-TOOL-DATA.md` I-1(d), I-2, I-6, M-7).
**Không** đổi wire gửi BE (`be_batch.py`, `be_status.py`, `be_uploader.py`), **không** đổi logic bắt usage, **không** làm T-1/T-2/T-3 (sau demo). Không hỏi lại trừ 4 trường hợp dừng ở LUẬT CỨNG 8.

**Phiên bản tài liệu (bắt buộc đọc):** **SPEC 2.2** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/tool-vendor-2026-12-02/v2/SPEC-2.2.md` §11, §15; **PLAN 2.2** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/tool-vendor-2026-12-02/v2/PLAN-2.2.md` mục "TV-T";
audit `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/tool-vendor-2026-12-02/v2/AUDIT-TOOL-DATA.md` (mục I-1, I-2, I-6, M-7). Đọc trên đĩa; **KHÔNG** sửa gì trong `coord-1204`.

## 1. Skill Preflight (bắt buộc — ghi tên + mục đích ở đầu báo cáo)

| Skill                                        | Đường dẫn `SKILL.md`                                                                                                           | Tóm tắt                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| `superpowers:executing-plans`                | `C:/Users/Asus/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/executing-plans/SKILL.md`                | tự làm hết task; mơ hồ ⟹ quyết, ghi `Ruling: …`         |
| `superpowers:test-driven-development`        | `C:/Users/Asus/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/test-driven-development/SKILL.md`        | test trước, thấy đỏ, code tối thiểu, thấy xanh          |
| `superpowers:verification-before-completion` | `C:/Users/Asus/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/verification-before-completion/SKILL.md` | không tuyên bố xanh khi chưa chạy `unittest` trong lượt |

## 2. Worktree

```bash
git -C D:/FPT/FALL2026/Code/Tool-SEP fetch origin
git -C D:/FPT/FALL2026/Code/Tool-SEP worktree add -b feat/tool-privacy-light D:/FPT/FALL2026/Code/tool-tv-t origin/main
cd D:/FPT/FALL2026/Code/tool-tv-t
python -m unittest discover -s tests -v      # phải xanh trước khi sửa; đỏ sẵn ⟹ ghi tên test vào log, không sửa ngoài phạm vi
```

- Ghi `PROGRESS-tv-t.md`, `OVERNIGHT-DECISIONS-tv-t.md` ở `docs/reviews/packages/tool-vendor-2026-12-02` trong worktree `Tool-SEP` (tạo thư mục nếu chưa có), commit cùng nhánh.
- Không chạy Tool thật trên máy (không đăng nhập tài khoản AI, không mở `.runtime` thật); test dùng dữ liệu giả có sẵn (`tests/fixtures`, `tests/synthetic.py`).

## 3. LUẬT CỨNG (bản cho repo Python)

1. Không đổi hành vi ngoài SPEC 2.2 §11 ⟹ ghi `D-n` "cần Owner" vào `PROGRESS-tv-t.md`, **giữ hành vi cũ**.
2. Refactor/tách file: liệt kê mọi kiểm tra cũ trong commit message và giữ hết.
3. Mỗi file `.py` sửa có test tương ứng (sửa/thêm trong `tests/`).
4. Không xóa/skip test, không nới kiểm tra để xanh.
5. Test cũ đỏ vì hành vi đổi trong phạm vi ⟹ sửa, ghi D-n kèm tên test.
6. Kiểm local: `python -m unittest <file test> -v` mỗi task, `python -m unittest discover -s tests -v` cuối lane. Repo có CI GitHub ⟹ chạy sau commit cuối (nếu không có workflow, ghi "không có CI").
7. Push **nhánh riêng** `feat/tool-privacy-light`; **KHÔNG** PR (Owner/Phú mở), **KHÔNG** push `main`/`test`, không merge.
8. Chạy không người ⟹ phương án **an toàn nhất** (che nhiều hơn, không ít hơn), ghi `OVERNIGHT-DECISIONS-tv-t.md`. **Chỉ dừng** khi: xóa test/code chưa duyệt; đổi hành vi ngoài SPEC; push `main`; thao tác phá dữ liệu thật trên máy.
9. Không `git stash` qua worktree; tắt tiến trình theo **PID**; không in email/token thật.
10. Commit tiếng Anh, không tên AI/attribution. Không thêm dependency.
11. Không đụng repo BE, không đụng `be_batch.py`, `be_status.py`, `be_uploader.py`, `be_credential.py`, module bắt usage (`claude_usage.py`, `agy_*`, `codex_*`).

## 4. Kiểm cuối lane + báo cáo

- [ ] `python -m unittest discover -s tests -v` xanh (dán số test + kết quả). Push. Ghi `LANE TV-T DONE sha=<sha>` ⟹ báo Phú review.
- Báo cáo `D:/FPT/FALL2026/NOTE MD/logs-tool-vendor-tv-t.txt`: skill + mục đích; bản SPEC/PLAN; `git log --oneline origin/main..HEAD`; D-n, OVERNIGHT-DECISIONS; kết quả unittest; điều chưa xác minh (gồm "không chạy Tool thật").

---

## Lane TV-T — task

| Task | Nội dung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Giờ | Test (file có thật trên `main`)                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ----------------------------------------------------------------- |
| T1   | `mask_email(value: str) -> str` (`'alice@corp.vn'` ⟹ `'a***@corp.vn'`; chuỗi không phải email ⟹ giữ nguyên); HTML báo cáo **mặc định che** email ở Codex (`report_html.py:620-644`), agy (`:701-767`), Claude (`:883-889` + `claude_accounts.py:153` "email · org id" ⟹ che email, org id hiển thị dạng rút gọn hoặc bỏ); dòng đầu báo cáo "Chỉ trên máy này, không gửi lên hệ thống"; cờ CLI `--show-full-email` (mặc định tắt, chỉ khi chạy tay); sửa docstring `report.py:1-7` cho đúng (báo cáo cục bộ có email, đã che mặc định) | 2   | `tests/test_report.py`, `tests/test_claude_accounts.py`           |
| T2   | `usage_retention.py` (`:87-88`) `maintain_usage`: dọn kho của **mọi** công cụ, kể cả công cụ đang bỏ chọn                                                                                                                                                                                                                                                                                                                                                                                                                             | 0,5 | `tests/test_usage_retention.py`                                   |
| T3   | Gỡ Claude Enterprise Analytics khỏi bản desktop: khi chạy dạng frozen (`getattr(sys, 'frozen', False)`) không gọi `claude_enterprise` (`__main__.py:205-215`), không hiện khối (`report_html.py:773-791`); bản source giữ opt-in                                                                                                                                                                                                                                                                                                      | 0,5 | `tests/test_claude_enterprise.py`, `tests/test_desktop_frozen.py` |
| T4   | Sửa tài liệu: `USER_GUIDE_VI.md:38` (bỏ "Tool không upload gì" ⟹ mô tả `be-upload` + lịch 17:00), `:68,328` và `README.md:75` (agy **đã** gửi lên server khi có trong allowlist), `README.md:40` (Tool đọc `csrfToken` của agy tại máy, không gửi đi), `QUICKSTART-TEST.md:45`, `WINDOWS-APP-VI.md:55,96` (khuyên cài vào `%LOCALAPPDATA%`, nêu thư mục `.runtime`); chạy toàn bộ unittest; push                                                                                                                                      | 2   | `python -m unittest discover -s tests -v`                         |

| Task | AC đo được                                                                                                                                                                                                            |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1   | HTML dựng mặc định từ dữ liệu giả có email của 3 công cụ ⟹ không chuỗi email đầy đủ nào (test tìm regex email đầy đủ = 0; chỉ dạng `x***@domain`); có dòng "Chỉ trên máy này"; với `--show-full-email` ⟹ email đầy đủ |
| T2   | dữ liệu giả Claude > 30 ngày, Claude bỏ chọn ⟹ sau `maintain_usage` bị xóa; công cụ đang chọn vẫn dọn như cũ                                                                                                          |
| T3   | giả lập frozen ⟹ không gọi API Admin (mock không bị gọi), HTML không khối Enterprise; không frozen ⟹ hành vi cũ                                                                                                       |
| T4   | grep 4 tài liệu không còn 3 câu sai; toàn bộ unittest xanh                                                                                                                                                            |
