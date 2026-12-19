# PROMPT Gói 3 — Sửa AI sau chẩn đoán (Neon) — SPEC 0.5 §13 — 19/12/2026

**Thứ tự ưu tiên:** SPEC 0.5 (§13 thắng mọi mục trên ở các điểm nó nêu; **§13.11 thắng §13.1–§13.10, §13.12 thắng §13.11**, kể cả allowlist bổ sung và quy trình cổng `tune/` ở §13.11 mục 4 — thay bước 5 dưới) > prompt này > PLAN 0.4 > `PROMPT-G2-NEON.md` (hợp đồng runner/scorer, quét rò rỉ, quy trình Modal dev) > skill. Đọc trên nhánh tài liệu `docs/coordinator-2026-12-19` (SHA điều phối gửi khi giao). Mục tiêu (`D19-4`, Owner 19/12): **cả ba tính năng đạt cổng SPEC §1**; Modal dev dùng thoải mái, luôn `modal app stop -y saas-sentry-ai-dev` cuối mỗi lượt; không deploy `saas-sentry-ai`, không đụng `holdout/`.

## Đọc trước

- `SPEC.md` §1, §4.2, §5.1, §8 và **§13**; `DIAG-G3.md` (của bạn, `tests/ai-fix-audit-1218`); `PROMPT-G2-NEON.md` (hợp đồng runner/scorer, lệnh, quét rò rỉ).

## Nhánh và allowlist

| Repo | Nhánh (từ)                                                                     | Được sửa                                                                                                                                                                                                                                                                                                              |
| ---- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BE   | `fix/ai-fix-g3` từ `origin/dev` mới nhất (≥ `1f8fe8887`, ghi SHA vào PROGRESS) | `ai-assist/ceiling-document/ceiling-span.policy.ts` (+ spec), `ai-assist/invoice-reading/invoice-span.policy.ts` (+ spec), `ai-assist/decision-analysis-model/analysis-postcheck.policy.ts`, `analysis-tool-assertion.policy.ts` (+ spec), một policy dùng chung mới cho ngoại lệ phủ định trong cùng thư mục (§13.4) |
| AI   | `fix/ai-fix-g3` từ `b0ec823c5e42ede5fdf398756e0387b60c001288`                  | `src/ai_service/schema_v2.py`, `src/ai_service/prompts/invoice_extraction_v6.py` (mới), `src/ai_service/prompts/access_request_analysis_v4.py` (mới), `src/ai_service/app.py`, `src/ai_service/app_v2.py` (version), `modal_app.py` (chỉ payload `generate`, §13.6), test tương ứng                                   |
| AI   | `test/ai-fix-audit-1218` (tiếp)                                                | đúng một nhãn `eval/ai-fix/access_request/tune/labels.json` `TN-ARA-15` ⟹ `SILENT` + `MANIFEST.sha256` (§13.7); báo cáo `eval/reports/2026-12-2x-ai-fix-g3-*.md`                                                                                                                                                      |
| BE   | `tests/ai-fix-audit-1218` (tiếp)                                               | `docs/reviews/packages/ai-fix-2026-12-18/PROGRESS-AI-FIX-G3.md`; runner/scorer chỉ khi cần (ghi GAP)                                                                                                                                                                                                                  |

Tệp ngoài bảng ⟹ GAP, dừng. Worktree riêng mỗi nhánh.

## Thứ tự

1. **Code + test (TDD):** VD-40 → VD-48 (tên test bắt đầu bằng mã VD), test cũ xanh. BE: `be-quick-check` (+ `pnpm test:gates`, `pnpm arch:check`). AI: `uv run pytest -q`, `uv run ruff check src tests eval`.
2. **MUT-40 → MUT-46** chạy máy: mỗi đột biến một lần, ghi assertion đỏ (tệp:dòng, Expected/Received), hoàn tác, `git status` sạch.
3. **CI** `gh workflow run ci.yml --ref fix/ai-fix-g3` (BE) xanh.
4. **Nhãn** §13.7 (commit riêng).
5. **Chấm thử `tune/` 3 lượt** liên tiếp trên BE `fix/ai-fix-g3` + AI `fix/ai-fix-g3` (deploy dev ⟹ `/healthz` ghi version `inv-prompt-v6`, `ara-prompt-v4` ⟹ warmup ⟹ 3 lượt runner + scorer ⟹ stop). Ghi bảng cổng × 3 lượt như `DIAG-G3.md` §4.2. Dưới cổng vì chất lượng ⟹ chỉnh prompt (tối đa 2 vòng, §13.5), chấm lại 3 lượt.
6. Đạt 3 lượt ⟹ ghi **bốn SHA** (BE ứng viên `fix/ai-fix-g3`, AI ứng viên `fix/ai-fix-g3`, BE tooling, AI tooling) + lệnh PowerShell chấm giữ kín như Gói 2 vào `PROGRESS-AI-FIX-G3.md`. Dừng; điều phối review code, merge, rồi tự chấm giữ kín.

Quét rò rỉ trước mọi push (như Gói 2). Một dòng `D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm> ai-fix G3 <SHA7 BE>/<SHA7 AI> tune <đạt|đỏ> <số GAP>`. Push chỉ các nhánh trong bảng. Không mở PR, không merge.

## Luật cứng

1. Làm đúng SPEC 0.5. Ghi `GAP-n` vào bảng GAP của `PROGRESS-AI-FIX-G3.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).

Thêm: không sửa nhãn nào ngoài `TN-ARA-15`; không dùng mẫu / họ mẫu của `holdout/`; không `git stash`; commit không attribution AI. Hóa đơn tiền là vùng nhạy cảm: test cũ của `invoice-span` đổi kỳ vọng vì §13.2 (dòng lệch tiền không còn `VERIFIED`) ⟹ ghi GAP liệt kê từng test + lý do, làm tiếp.
