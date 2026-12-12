# Prompt cho Neon — PR #133 lượt 2: sửa S-5 + "phòng đã có" chỉ đếm đồng nghiệp + chạy lại nhóm B

> **Người làm: Owner (qua Neon)**

> Owner dán nguyên văn phần dưới vào Neon. Cần Docker Desktop cho phần chạy lại B. Thay cho bản trước của file này.

---

Repo BE NestJS/Prisma đồ án SaaS-Sentry. Trả lời tiếng Việt; tên file/hàm/commit giữ tiếng Anh.

## Bối cảnh

Lượt chạy lại nhóm B (PR #133 `a9f406ef7`, báo cáo `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/RESULTS-B-2026-12-03.md`): primary 97 %, nhưng cổng `confidentWrong = 0` trượt ở X08 do lỗi BE **S-5**. Phân tích đầy đủ + cách sửa: `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/REVIEW-RESULTS-opus.md` mục **"Lượt 3"** — đọc đủ trước khi làm.

Làm trong worktree `D:/FPT/FALL2026/Code/ai-postcheck` (nhánh `fix/ai-dept-equivalent-postcheck`). `git pull` trước. Không đụng working tree chính BE.

## Việc 1 — sửa S-5 (commit riêng, TDD trước)

`quotesTool` (`src/modules/ai-assist/decision-analysis*/analysis-tool-names.policy.ts`) so trên chuỗi đã bỏ dấu nên "gọi Teams"/"bạn team" khớp neo `goi Teams`/`ban Teams` của gói "Canva (plan: Teams)". Sửa **chỉ thân `quotesTool`**, giữ chữ ký:

- tính bản giữ dấu thẳng hàng với `source`: `marked = fold(reason, true).replace(/[\p{Pd}\s]+/gu, ' ').trim()`;
- neo có tên bắt đầu `goi ` hoặc `ban ` chỉ được chấp nhận khi `keepsPlanPrefix(marked.slice(index, end))` đúng (đoạn gốc là "gói"/"bản" có dấu); nếu `marked.length !== source.length` ⟹ bỏ mọi neo tiền tố;
- neo khác giữ nguyên; `allowsAnchor` vẫn chạy trên `source`. Áp cho CONSISTENT và CONTRADICTS, mọi loại fact.

Spec (viết trước, phải đỏ rồi xanh) — 9 ca ở review Lượt 3: X08 "gọi Teams" ⟹ SILENT và `DUP_HELD` ra ASK_MORE; X02 "bạn team lead" ⟹ SILENT; "gói Teams" có dấu ⟹ CONSISTENT; như trên dạng NFD ⟹ CONSISTENT; "bản Team" ⟹ CONSISTENT; không dấu "goi Teams" ⟹ SILENT (đánh đổi bảo thủ); CONTRADICTS với quote "gọi Teams" ⟹ SILENT; neo không tiền tố "Canva Teams" ⟹ CONSISTENT; mọi spec R5-C hiện có vẫn xanh.

## Việc 2 — "phòng đã có công cụ tương đương" chỉ đếm đồng nghiệp (commit riêng, TDD)

Quyết định Owner 03/12: fact `DEPT_HAS_EQUIVALENT` chỉ tính ghế của **người khác người thụ hưởng** của chính dòng mà fact thuộc về: Request cá nhân và mục phiếu dùng `row.employeeId` (người thụ hưởng, không phải người tạo); Request nhóm xét từng dòng theo `lineEmployeeId`; Request nhóm không có dòng (`employeeId = null`) thì không loại ai. Ghế "khác người thụ hưởng" gồm: ghế cá nhân của thành viên khác trong phòng; ghế của phòng (`owningDepartmentId`) gắn người khác; ghế của phòng không gắn ai (`employeeId` null). Ghế của phòng gắn chính người thụ hưởng thì loại. Không đổi điều kiện hiệu lực ghế (`validFrom <= hôm nay < validUntil`, kể cả ghế đã thu hồi còn hạn) và không đổi cách xác định thành viên phòng. Nếu `getMemberIdsOfDepartments` không trả trưởng phòng thì báo lại, không tự sửa. Không còn ai khác giữ thì không sinh fact. **Nhãn fact giữ nguyên là tên ứng dụng, không thêm tên hay số người.** `SAME_GROUP_HELD`, `EQUIVALENT_ASSESSED` và luật mức thẻ không đổi.

Cách làm: đổi `equivalentPlansOf` / `departmentEquivalentsOf` (`assignment-department.repo.ts:71`, `assignment.service.ts:143`, `licensing.api.ts:324`) để trả về người giữ theo phòng và gói (ví dụ `Map<departmentId, Map<planId, holderKey[]>>`, trong đó `holderKey` là `employeeId`, hoặc `dept-seat:<assignmentId>` cho ghế phòng không gắn người). Lọc theo từng dòng trong `inventoryFacts` (`analysis-facts.service.ts:142-149`). **Không** loại người thụ hưởng ngay trong SQL theo cả lô: một lô có nhiều Request cùng phòng thì ghế của người A vẫn là "đồng nghiệp" đối với Request của người B.

Spec (đỏ trước): (a) chỉ người thụ hưởng giữ ⟹ không có fact DEPT, và `DUP_HELD` vẫn còn; (b) người thụ hưởng và đồng nghiệp cùng giữ ⟹ có fact, nhãn không đổi; (c) người thụ hưởng chưa giữ gì, đồng nghiệp giữ ⟹ fact giữ nguyên như cũ; (d) một lô hai Request cùng phòng, A giữ còn B không ⟹ thẻ A không có fact (nếu không ai khác giữ), thẻ B có fact; (e) Request nhóm hai dòng A, B, chỉ A giữ ⟹ dòng A không có fact, dòng B có; (f) mục phiếu: mỗi mục loại người thụ hưởng của chính mục đó; (g) ghế phòng không gắn ai ⟹ vẫn có fact, ghế phòng gắn chính người thụ hưởng ⟹ không; (h) ghế của trưởng phòng được tính cho nhân viên (khẳng định hành vi hiện tại của `memberIdsOfMany`; nếu thực tế khác thì báo lại); (i) Request nhóm không có dòng ⟹ không loại ai.

Cả hai việc dùng chung `analysis-context-v5` (PR chưa deploy — giữ v5). Cập nhật `docs/reviews/packages/ai-postcheck-2026-12-03/CHANGES.md`. Nếu mô tả fact trong OpenAPI nói phạm vi "phòng" thì sửa + `pnpm openapi:export`.

Kiểm nhanh: `pnpm typecheck`, eslint theo file đổi, `pnpm rules:check`, `pnpm arch:check`, `jest src/modules/ai-assist`. Không full suite (CI chạy theo PR). Commit tiếng Anh, không attribution; push nhánh (PR #133 cập nhật). Chờ CI PR xanh (`gh pr checks 133 --watch`); đỏ thì so với run CI `dev` cùng ngày trước khi kết luận.

## Việc 3 — harness + chạy lại nhóm B

1. `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/data/expect-lib.mjs`: **không** mã hóa luật đồng nghiệp trong harness. Kỳ vọng sinh từ fact BE thật ở ảnh chụp SIMULATED, nên fact nào biến mất thì kỳ vọng tự mất; tự lọc trong harness sẽ che lỗi BE. Chỉ đổi một điều: N02 và X09 nhận `CONSISTENT|SILENT` ở `DEPT_HAS_EQUIVALENT`. Đây là quyết định của điều phối 03/12, **đưa ra sau khi đã thấy output lượt trước**, với lý do model 4B dao động và quan hệ này không hiện trên thẻ. Phải ghi nguyên văn câu này trong README mục ghi chú 03/12 và trong `RESULTS-B-2026-12-03-r2.md`. Muốn `predict-b` bớt drift thì có thể cập nhật `predict-b.mjs`, nhưng nó chỉ để so sánh.
2. Trước khi chạy, lưu trữ vào `data/archive-2026-12-03/`: `data/pre-w*.json`, `data/post-w*.json`, `data/expect-b*.json` (gồm `.drift`, `.predicted`, `.sha256`), `data/state*.json`, `results/results-b*.json` (và `.jsonl`), `results/summary.json`. Không chấm lại dữ liệu lượt 03/12 bằng kỳ vọng mới.
3. Chạy lại **chỉ nhóm B** đúng như `NEON-PROMPT-e2e-rerun-b.md` (trong `D:/FPT/FALL2026/Code/specs-1203/docs/reviews/coordinator/2026-12-03`, hoặc `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/specs-2026-12-03:docs/reviews/coordinator/2026-12-03/NEON-PROMPT-e2e-rerun-b.md`) — worktree mới từ tip PR #133, compose `slm-e2e` DB mới, seed v5b, `.env` từ BE chính (không in token), setup `--verify`, `predict-b --write`, 3 wave pre ⟹ freeze ⟹ MODEL ⟹ score, routes, B-seed. Không `--force`. Sau mỗi `freeze`, đọc `expect-b.drift.json` và liệt kê trong báo cáo từng ca bị mất hoặc thêm fact `DEPT_HAS_EQUIVALENT` so với lượt 03/12, kèm lý do (ai là người giữ còn lại). Ca nào mất fact mà phòng vẫn có đồng nghiệp giữ gói tương tự thì ghi là nghi lỗi BE, không phải chỉ là drift.
4. Viết `RESULTS-B-2026-12-03-r2.md` (chỉ số, cổng cứng, ca sai + nguyên nhân, số lần gọi model; dừng nếu > 120). Dọn: dừng API/worker, `docker compose -p slm-e2e --profile storage down -v`, gỡ worktree, xóa `.env.seed.e2e`.

## Báo cáo cho điều phối (Claude)

Hash 2 commit + spec thêm, kết quả kiểm, CI PR #133, chỉ số B + cổng cứng, ca đổi tập fact, số lần gọi model, việc dọn.
