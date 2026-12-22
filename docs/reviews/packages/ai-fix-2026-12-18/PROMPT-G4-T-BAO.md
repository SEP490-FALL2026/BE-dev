# PROMPT Gói 4 — G4-T: tooling chấm (Bảo) — 22/12/2026

**Bối cảnh:** Gói 3 AI trượt bộ giữ kín (`review/HOLDOUT-G3-2026-12-21.md`). Owner chốt `D21-5`: chỉ deploy AI khi mọi tính năng đạt ≥ 90 % **riêng** ca thuận và ca lỗi, trên bộ giữ kín mới. Trước khi sửa luật AI, tooling chấm phải chấm đúng cổng mới và ghi được dữ liệu cho chẩn đoán. Việc này **chỉ sửa tooling**, không sửa mã sản phẩm.

**Thứ tự ưu tiên:** prompt này > `SPEC-G4.md` 0.2.4 > `SPEC.md` 0.6 (cùng thư mục `docs/reviews/packages/ai-fix-2026-12-18/`) > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo điều phối)

- `git fetch origin`. Đọc `SPEC-G4.md` bản **0.2.4** bằng `git show <ref>:docs/reviews/packages/ai-fix-2026-12-18/SPEC-G4.md`, với `<ref>` = `origin/dev` nếu PR #290 đã merge, chưa thì `origin/docs/coordinator-2026-12-22c`. Tệp trên nhánh tooling là bản cũ, không dùng. Dòng đầu không ghi 0.2.4 ⟹ dừng.
- Nhánh `origin/tests/ai-fix-audit-1218` ở `c57265d9d` (hoặc mới hơn chỉ do bạn). Làm **trên nhánh này**, không phải `dev`, và không merge `dev` vào. Máy có sẵn worktree `D:/FPT/FALL2026/Code/be-ai-fix-g2-audit` đang mở đúng nhánh thì dùng luôn (Git không cho mở một nhánh ở hai worktree); máy khác thì `git worktree add <thư mục> tests/ai-fix-audit-1218`. Rồi `pnpm install --frozen-lockfile`.
- **Không cần** repo AI-SERVICE, GPU hay bộ dữ liệu cho việc này: test dùng dữ liệu tổng hợp tại chỗ. Cần Postgres 17 cục bộ.

## Skill (đọc `SKILL.md` trước khi làm)

`test-driven-development` (viết VD đỏ trước), `incremental-implementation`, `verification-before-completion`.

## Việc

Làm **T-1 → T-6** ở `SPEC-G4.md` §3, theo thứ tự, mỗi T một commit (hoặc hơn), test VD viết trước:

| T | Đọc kỹ | VD |
| --- | --- | --- |
| T-1 chế độ `GATE` / `REPORT` (`--mode`, `AI_AUDIT_MODE`), `--features`, mã thoát, chấm theo ô, `case-map.json`, `storedRelations`, cột `legacy` | §0, §1.1 cả bảng và ba gạch dưới, §2.4 | G4-T-VD-1, VD-1b…VD-1g |
| T-2 ca lỗi + tiêm lỗi (Hóa đơn, Trần) | §1.2 | VD-2, VD-2b…VD-2f, VD-2d' |
| T-3 mẫu số ô `null` | §1.3 hàng §8.3, §3 T-3 | VD-3 |
| T-4 quote | §3 T-4 | VD-4 |
| T-5 `calls` trong JSONL | §0 "Lỗi gọi AI ngoài kịch bản", §3 T-5 | VD-5 |
| T-6 bốn tầng quan sát + sidecar Phân tích tối thiểu, `selectedPass` | §2.1, §2.2, §2.3 (khóa), §4.3 | VD-6 (a), (b1), (b2), (c), (d), (e), (f) |

