# Prompt cho Neon — "phòng đã có công cụ tương đương" chỉ đếm đồng nghiệp (thêm vào PR #133)

> Owner dán nguyên văn phần dưới vào Neon. Làm **trước** `NEON-PROMPT-e2e-rerun-b.md` (chạy lại nhóm B dùng bản này).

---

Repo BE NestJS/Prisma đồ án SaaS-Sentry. Trả lời tiếng Việt; tên file/hàm/commit giữ tiếng Anh.

## Quyết định Owner 03/12

Fact AI `DEPT_HAS_EQUIVALENT` ("phòng đã có công cụ tương đương") hiện tính **cả ghế của chính người xin**, nên trùng ý với fact `SAME_GROUP_HELD` ("bạn đang giữ gói cùng nhóm"). Ví dụ: An (ENG) giữ ChatGPT Team, xin ChatGPT Plus ⟹ thẻ hiện cả (1) "An đang giữ ChatGPT Team" và (2) "Phòng ENG đã có ChatGPT Team" — (2) chính là ghế của An.
**Luật mới:** `DEPT_HAS_EQUIVALENT` chỉ đếm ghế của **người khác** trong phòng (loại người thụ hưởng của Request; với Request nhóm/phiếu: loại người thụ hưởng của **chính dòng/Request** mà fact thuộc về). Phòng không còn ai khác giữ ⟹ không sinh fact. `SAME_GROUP_HELD` không đổi. AI chỉ rà soát/đề xuất, người duyệt quyết.

## Làm việc ở đâu

Worktree `D:/FPT/FALL2026/Code/ai-postcheck` (nhánh `fix/ai-dept-equivalent-postcheck`, PR #133). `git pull` trước. Không đụng working tree chính BE.

## Việc

1. Tìm chỗ dựng fact (`src/modules/ai-assist/decision-analysis*`, bắt đầu từ `analysis-facts.service.ts` quanh dòng 147 và query lấy ghế của phòng). TDD: spec đỏ trước — ca An (chỉ An giữ ⟹ không có fact DEPT), ca An + Bình cùng giữ (fact DEPT chỉ nêu ghế của Bình), ca Request nhóm/phiếu hai người, ca người xin chưa giữ gì nhưng đồng nghiệp giữ (fact giữ nguyên).
2. Sửa tối thiểu. Đếm/nhãn của fact theo người khác. Kiểm hậu kiểm `analysis-postcheck.policy.ts` (luật mới của PR này) vẫn đúng.
3. Bump `ANALYSIS_CONTEXT_VERSION` (đã là `analysis-context-v5` trong PR này ⟹ giữ v5 nếu chưa deploy; ghi chú trong `docs/reviews/ai-postcheck-2026-12-03/CHANGES.md`).
4. Cập nhật mô tả fact trong OpenAPI/catalog nếu có câu chữ "phòng đã có" mô tả phạm vi; `pnpm openapi:export` nếu đổi.
5. Kiểm nhanh: `pnpm typecheck`, eslint theo file đổi, `pnpm rules:check`, `pnpm arch:check`, `jest src/modules/ai-assist`. Không chạy full suite (CI chạy theo PR).
6. Commit nhỏ, tiếng Anh, không attribution; push nhánh (PR #133 tự cập nhật). Không merge, không push `dev`.
7. Harness E2E (`D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/`): sửa `data/expect-lib.mjs` để kỳ vọng `DEPT_HAS_EQUIVALENT` theo luật mới (không tính ghế của chính người xin), chạy `node predict-b.mjs --write` ở chế độ `--dry` nếu có; ghi vào `README.md` mục ghi chú 03/12. KHÔNG freeze (bước chạy lại B làm).

## Báo cáo cho điều phối (Claude)

Hash commit, spec thêm, kết quả kiểm, CI PR #133, file harness đổi, ca B nào đổi kỳ vọng.
