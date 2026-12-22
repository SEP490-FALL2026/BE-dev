# HANDOFF — chat điều phối 01–02/12/2026 → chat điều phối sau

> Đọc file này trước, rồi `DECISIONS.md` (mọi quyết định Owner 02/12) cùng thư mục, rồi memory `MEMORY.md` (mọi `feedback_*`,
> `project_coordinator_2026_12_02`). Thư mục việc: `../../audits/budget-audit-2026-12-02/`, `../../packages/notify-clarity-2026-12-02/`, `../../packages/tool-vendor-2026-12-02/`,
> `w8/` (danh sách sửa AI R1–R4, review AI), `BUDGET-NEGATIVE-INVESTIGATION.md`, `REVIEW-BUDGET-NEXT-YEAR.md`.

## 0. Cập nhật cuối chat (02/12 khuya) — đọc trước §1

| Nhánh                                                                                     | Trạng thái                                                                                                                                                                                                                                                                                  | Việc tiếp                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fix/w8-budget-audit-dev` (Neon 1; = `fix/w8-budget-audit` rebase lên `dev`, nhánh cũ bỏ) | Review sâu `audits/budget-audit-2026-12-02/REVIEW-CODE-DEEP-opus.md`: logic T1–T6 đúng; điều phối đã sửa I1 (`module-graph.md`), M5, N1 (`ee8e7e9be`); CI 46687792048                                                                                                                       | Neon làm vòng 2 theo `audits/budget-audit-2026-12-02/CODE-PROMPT-NEON-R2.md` (M1–M4, M7, N2–N4) ⟹ CI xanh **mọi bước quality** ⟹ 1 Opus soát ⟹ PR → `dev`                                      |
| `fix/w8-budget-next-year` (agent Sonnet)                                                  | Review sâu `REVIEW-BUDGET-NEXT-YEAR-DEEP.md`: **B1** — số Y+1 của Người duyệt chi (budget-check) chưa khớp bảng/01-01 (nhóm 1 người cấp lỗi 18 tr thay 12 tr). Agent đang sửa B1 (cách A), integration N1 năm Y tiền đề đúng qua API (bỏ tắt trigger), M2, N1/N2                            | Nhận báo cáo ⟹ **review sâu lại** ⟹ PR. M1 (bảng Y+1 thiếu K1/Request chưa cấp/Request tiếp tục) ⟹ Prompt 4+6; M3 giữ Cost Center của Request                                                  |
| **`dev` ĐỎ theo ngày (mới, 02/12)**                                                       | CI `dev` thuần 46703128977: 7 file đỏ chỉ vì sang 02/12 giờ VN — `_serial/seed-check-runtime`, `installation/seed-bootstrap`, `installation/seed-rerun`, `installation/seed`, `organization/department-effective-year-r2`, `requests/group-request-edge`, `requests/year-start-commitments` | **Ưu tiên 1 của chat mới:** tìm gốc (seed v5 hay test phụ thuộc ngày thật) — nếu seed v5 lỗi theo ngày thì **seed lại VPS có thể hỏng** ⟹ sửa ngay; rồi mọi nhánh rebase lại                   |
| `fix/w8-budget-next-year` — cập nhật                                                      | B1, T1/T2 (dựng qua API, bỏ tắt trigger trên `license_assignments`), M2, N1, N2 xong (HEAD `09b7767ef`); 3 spec mới PASS; CI 46703120469 đỏ **đúng 7 file như `dev`**, không thêm tên đỏ                                                                                                    | Sau khi `dev` xanh lại: rebase/merge `dev`, CI xanh ⟹ review sâu lại (soát B1: Request `EXECUTING` không còn tính ở màn Người duyệt chi; `thisMinor` của Request đang xem chưa theo seat) ⟹ PR |
| `feat/notify-clarity` (Neon 2)                                                            | Đang code (`logsNeonNotify.txt`)                                                                                                                                                                                                                                                            | Review sâu ⟹ rebase `--onto origin/dev 817c93fad` ⟹ PR                                                                                                                                         |
| `fix/w8-ai-r3` (Bảo)                                                                      | R4 + OCR (`w8/AI-FIX-R4.md`), không gấp                                                                                                                                                                                                                                                     | Opus soát ⟹ E2E MODEL B/C/C-OCR/E ≥ 90 % ⟹ PR BE + AI-SERVICE                                                                                                                                  |

**Bài học thêm:** review nhanh 3 phút của Opus bỏ sót lỗi chặn CI ⟹ mọi review nhánh tiền/quyền dùng mẫu **review sâu** (đọc skill, mọi dòng, lần route→SQL,
tính số cụ thể, test phải đỏ khi bỏ fix, đọc **mọi bước** job `quality`). Không tin "0 tên đỏ mới" khi `quality` dừng sớm ở một gate.
**API cho FE sau khi các PR ngân sách merge:** 2 mã 422 mới `PURCHASE_INVOICE.ISSUED_IN_FUTURE` / `SERVICE_MONTH_OUT_OF_RANGE` (preview/nộp/nộp lại),
`issuedOn` < 2000-01-01 ⟹ `VALIDATION_ERROR`, sàn điều chỉnh chỉ trên số cơ sở, pending qua năm tính vào năm hiện tại — liệt kê đủ ở review sâu mục cuối.

## 1. Trạng thái (02/12/2026 tối)

| Việc                                         | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Đợt 8** (TEST + AI + SEED)                 | **Đã merge** `dev` (`242759a6`, PR #120) và `main` (`0a18a392`, PR #121), **đã deploy**, **VPS đã seed lại `shared-demo-v5`**. CI `int` 46641595739 xanh toàn bộ (kể cả quality). Bằng chứng: `../../redesign/w8-2026-12-01/` (PROGRESS/FIX-TEST/review từng làn)                                                                                                                                                                                                                            |
| E2E AI thật đợt 8 (MODEL, Modal)             | `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/report.md`: relation 92,8 %, TERM 98,3 %, F4 423/423, F5 65/65; chưa đạt: relation trừ TERM 89,1 %, câu hỏi 87 %, 5 CONSISTENT sai. Chi phí 0,48 USD                                                                                                                                                                                                                                                                                                      |
| `fix/w8-budget-next-year` (Sonnet)           | Lỗi chi phí năm sau (C6) + N1/N2 xong; review Opus `REVIEW-BUDGET-NEXT-YEAR.md` ⟹ đang sửa R1/R2 (Request nhóm tính theo seat như lượt 01/01), T1 (integration với Request thật), R3, T3 + kiểm seed v5 sau khi gộp int. **Chưa PR.** Owner duyệt N1 (mọi năm dừng ở min(valid_until−1, expected_end_date))                                                                                                                                                                                  |
| `fix/w8-budget-audit` (**Neon 1**)           | Code theo `../../audits/budget-audit-2026-12-02/CODE-PROMPT-NEON.md` (11 task, Q1–Q5 = A). Đang chạy. **Chưa review**                                                                                                                                                                                                                                                                                                                                                                        |
| `feat/notify-clarity` (**Neon 2**)           | Code theo `../../packages/notify-clarity-2026-12-02/CODE-PROMPT-NEON.md` (SPEC 1.1 + đính chính r2). Đang chạy. Tách từ `int` @ `817c93fad` ⟹ phải `rebase --onto origin/dev` trước PR                                                                                                                                                                                                                                                                                                       |
| `fix/w8-ai-r3` (**Bảo**)                     | R3-1…R3-7 xong (CI 46648206320 xanh); review `NOTE MD/e2e-w5/w8/REVIEW-R3-opus.md` ⟹ **R4** (`w8/AI-FIX-R4.md`): I-1 tự nâng CONSISTENT, I-2 neo tên hẹp, I-3 prompt "chờ duyệt" (repo AI-SERVICE), M-1/M-2 luật phủ định, + **R4-6 OCR ảnh/PDF scan** (không gấp)                                                                                                                                                                                                                           |
| Mô tả API đợt 8 (Docs)                       | Docs `main` commit `deeecca` (77 file, 486 operation, 14 đổi contract, 8 thay đổi FE phải xử lý — `changes/2026-12-02-wave8-openapi.md`) + `cb60f75`; review độc lập `REVIEW-API-DOCS-W8.md`: **OK to push**, còn Minor M-1…M-4 (examples v4 `demo-import-vps`/`seat-baseline-k2`, giới hạn 3 trang PDF, ngoại lệ đọc lại sau FAILED khi BE đang tự thử lại) — làm ở lượt mô tả API kế tiếp. **Owner push** (đừng `git add -A`: `Research-AI/archive/*` đang xóa dở là việc riêng của Owner) |
| Gói Tool + vendor + MF-5                     | `../../packages/tool-vendor-2026-12-02/` (khảo sát, research 13 vendor, SPEC/PLAN bản đầu + review). **Chưa xong:** áp review + phạm vi Tool T-1..T-3 (xem README thư mục)                                                                                                                                                                                                                                                                                                                   |
| Nhánh tài liệu `docs/coordinator-2026-12-02` | Mọi giấy tờ 01–02/12; **chưa PR** — gộp vào PR nối tiếp đầu tiên (vd. cùng nhánh năm sau)                                                                                                                                                                                                                                                                                                                                                                                                    |

## 2. Việc tiếp theo (thứ tự)

1. Nhận báo cáo từng làn; mỗi làn **1 Opus review** (không chia nhiều subagent — Owner tiết kiệm token) ⟹ sửa ⟹ PR từ nhánh làn → `dev`
   (tiêu đề + mô tả chuẩn, không attribution) ⟹ Owner squash + deploy. Thứ tự: năm sau ⟹ budget-audit (rebase) ⟹ notify-clarity (rebase) ⟹ AI R3/R4.
2. Mô tả API đợt 8: review độc lập ⟹ Owner push Docs `main`; mỗi PR nối tiếp có đổi OpenAPI ⟹ cập nhật mô tả API.
3. AI R4 xong ⟹ Opus soát ⟹ **E2E lại nhóm B, C, C-OCR, E bằng MODEL** (harness `NOTE MD/e2e-w5/w8/scripts`, map sang seed v5; dựng lại ca N10)
   ⟹ mọi nhóm ≥ 90 % ⟹ PR BE + PR AI-SERVICE (Owner `modal deploy`).
4. Gói Tool + vendor: áp `../../packages/tool-vendor-2026-12-02/REVIEW-opus.md` + phạm vi Tool T-1..T-3 vào SPEC/PLAN ⟹ review ⟹ giao code (Owner định: 2 chat Neon).
5. SPEC/PLAN các flow phụ chưa code (giao Bảo) ⟹ **Prompt 4+6** (Owner thiết kế lại) ⟹ lượt tài liệu cuối (QĐ-121+ từ `DECISIONS.md`, BRD/Scope/US, ERD/State Machine).
6. Dọn: xóa `NOTE MD/ci-baseline-46116992628/` khi không còn agent dùng; gỡ worktree `w8-budget`, `w8-budget-audit`, `w8-notify` sau khi nhánh merge;
   dọn memory dự án (Owner yêu cầu — gom các memory đợt cũ thành bản tóm tắt).

**Owner còn làm:** push Docs `main`; squash/deploy từng PR nối tiếp; `modal deploy` khi có PR AI-SERVICE; xác nhận/hỏi Phú nếu đụng Tool.

## 3. Nợ đã ghi (không mất)

- Flow `mf1-request-contract` đỏ (test tự ghi SQL vi phạm `request_budget_check_years_levels_check`) — có từ trước, nightly.
- Nightly `mutation` đỏ trên nhánh — chưa xác minh có từ trước hay mới (Prompt 4+6).
- Trạng thái ma `BASELINE_NO_HEAD` (không chỗ nào ghi); route `GET /ai/invocations` bị hoãn (QĐ-118b) ⟹ chưa có thống kê AI theo vai.
- Review seed r2 Minor (chú thích cũ, chi tháng đã đóng = 0, `markClosedSeatMonths`); review Y+1 F1 (bảng Y+1 chưa tính K1/Request chưa cấp).
- Prompt 4+6: các mục Minor của mọi review đợt 8 (danh sách trong từng `REVIEW-*.md`).

## 4. Bài học 01–02/12

- **Cursor agent mode tự dừng mỗi lượt** dù prompt cấm ⟹ việc dài giao agent nền (Sonnet) của chat điều phối.
- Agent chạy seed/flows **phải có vòng kiểm thật** (DB tạm Docker riêng `-p`, cổng riêng); "không chạy DB" làm seed bị đoán mò.
- **Mọi SPEC/PLAN phải có review độc lập trước khi giao code**: cả hai lần (ngân sách, thông báo) review đều bắt lỗi chặn trong PLAN.
- Khuyến nghị của điều phối phải soát QĐ mới hơn (C-1 thông báo: QĐ-100t/118c đã thay QĐ-94c).
- Harness E2E: phân biệt câu do model viết với câu mẫu BE trước khi giao sửa (R3-5 sửa nhầm chỗ).
- NOTE MD chỉ để note của Owner; mọi giấy tờ vào `docs/reviews/<topic>-<date>/` hoặc scratchpad.
- Rate limit 5 giờ làm chết agent giữa chừng ⟹ gọi lại đúng agent bằng SendMessage (giữ ngữ cảnh), kiểm `git status` trước.

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 01–02/12. Trả lời tiếng Việt, làm Skill Preflight trước khi hành động (bảng skill ở
> `D:/FPT/FALL2026/CLAUDE.md`). Đọc trước: BE `docs/reviews/coordinator/2026-12-02/HANDOFF-CHAT.md` và `DECISIONS.md` (nhánh `origin/docs/coordinator-2026-12-02`
> nếu chưa vào `dev`), rồi memory `MEMORY.md` (mọi `feedback_*`, `project_coordinator_2026_12_02`). Kiểm bằng git/gh: `origin/dev`, `origin/main`, các nhánh
> `fix/w8-budget-next-year`, `fix/w8-budget-audit` (Neon 1), `feat/notify-clarity` (Neon 2), `fix/w8-ai-r3` (Bảo), PR đang mở; báo cáo ở
> `D:/FPT/FALL2026/NOTE MD/logsNeon.txt`, `logsNeonNotify.txt`; E2E AI ở `NOTE MD/e2e-w5/w8/`. Việc đầu tiên: review từng làn bằng **1 Opus mỗi làn** (không chia
> nhiều subagent), sửa, rồi PR từng nhánh vào `dev` theo thứ tự ở handoff §2 để Owner squash/deploy; song song review mô tả API đợt 8 để Owner push Docs `main`.
> Mở đầu bằng việc xác nhận đã đọc xong và tóm tắt trạng thái trong 5 dòng.