- Được sửa: `scripts/dev/score-ai-audit.ts`, `test/ai-audit/*.ts`, tệp mới cùng thư mục (khi vượt `max-lines` 500 / hàm 60 dòng). **Không** sửa `src/`, `prisma/`, `test/config/` (trừ khi thêm tệp test mới cần đường dẫn — ghi GAP).
- Tiêm lỗi (T-2): chỉ ở tầng HTTP giữa BE và AI trong tooling (stub HTTP cục bộ hoặc thay `AiServiceClient` trong module test); lỗi phải đi qua `classify` / `callFailure` thật của BE (§1.2). Ghi cách chọn vào PROGRESS.
- Sidecar (T-6): điều phối dựng ở G4-T2 song song. Test VD-6 dùng sidecar **tổng hợp tại chỗ** trong test; runner đọc tệp `analysis-facts.json` **cạnh `labels.json`** của tính năng theo layout (`tune`: `access_request/tune/`; `holdout`: `access_request/`) nếu có.
- Bộ chỉnh / bộ giữ kín: **không** đọc `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/` (chưa có, và không bao giờ đọc). Không cần GPU cho việc này; không bật Modal.

## Kiểm và báo xong

1. `pnpm exec jest --config test/config/jest.ai-audit.cjs --runInBand --runTestsByPath test/ai-audit/score-ai-audit.ai-audit.ts` (+ tệp test mới) xanh; `pnpm lint`, `pnpm typecheck` xanh trên nhánh.
2. Tự chạy đột biến, mỗi cái phải làm đỏ đúng VD:

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-T1 | Đánh giá cổng độ đúng trên tỷ lệ gộp thay vì từng ô | VD-1 |
| MUT-T2 | Ca lỗi bỏ qua so mã invocation (như `expectSuccess: false` cũ) | VD-2 |
| MUT-T3 | Bỏ ô nhãn `null` khỏi mẫu số | VD-3 |
| MUT-T4 | Bỏ qua `quote` `null` (chỉ kiểm khi khác `null`) | VD-4 |
| MUT-T5 | Đếm lỗi gọi từ lượt được chọn thay vì `calls` | VD-5 |
| MUT-T5b | Bỏ điều kiện `parseStatus` khỏi predicate lỗi gọi | VD-5 (ca `INVALID_JSON`) |
| MUT-T2b | Tính 422 của mẫu `SCAN` là lỗi ngoài kịch bản | VD-2b |
| MUT-T1b | Bỏ kiểm "mẫu số 0" | VD-1d |
| MUT-T6 | Hàm đọc sidecar của runner trả `facts: []` | VD-6(b2) |
| MUT-T6b | Gán `BE_DOWNGRADE` cho mọi khóa vắng ở tầng 2 | VD-6(f) |
| MUT-T1c | `REPORT` bỏ qua `case-map.json` khi layout `holdout` | VD-1f |

3. CI đang đỏ ở bước audit vì `mysql2` cho tới khi PR `fix/deps-mysql2` merge vào `dev`. Khi PR đó merge, `git cherry-pick` **đúng commit đó** vào nhánh này (chỉ `pnpm-workspace.yaml`, `pnpm-lock.yaml`), rồi mới chạy CI. Chưa merge thì xong bước 1, 2 và báo Owner. Push nhánh, `gh workflow run ci.yml --ref tests/ai-fix-audit-1218`, chờ xanh.
4. Ghi `docs/reviews/packages/ai-fix-2026-12-18/PROGRESS-G4-T.md` trên nhánh tooling: SHA cuối 40 ký tự, run id CI, bảng MUT (đỏ/sống), bảng GAP, cách tiêm lỗi đã chọn.
5. Một dòng `D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm> ai-fix G4-T <SHA7>`.
6. Báo Owner xong. Không mở PR, không merge.

## Luật cứng

1. Làm đúng `SPEC-G4.md` 0.2.4. Ghi `GAP-n` vào bảng GAP của `PROGRESS-G4-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

**Riêng gói này:** định nghĩa chấm ở `SPEC-G4.md` §1 là **cổng** — đọc được hai nghĩa ở §1 coi như vùng nhạy cảm (dừng T đó, hỏi). Không ghi token, URL app, secret vào tệp hay log.
