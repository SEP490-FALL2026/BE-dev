# Prompt cho Neon — chạy lại nhóm B của E2E AI với BE đã sửa (PR #133)

> **Người làm: ĐÃ XONG 03/12 — thay bằng NEON-PROMPT-dept-equivalent-colleagues.md, không giao lại**

> Owner dán nguyên văn phần dưới vào Neon. Cần bật **Docker Desktop** trước.

---

Bạn chạy lại **nhóm B** (thẻ phân tích AI cho trưởng phòng / Người duyệt chi) của bộ E2E AI đồ án SaaS-Sentry, dùng **model thật trên Modal**, với BE từ nhánh `fix/ai-dept-equivalent-postcheck` (PR #133). Trả lời tiếng Việt.

## Đọc trước

- Harness: `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/README.md` (mục 1–2 cách dựng và chạy, mục 8 chỉ số, dòng ~204 ghi chú sửa 03/12).
- Kết quả và review lượt 02/12: `RESULTS-2026-12-02.md`, `REVIEW-RESULTS-opus.md` (cả mục "Lượt 2"), `RUN-LOG.md` (cách lượt trước dựng môi trường, lỗi đã gặp).

## Trạng thái hiện có

- Worktree BE `D:/FPT/FALL2026/Code/e2e-run-b` đã tạo ở `a9f406ef7` (tip nhánh PR #133). Kiểm `git -C ... log -1`; nếu nhánh có commit mới hơn trên origin thì cập nhật worktree về tip đó.
- Dữ liệu lượt 02/12 đã lưu ở `w8/data/archive-2026-12-02/`. Kiểm lại: `data/pre-w*.json`, `post-w*.json`, `expect-b*.json`, `state*.json`, `results/results-b*` của lượt cũ không còn ở chỗ chạy (freeze từ chối đóng băng lại wave đã có output MODEL — **không** dùng `--force`).

## Các bước

1. Dựng môi trường **dùng một lần** như lượt trước (xem `RUN-LOG.md`): `pnpm install` + `prisma generate` trong worktree; `docker compose -p slm-e2e --profile storage up -d --wait` với DB mới; `.env` lấy từ `D:/FPT/FALL2026/Code/BE-dev-software-license-management/.env`, đổi DB/Redis/MinIO sang compose riêng, giữ `AI_SERVICE_BASE_URL` + `AI_SERVICE_TOKEN` (Modal thật), `RATE_LIMIT_LIMIT=10000`. **Không in token** ra log/báo cáo. Migrate + `pnpm seed:local` (seed v5b), chạy API + worker, kiểm `/healthz` của BE và AI.
2. Tạo `.env.seed.e2e` cho harness theo README; `node setup-data-v5.mjs --verify` phải `ok`.
3. Chạy nhóm B đúng thứ tự README: `predict-b --write` ⟹ với từng wave 1→3: `build-b` ⟹ `snapshot --phase=pre --wait` (SIMULATED) ⟹ `freeze` ⟹ bật `MODEL` ⟹ `snapshot --phase=post --wait` ⟹ `score-b` ⟹ (wave 1: `run-b-routes --part=1`) ⟹ về `SIMULATED` ⟹ `release-wave` (trừ wave 3). Sau đó `run-b-routes --part=3`, `score-b --waves=1,2,3`, `run-b-seed`.
4. Lỗi do harness (không phải model/BE) ⟹ sửa tối thiểu trong `w8/scripts`, ghi `RUN-LOG.md` (giờ, bước, lỗi, sửa gì), chạy lại bước đó. Nghi lỗi BE/AI ⟹ ghi bằng chứng vào `SUSPECTED-BE-AI-BUGS.md`, **không** sửa repo BE/AI.
5. Dừng nếu số lần gọi model vượt ~120 (dự kiến 63–66).
6. Viết `w8/RESULTS-B-2026-12-03.md`: chỉ số B (mẫu số 66+), `confidentWrong`, coverage, cổng cứng, từng ca sai + nguyên nhân; ghi rõ **N05 và X03 đã đổi kỳ vọng ngày 03/12** (đóng băng trước khi gọi model) và **không** chấm lại dữ liệu 02/12 bằng kỳ vọng mới.
7. Dọn: dừng API/worker; `docker compose -p slm-e2e --profile storage down -v`; `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree remove D:/FPT/FALL2026/Code/e2e-run-b`; xóa `w8/.env.seed.e2e`.

## Ràng buộc

Không sửa, commit hay push repo BE/AI. Không đụng working tree chính BE (`Code/BE-dev-software-license-management`, đang ở nhánh khác của Owner).

## Báo cáo lại cho điều phối (Claude)

Chỉ số B + cổng cứng (đạt/không), ca sai và nguyên nhân, số lần gọi model, sửa harness đã làm, việc dọn còn lại.
