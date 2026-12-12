# HANDOFF — chat điều phối 30/11–01/12/2026 → chat điều phối sau

> Đọc file này trước, rồi: thư mục đợt 8 [`redesign-w8-2026-12-01`](../../redesign/w8-2026-12-01/) (**`ERRATA-2026-12-01.md` trước**, rồi SPEC, PLAN,
> QUESTIONS, SEED-TABLE, ba CODE-PROMPT), track AI [`ai-upgrade-2026-12-01`](../../packages/ai-upgrade-2026-12-01/), danh sách Prompt 4+6
> [`coordinator/2026-11-30/PROMPT-4-6-TASKS.md`](../2026-11-30/PROMPT-4-6-TASKS.md); handoff
> [`coordinator-2026-11-29`](../2026-11-29/HANDOFF-CHAT.md) §5 (cách so CI theo từng test) và §6 (bài học); memory `MEMORY.md` (mọi
> `feedback_*`, `project_coordinator_2026_11_30`, `project_prompt46_reachability`).

## 1. Trạng thái (01/12/2026 tối)

| Việc                               | Trạng thái                                                                                                                                                                                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev` = `origin/main` (cây) | **`7deb4c24`** — đợt 6 rút gọn (#115) + đợt 5 AI hỗ trợ duyệt (#117); **đã deploy** (Backend CD `46445094576`; `main` `e424be3f`)                                                                                                                                                     |
| Repo AI `AI-SERVICE`               | `main` = contract v2 (AI-1…AI-4, #2), đã deploy app demo `saas-sentry-ai`. **AI-5 (gỡ v1) PR #3 mở**, chờ Owner merge + `modal deploy`                                                                                                                                                |
| Tài liệu API (Docs)                | đợt 6: `f68e041` + `6ad98ee`; đợt 5: `1bba326` + `f5d1e1d` (review độc lập đã áp) — Owner push Docs `main`                                                                                                                                                                            |
| E2E đợt 5 (BE↔Modal thật)          | `NOTE MD/e2e-w5/report.md`: A/D/E 100 %; phân tích relation 73,7 % (TERM kéo xuống), F4 87 % (0 ô sai-mà-xác-minh); sửa ở đợt 8 + track AI                                                                                                                                            |
| Review sâu đợt 5+6                 | 3 Opus (nghiệp vụ/tiền/quyền; đường đi AI; đối kháng + kiến trúc): không Critical; phát hiện đã vào SPEC đợt 8                                                                                                                                                                        |
| **Đợt 8**                          | SPEC/PLAN 1.1 + QUESTIONS + SEED-TABLE (Owner **đã duyệt** SEED-TABLE 01/12) + ERRATA; 3 vòng review Opus. Nhánh `int/redesign-w8` = `dev` + tài liệu                                                                                                                                 |
| **Code qua đêm 01→02/12**          | 3 phiên: **Codex** làn TEST `fix/w8-tests` (TX→T0…T6, không T7); **Cursor** làn AI `feat/w8-ai` (A0→A3S→A1…A8→D1); **phiên 3** làn SEED `feat/w8-seed` (S0a…S3b2→S5→S6, S4 cuối). Mỗi phiên tự tạo worktree `Code/w8-tests`, `Code/w8-ai`, `Code/w8-seed` từ `origin/int/redesign-w8` |
| Track AI eval + nâng cấp           | SPEC/PLAN 1.2 sẵn (`packages/ai-upgrade-2026-12-01/`); **chưa giao code** — chạy song song sau khi đợt 8 vào `int` (cần seed v5)                                                                                                                                                               |

Báo cáo sáng: `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`, `logsCursor.txt`, `logsSeed.txt`; patch gói dừng ở `NOTE MD/CodexCron`, `CursorCron`, `SeedCron`.
Nền CI đỏ để so: `NOTE MD/ci-baseline-46116992628/` (637 tên test / 108 file).

## 2. Quyết định Owner 30/11–01/12 (chưa vào sổ QĐ — gom ở lượt tài liệu cuối, QĐ-121+)

| Chủ đề                     | Quyết định                                                                                                                                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cờ Finance cam kết đầu năm | Chép từ cam kết **gần nhất trước đó** của cùng Request; chưa có ⟹ đọc checklist 1.2 + 1.7 theo người được duyệt                                                                                                                                                     |
| Đối chiếu khi duyệt        | Gia hạn vẫn đối chiếu; xác nhận gửi sẵn lần đầu được chấp nhận (xác nhận thừa bỏ qua im lặng); audit ghi gói trùng theo người                                                                                                                                       |
| F5 hóa đơn đã xác nhận     | Đọc **bản chụp** lưu lúc xác nhận (cột JSON, migration `20261216…`); hóa đơn cũ ⟹ tính lại + nhãn                                                                                                                                                                   |
| F4                         | Lưu nội dung lần gọi chỉ `{documentId, sha256, sizeBytes}`; POST sau FAILED (mọi mã) tạo bản đọc mới (tính hạn mức 20/giờ); hóa đơn ngoại tệ gọi model 2 lần — giữ                                                                                                  |
| AI sự cố                   | `mode()` chặn MODEL chưa cấu hình; 401/404/stub không tiêu lượt thử; ngắt mạch; lỗi DB tạm thời thử lại + log                                                                                                                                                       |
| Ngôn ngữ thẻ AI            | Chỉ dịch nhãn/câu mẫu hiển thị theo `Accept-Language`; model vẫn `vi`; không migration                                                                                                                                                                              |
| Luật thời hạn (TERM)       | Bằng code: xin > 2× thời lượng nêu **và** chênh ≥ 1 tháng ⟹ `ASK_MORE`; nhiều/không rõ ⟹ `SILENT`; không thời hạn ⟹ không CONTRADICTS                                                                                                                               |
| Chặn tiêm lệnh             | Chỉ tín hiệu rõ (JSON, chỉ dẫn cho AI, giả danh hệ thống, ép trả nhãn, từ xin quyết định); URL và "duyệt" đơn lẻ hợp lệ                                                                                                                                             |
| Test đợt 8                 | Sửa theo nguyên nhân gốc (không xóa hết); **xóa test luồng đã bỏ trong đợt 8** sau khi Owner duyệt danh sách TX (`pkg/tx.md`)                                                                                                                                       |
| Seed                       | v5 dựng song song rồi bỏ v4; mọi luồng đang dùng 2–3 bản ghi mỗi trạng thái dựng được (gồm 3 nháp); ngày theo ngày seed, **seed lại 1–2 ngày trước demo**; F4 giả lập nhận PDF demo bằng dấu hiệu; MF-5 mô phỏng, làm lại sau Tool + Excel/CSV vendor               |
| AI                         | Modal chỉ là server (có thể chuyển sang server GPU riêng); test được dùng **dữ liệu/hóa đơn thật**; mục tiêu ≥ 90 % mọi nhóm happy + unhappy; 9B chỉ khi đủ tiêu chí; OCR thử trước; ngân sách $18 test (hỏi ở $15), giữ $12 cho demo                               |
| Phạm vi                    | Đợt 8 **không** có Tool (dev khác làm); sau đợt 8: nối Tool↔BE, map Excel/CSV từ gói business team 5 seat Owner đã mua. Demo + thuyết trình trước **30/12/2026**                                                                                                    |
| Prompt 4+6                 | Review **từng file/hàm/class/dòng** của `src` (~2.415 file, ~283k dòng) có sổ phủ 100 %, luồng xuyên suốt, nhãn reachability, săn luồng ma (`AWAITING_BUDGET`, `AWAITING_FINANCE_REVIEW`, vòng nhiều bước NEED của Request nhóm, 10 ứng viên dọn từ review đợt 5+6) |

## 3. Việc tiếp theo (thứ tự) — sáng 02/12

1. **Đọc 3 báo cáo**; `git fetch`; với mỗi nhánh (`fix/w8-tests`, `feat/w8-ai`, `feat/w8-seed`): đọc diff + PROGRESS/OVERNIGHT-DECISIONS; kiểm CI **theo
   từng tên test** so với nền (cách ở handoff 29/11 §5; script mẫu: lấy dòng `● … › …` từ `gh run view <id> --log-failed`). **Opus review mỗi làn 2 vòng**
   (luật reachability + nhãn hiện tại/dữ liệu cũ/lý thuyết; brief trung tính — bộ lọc an toàn Opus từng báo nhầm `reasoning_extraction`, khi đó viết lại
   ngắn bằng Sonnet + Opus soát).
2. **Owner duyệt danh sách xóa test** `pkg/tx.md` (làn TEST) ⟹ giao T7.
3. **Gộp vào `int/redesign-w8`** theo PLAN (A0 trước; xung đột chủ ý PLAN §3.3); khi A3S + A6 vào `int` ⟹ báo làn SEED làm **S4**.
4. CI đầy đủ trên `int` (so tên test), review Opus phần gộp, PR `int/redesign-w8` → `dev` (tiêu đề + mô tả chuẩn, không attribution), Owner squash ⟹ deploy
   ⟹ **seed lại VPS** theo runbook S6b ⟹ API description đợt 8 (quy trình `Figma UI-UX/API-Integration/changes/maintenance.md`, review độc lập).
5. Giao **track AI eval + nâng cấp** (`packages/ai-upgrade-2026-12-01/PLAN.md`, một agent + Owner bỏ hóa đơn thật vào `NOTE MD/ai-eval/private/`), sau khi seed v5 có trên `dev`.
6. Sau đợt 8: nối Tool↔BE + map Excel/CSV vendor; rồi **Prompt 4+6**; rồi lượt tài liệu cuối (QĐ-121+, BRD/Scope/US, ERD/State Machine).

**Owner còn làm (nếu chưa):** push Docs `main`; merge PR AI #3 + `modal deploy`; đặt `AI_SERVICE_TIMEOUT_MS=120000` trên VPS; phát hành POL-MF1 có
`1.2-08`/`1.7-08` (hoặc seed lại); ngày giờ demo (bật GPU ấm 30 phút trước).

## 4. Nợ ngoài đợt 8 (đã ghi để không mất)

- FE: phải gửi nhiều phần mềm qua `POST /request-tickets` (gom theo `ticketRef`), Request nhóm qua `POST /group-requests` (hàng đợi trả một dòng) — FE từng
  báo "bị tách" do gọi sai route. `FE-web` local có 6 commit chưa push (không phải của điều phối).
- Repo AI: test `test_pdf_isolation` chập chờn trên Windows (track AI gói G8); tiến trình đọc PDF nhận cả env (G8).
- E2E harness `NOTE MD/e2e-w5/scripts` cứng email seed v4 — track AI dùng `seed-map.json` / tài khoản eval (SPEC AI §5.4).

## 5. Bài học 30/11–01/12

- **Reviewer dựng lỗi trên luồng không còn tồn tại** (KPI-2 "Request nhóm nhiều bước NEED"): mọi phát hiện nặng phải lần tới code sinh điều kiện + nhãn.
- **Agent SPEC kết luận sai "không dựng được"** (`DRAFT` vẫn tạo được qua `POST /access-requests/drafts`): điều phối tự kiểm các khẳng định "luồng ma".
- **Prompt nhắc "log object lỗi" mà không nói cách** ⟹ batch R1 truyền Error vào `logger.error` làm sập process ở production (StructuredJsonLogger) — luôn
  chỉ rõ helper `describeForOperator`/`traceForOperator`.
- Phiên làm việc có thể khởi động lại giữa chừng ⟹ subagent chết, để lại thay đổi chưa commit: luôn kiểm `git status` worktree trước khi báo "đang chạy".
- Không dùng lại nhánh đã squash-merge (xung đột add/add) — việc mới mở nhánh mới từ `dev`.
- Soát lần 3 vẫn bắt lỗi chặn thật (dấu hiệu PDF bị pdf-lib ghi hex; prompt cấm đúng file S5 phải sửa) — với tài liệu giao code qua đêm, luôn soát lại sau vòng sửa cuối.

## 6. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 30/11–01/12. Trả lời tiếng Việt, làm Skill Preflight trước khi hành động (bảng skill ở
> `D:/FPT/FALL2026/CLAUDE.md`). Đọc trước: BE `docs/reviews/coordinator/2026-12-01/HANDOFF-CHAT.md` trên `origin/dev` (nếu chưa merge thì nhánh
> `origin/docs/redesign-w8-spec`), rồi memory `MEMORY.md` (mọi `feedback_*`, `project_coordinator_2026_11_30`, `project_prompt46_reachability`), rồi thư mục
> `docs/reviews/redesign/w8-2026-12-01` (ERRATA trước) và `docs/reviews/packages/ai-upgrade-2026-12-01`. Kiểm bằng git: `origin/dev`, `origin/int/redesign-w8`,
> `fix/w8-tests` (Codex), `feat/w8-ai` (Cursor), `feat/w8-seed` (phiên 3), PR đang mở (BE + `AI-SERVICE` #3). Báo cáo qua đêm ở
> `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`, `logsCursor.txt`, `logsSeed.txt`. Việc đầu tiên: review, audit, verify thật kỹ code qua đêm của ba nhánh theo SPEC
> (kiến trúc, codebase, flow và nghiệp vụ thực tế, không fake/hard-code; CI so từng tên test với nền `NOTE MD/ci-baseline-46116992628/`), Opus review mỗi làn
> 2 vòng, đưa Owner danh sách xóa test TX để duyệt, rồi gộp vào `int/redesign-w8` (handoff §3). Mở đầu bằng việc xác nhận đã đọc xong và tóm tắt trạng thái
> trong 5 dòng.
