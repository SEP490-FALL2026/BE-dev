# PROMPT cho Neon — kiểm định EGM gói Đợt 1 (`d1-so-lieu-2026-12-12`), Stage 6 → 9

Bạn **chỉ review**, **không code**, **không sửa** SPEC/PLAN/PROMPT của gói và **không** chạy `egm-resolve`. Chat điều phối (Claude) sẽ gom báo cáo
của bạn, hỏi Owner rồi mới sửa gói.

## Bối cảnh

- Gói: SPEC 1.2 + PLAN 1.2 + PROMPT Đợt 1 "số liệu khớp giữa các màn" của BE SaaS-Sentry (NestJS + Prisma + PostgreSQL): tiền trả về khi điều
  chuyển (FB-20), số Request chờ cấp (FB-19), cam kết chuyển năm tự tính (FB-06, FB-07), bỏ "Dùng lâu dài" (FB-11), đọc tệp BM-10 (FB-04, FB-05),
  trần dự phòng kho 30 % (NEW-01). Gói **chưa** giao code.
- Stage 5 (Zoom Out + Inventive Catalyst) **đã chạy** — đừng chạy lại; đọc kết quả để không lặp:
  `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1/zoom_out_report.md` (1 Blocker, nhiều Major — dòng Request nhóm, Cost Center chuyển năm, cổng FB-07,
  hạn cuối năm, migration "lâu dài").

## Đầu vào EGM

- **TargetFile** (bản ghép SPEC + `## Implementation Plan` = PLAN + PROMPT): `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/TARGET-d1-so-lieu-2026-12-12.md`
  - FeatureRange: dòng **1..327** · DetailedRange: dòng **328..470** (ranh giới là tiêu đề `## Implementation Plan` dòng 328).
  - Nguồn gốc (chỉ đọc): `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/{SPEC,PLAN,PROMPT-NEON}.md`.
- **GoldfishContext** (tệp lớn — grep/đọc có chọn lọc, không đọc hết):
  - Sổ quyết định: `D:/FPT/FALL2026/Docs/Decisions/project-decisions.md`
  - BRD: `D:/FPT/FALL2026/Docs/Requiments/BRD - HỆ THỐNG QUẢN TRỊ BẢN QUYỀN PHẦN MỀM & TỐI ƯU CHI PHÍ CÔNG NGHỆ.md`
  - Góp ý hội đồng: `D:/FPT/FALL2026/Docs/Requiments/REVIEW 3/NoteGhiAm.md`
  - Quyết định Owner: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/coordinator/2026-12-12/DECISIONS.md`
  - `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/backlog/TONG-HOP-VIEC.md`, `…/backlog/REVIEW3-DOI-CHIEU.md`
  - Codebase (code = `origin/dev` `24416dd7f`): `D:/FPT/FALL2026/Code/coord-1204` (`src/`, `prisma/`, `test/`, `package.json`, `.claude/skills/`,
    `.github/workflows/`, `docs/guides/quy-trinh-code-ai.md`, `docs/guides/containers.md`)
  - Gói dọn code chạy **trước** và xóa bớt code (cần biết để không review thứ sắp mất):
    `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md`

## Chạy

`/egm:egm-review` với TargetFile trên, GoldfishContext trên, chạy **lần lượt từng stage 6 → 7 → 8 → 9** (Step = `6`, rồi `7`, `8`, `9`; không
Stage 5). Không checkpoint giữa stage (coi như uninterrupted), không chạy resolve.

- Stage 6: chỉ TargetFile (không GoldfishContext, không standard).
- Stage 7, 9: một lượt (không review-loop). Stage 8: thêm đường dẫn báo cáo Stage 5, 6, 7 vào ngữ cảnh.
- Reviewer: dùng model rẻ của harness nếu chọn được.

## Đầu ra (thư mục `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1/`)

- `comprehension_report.md`, `critic_report.md`, `intermediate_zoom_out_report.md`, `implementation_readiness_report.md` (không ghi đè
  `zoom_out_report.md`).
- `consolidated_review_report.md`: gộp cả Stage 5 → 9, xếp 🔴 Blocker / 🟡 Major / 🟢 Nit, bảng truy vết phát hiện → việc; mỗi Blocker/Major có
  trích dẫn (tiêu đề hoặc câu ngắn của target, đường dẫn tệp code thật) hoặc ghi `unverified`.
- Viết tiếng Việt; giữ nguyên tên file, hàm, mã lỗi, lệnh.
- Báo một dòng vào `D:/FPT/FALL2026/NOTE MD/logs.txt` khi xong (đường dẫn báo cáo tổng).

## Luật

1. Không sửa tệp nào ngoài thư mục đầu ra; không commit, không push.
2. Không đọc `.env`, không in secret; không truy cập VPS (số liệu VPS trong SPEC coi là khẳng định chưa kiểm, ghi `unverified`).
3. Không tự quyết lựa chọn nghiệp vụ — chỉ nêu phát hiện và đề xuất có lựa chọn.
