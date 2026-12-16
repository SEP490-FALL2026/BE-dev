# Mẫu checklist review code (bắt buộc — AGENTS.md §4, Owner 16/12/2026)

Chép bảng này lên **đầu** mỗi báo cáo `packages/<gói>/review/REVIEW-<nhánh>-<ngày>.md`. Mỗi dòng đánh `[x]` kèm **bằng chứng** (lệnh đã chạy, run id, tệp:dòng, tên skill) hoặc `[-]` kèm lý do không áp dụng. Còn dòng `[ ]` ⟹ **không được** kết luận "Đạt" / "merge được" / mở PR merge.

| #   | Bước (AGENTS.md §4)                                                                                                                                                 | Trạng thái | Bằng chứng |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------- |
| 1   | Skill đã **đọc** (tên cụ thể): `code-review-and-quality`, `verification-before-completion`; tiền/quyền/DB thêm `security-and-hardening`, `doubt-driven-development` | [ ]        |            |
| 2   | Nhánh, base, SHA cuối 40 ký tự; `git diff --stat base...SHA`                                                                                                        | [ ]        |            |
| 3   | Đọc **toàn bộ** diff `src/` + `prisma/` (kể cả tệp phụ, lớp tách mới, phần giải xung đột)                                                                           | [ ]        |            |
| 4   | Đọc diff test/support/seed/README/tệp sinh; **mọi kỳ vọng bị sửa/xóa** có lý do theo SPEC (liệt kê)                                                                 | [ ]        |            |
| 5   | Đối chiếu từng mục SPEC/PLAN/QĐ (bảng mục ⟹ tệp:dòng ⟹ đúng/lệch); ca SPEC hai nghĩa ⟹ hỏi Owner, không tự chọn                                                     | [ ]        |            |
| 6   | Kiến trúc: `ARCHITECTURE.md`, ranh giới capability, `docs/rules/*` (thứ tự khóa, module-structure)                                                                  | [ ]        |            |
| 7   | Migration / trigger / CHECK: đọc toàn bộ, diff định nghĩa hàm với bản trước, thứ tự áp, khóa (`-` nếu không có)                                                     | [ ]        |            |
| 8   | Production wiring: provider trong module, route trong `openapi.json`, job/listener đăng ký, không có code chỉ test gọi                                              | [ ]        |            |
| 9   | Bảo mật / quyền: ai gọi được từng route mới, grant ủy thác, 403/404 không lộ tồn tại, dữ liệu nhạy cảm                                                              | [ ]        |            |
| 10  | **≥ 5 đột biến tự chạy** (bảng: đột biến ⟹ test bắt; unit trên worktree tạm, integration ⟹ nhánh `mut/`)                                                            | [ ]        |            |
| 11  | CI + nightly + MUT CI của coder **đúng SHA cuối** (run id, kết luận; đọc log MUT đỏ đúng test đích)                                                                 | [ ]        |            |
| 12  | Phản biện độc lập: subagent đối kháng (≤ 1 Opus) hoặc lý do bỏ; **đã hỏi Owner** có chạy chéo khác hãng (Codex/Antigravity) không                                   | [ ]        |            |
| 13  | Graphify (luồng gọi) hoặc `git show`/`git grep` đúng SHA cho câu hỏi chéo module                                                                                    | [ ]        |            |
| 14  | Báo cáo của reviewer phụ lưu **nguyên văn** vào `.dev/docs` ⟹ `packages/<gói>/review/`                                                                              | [ ]        |            |
| 15  | Báo cáo trung thực: phần đã đọc/chạy, phần chỉ dựa CI/subagent, phần **chưa làm**                                                                                   | [ ]        |            |
| 16  | Sau merge: `dev` chứa đúng patch đã review; migration mới ⟹ PR `scripts/verify/merged-migrations.txt`                                                               | [ ]        |            |

**Kết luận chỉ được ghi khi 16 dòng không còn `[ ]`.**
