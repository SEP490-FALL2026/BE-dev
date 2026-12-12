# Rà trước demo lượt 3 — kế hoạch (05/12/2026, chat điều phối lượt 8)

> Chuẩn bị trong lúc chờ seed v6 (`fix/seed-demo-v6`, Neon đang làm, chưa `PACKAGE READY`). Chạy sau khi seed v6 xong review.
> Nguồn: `../../coordinator/2026-12-05b/HANDOFF-CHAT.md` §3, `../pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md`,
> `../case-matrix-2026-12-03/CASE-MATRIX-{A,B}.md`, `../pre-demo-audit-2026-12-03/AUDIT-PASS1.md` §5–§6.
> Vai trò điều phối: chỉ review/verify/audit; sửa code giao Neon. Agent chỉ Sonnet tới 10/12, brief ghi "không tạo agent con/fork";
> mọi phát hiện Critical/Important điều phối tự đọc code kiểm lại trước khi báo Owner.

## A. Review seed v6 (§3.1) — checklist khi log có `PACKAGE READY`

| # | Kiểm | Cách |
| --- | --- | --- |
| A1 | Diff chỉ trong `src/cli/seed/**`, fixture, PDF/font, test seed, docs seed | `git diff --stat origin/dev...fix/seed-demo-v6 -- . ':!src/cli/seed' ':!docs'` phải rỗng (trừ test seed/font ghi rõ) |
| A2 | 11 `VD-n` có assertion trong spec seed, kỳ vọng không bị nới | grep `VD-1`…`VD-11` trong `*.spec.ts`; so số với bảng prompt |
| A3 | `SEED-RUN-V6.md`: ngân sách còn lại D0 ≥ 0 cả 4 phòng; Y+1 ≥ chi phí ghế (≈ ×1,1); chênh lệch công ty ≤ 5 % | đọc + đối chiếu một phòng bằng SQL trên DB local `seed-v6` |
| A4 | PDF: mở INV-01 (12 ghế), INV-08 (5 ghế), Claude Team 2 dòng; có "Hóa đơn giá trị gia tăng", "Mã số thuế" đúng dấu, khớp DB | rút lớp chữ (`pdftotext`/pdf-parse) + xem ảnh 1 trang |
| A5 | Danh mục đúng 8 app, không Slack/Zoom/Adobe ở mọi bảng | SQL đếm theo tên trên DB local |
| A6 | ≥ 2 bản ghi mỗi trạng thái (bảng §4 của AUDIT-PASS1 làm danh sách màn) | SQL `GROUP BY state` |
| A7 | Chạy lại: `seed:local -- --continue` exit 2; `seed:reset` chạy lại được | chạy trên stack `seed-v6` |
| A8 | **Tự chạy lại 4 đột biến** trong worktree tách riêng: MUT-1 (DES Y+1 = 60 tr), MUT-3 (INV-01 = 10), MUT-4 (font không dấu), MUT-6 (Claude 1 dòng) | mỗi đột biến: sửa 1 chỗ ⟹ test seed phải đỏ ⟹ hoàn nguyên |
| A9 | CI xanh trên nhánh ⟹ mở PR → `dev` (hỏi Owner trước khi push nếu Neon chưa push) | `gh run list --branch fix/seed-demo-v6` |

## B. Việc đã biết từ INPUT-BACKLOG — trạng thái trên `origin/dev` `6831c3448` (kiểm 05/12 20:15)

| Mã | Trạng thái | Bằng chứng |
| --- | --- | --- |
| F1-05 | **Còn** | `test/flows/mf1-request-contract.flow-spec.ts:247` vẫn `base_minor = 1` |
| A-4 | **Còn** | `src/modules/notifications/inbox/notification-text/notification-labels.types.ts:27` "được duyệt" |
| R3-M1 | **Còn** | `test/integration/licensing/plan-switch-provisioning.integration-spec.ts:285-289` vẫn nhánh `else` `BENEFICIARY_DEPARTED` |
| K4 chập chờn | **Còn** | `k4-key-pool-return.integration-spec.ts:157` dùng `test/support/provisioning-harness.ts:233` `ORDER BY occurred_at, id` (id UUID ngẫu nhiên) |
| F1-02 + mf4 | Cần chạy | phụ thuộc seed v6 (có tạo kỳ Y+1/Y+2 không) |
| Seed + Resend, A-5, A-6 | Kiểm sau deploy seed v6 | VPS, Owner thao tác |

⟹ Các mục còn lại gom vào **một prompt Neon nhỏ** sau khi seed v6 merge (tránh xung đột nhánh), trừ khi Owner muốn gộp vào seed v6.

## C. Audit luồng demo trên seed v6 (§3.3) — **đã thay bằng mục G** (Owner 06/12: đủ ma trận theo lớp)

Phạm vi: **happy case** + 1–2 ngoại lệ chính mỗi MF (ưu tiên ca có trong kịch bản demo của Owner), không đi hết ~1.000 ca ma trận.
Gọi API thật qua harness `FlowWorld` (dataset seed v6, đăng nhập thật, DB test riêng — mục F); VPS chỉ đọc sau deploy. Mỗi lỗi: mức, trigger, `file:dòng`, nhãn
current/legacy; chặn demo ⟹ prompt Neon (`VD-n` + `MUT-n`) ⟹ review ⟹ PR; không chặn ⟹ `backlog/BACKLOG.md`.

| Nhóm | Luồng | Ca ưu tiên | Agent |
| --- | --- | --- | --- |
| G1 Tiền | MF-1 (cấp K1/K2/K4, Request một bước của trưởng phòng, tiếp tục sử dụng), MF-4 (B1→B7, BM-10 trả về), SBF-19 ký hóa đơn OTP, SBF-11a lệch hóa đơn, *Chuyển* ngân sách (A-5) | MF1-H-*, MF4-H-*, SBF19-H-001…008, SBF11A-H-001 | Sonnet #1 |
| G2 Thu hồi | MF-2 nghỉ việc (chặn ngay, bàn giao IT SBF-16), MF-3 chuyển phòng (ân hạn), MF-5 ghost seat (`NO_ASSIGNMENT` = 2, quyết KEEP/RECLAIM/EXEMPT, rightsizing), SBF-18 thu hồi thất bại | MF2-H-*, MF3-H-*, MF5-H-*, S18-H-* | Sonnet #2 |
| G3 Phụ (điều phối tự làm) | Đăng nhập 6 vai, lời mời + OTP mail, SBF-09 báo lỗi SaaS, SBF-05 thiết bị, dashboard từng vai không trống | F0 | — |

Brief agent (mẫu): đọc ma trận ca của nhóm + BRD mục liên quan; chạy flow-spec nhóm (`test/flows/mf*.flow-spec.ts`) trên DB seed v6 và gọi
API cho ca chưa có test; xuất bảng `ID | Mức | Ca | file:dòng | current/legacy | bằng chứng (lệnh + kết quả)`; **không sửa code, không
tạo agent con/fork, không push**. Điều phối đọc lại code cho mọi dòng Critical/Important.

## D. Owner đã chốt (05/12 ~20:30)

1. Kịch bản demo: điều phối đề xuất (mục E), Owner duyệt.
2. F1-05, A-4, R3-M1, K4: **prompt Neon riêng sau seed v6** (không gộp nhánh seed).
3. Nhánh điều phối: chưa push; gộp commit `b3197c96e` + file này, push một lần sau review seed v6.

## E. Kịch bản demo đề xuất (chờ Owner duyệt) — ca audit ưu tiên

| # | Luồng | Happy (chuỗi liền) | Ngoại lệ trình bày | Vai |
| --- | --- | --- | --- | --- |
| 1 | MF-1 | MF1-H-001 gửi ⟹ H-013 trưởng phòng xác nhận ⟹ H-018 kiểm ngân sách ⟹ H-021 duyệt chi ⟹ H-032/H-033 IT cấp K1 + tệp bằng chứng ⟹ H-035 hoàn tất | H-014 trả về bổ sung; H-011/H-023 Request một bước của trưởng phòng | Employee, Manager, Người duyệt chi, IT |
| 2 | MF-4 | MF4-H-002 mở kỳ ⟹ H-005 nộp BM-10 ⟹ H-009/H-011 dựng + gửi phiên bản ⟹ H-012 duyệt ⟹ ký ban hành | H-013 trả về; *Chuyển* ngân sách FIN ⟹ DES (A-5) | Finance, Manager, Người duyệt chi |
| 3 | MF-2 | MF2-H-002 chặn ngay ⟹ H-011 chặn tài khoản + tệp ⟹ H-012 mở thu hồi ⟹ H-014/H-015 hoàn tất ⟹ H-016 đóng hồ sơ | H-021 bàn giao IT (ITA3 → ITA1) | Super Admin, IT |
| 4 | MF-3 | MF3-H-001 ghi điều chuyển ⟹ H-004 tới ngày hiệu lực ⟹ H-008 ân hạn ⟹ H-011 hết ân hạn ⟹ H-013/H-014 thu hồi xong | H-009 xin lại đúng nguồn trong ân hạn | Super Admin, Manager, IT |
| 5 | MF-5 | MF5-H-001/H-003 lượt quét ⟹ H-004 khuyến nghị có bằng chứng ⟹ H-007 trưởng phòng Thu hồi ⟹ H-012 IT thu hồi | H-005 Giữ lại có lý do; H-010 IT trả lại; H-018 nguồn ChatGPT (TV2) | Manager, IT |
| 6 | Flow phụ | SBF-19 Finance ký hóa đơn bằng OTP email; SBF-08 `NO_ASSIGNMENT` (ENG1, ITA2); SBF-09 báo lỗi SaaS | SBF-11a hóa đơn lệch giá/số lượng | Finance, IT, Employee |

## F. Brief cho 2 agent Sonnet (dán nguyên văn, thay `<SHA>` bằng commit `origin/dev` sau khi seed v6 merge)

> Kiểm lại 05/12 ~21:00 trên `origin/dev` `6831c3448`: mọi mã ca dưới đây có trong ma trận; `FlowWorld`, `FLOW_DEMO_PASSWORD`,
> `decryptSigningCode`, `pnpm test:flows`, job `flows` của `nightly.yml` (`workflow_dispatch` nhận `ref`) đều có thật.

**Luật chung** (dán kèm cả hai brief):

1. Model **Sonnet**. **Không tạo agent con/fork. Không sửa code sản phẩm, không commit/push, không đụng VPS, không đọc/tạo `.env*`.**
   File duy nhất được ghi ngoài worktree của mình: file kết quả của nhóm (đường dẫn ở brief).
2. **Môi trường riêng, không dùng `.env`:** `git worktree add D:/FPT/FALL2026/Code/audit-<g1|g2> <SHA>` ⟹ `pnpm install` ⟹
   `pnpm prisma:generate`; PostgreSQL test riêng theo `test/README.md` mục "Database cho integration và E2E" nhưng **tên container
   `audit-<g1|g2>-db`, cổng `55441` (G1) / `55442` (G2)** để hai agent chạy song song không đụng nhau; đặt `TEST_DATABASE_ADMIN_URL` trong
   tiến trình (mật khẩu CI công khai của README, không phải bí mật).
3. **Cách kiểm một ca:** viết file nháp `test/flows/zz-audit-<g1|g2>.flow-spec.ts` trong worktree của mình (không commit), dùng
   `FlowWorld.open()` như `test/flows/mf2-abrupt-departure.flow-spec.ts` — dataset seed v6 thật qua HTTP, đăng nhập thật theo mã người
   (`NV-ENG1`, `NV-FIN1`…), `world.clock` để tiến ngày, `world.facts` đọc DB. Mỗi ca một `it` mang mã ca trong tên; chạy
   `pnpm test:flows -- test/flows/zz-audit-<g1|g2>` (cả lượt ≈ 2 phút). OTP ký hóa đơn: `decryptSigningCode` như
   `test/flows/purchase-invoice.flow-spec.ts:17-24`. Ca chỉ đọc code được (job, mốc thời gian) thì đọc đường đi route ⟹ service, ghi rõ.
4. **Không chạy lại flow có sẵn trên máy.** Ca đã có flow test: đọc kết quả run nightly do điều phối bấm trên `<SHA>`
   (`gh run view <RUN_ID> --log-failed`); xanh ⟹ ghi "Đạt (flow: file › tên test)", đỏ ⟹ ghi lỗi + dòng log.
5. **Chỉ làm các ca trong danh sách nhóm.** Kết quả đúng lấy từ cột của ma trận (`docs/reviews/audits/case-matrix-2026-12-03`), truy nguồn
   bằng grep theo mã (`FR-x.y`, `QĐ-n`) trong `D:/FPT/FALL2026/Docs/Requiments/BRD*.md`, `Docs/Decisions/project-decisions.md`,
   `docs/reviews/coordinator/2026-12-04b/DECISIONS.md` (mục sau thắng mục trước; quyết định sau ngày ma trận 03/12 thắng ma trận).
   **Không đọc cả BRD.** Trước khi kết luận lỗi: kiểm kiểu dữ liệu/validation và DECISIONS (bài học "K1 + 6 tháng").
6. **Kết quả:** bảng `ID | Mức | Ca | Kết quả đúng (nguồn) | Thực tế | file:dòng | current/legacy | Bằng chứng`. Mức: **Critical** chặn
   demo/sai tiền/sai quyền; **Important** sai nghiệp vụ mà demo thấy được; **Minor** còn lại; **Đạt**; **KKĐ** (không kiểm được + lý do).
   Bằng chứng = tên `it` + mã HTTP/giá trị thực tế, hoặc `file:dòng` đã đọc. Cuối file: "Đề xuất sửa" cho Critical/Important (file,
   hướng sửa, `VD-n` gợi ý) và đường dẫn file nháp spec. Trả về điều phối **≤ 30 dòng**: số ca theo mức, Critical/Important (ID + 1 câu),
   đường dẫn file. Không dán lại bảng.
7. Biết trước còn mở, không báo lại: F1-05, A-4, R3-M1, K4 chập chờn (mục B); WS-1…WS-6 và mọi dòng `docs/reviews/backlog/BACKLOG.md`
   (thấy trùng ⟹ ghi "đã có: <mã>").

### F1 — (thay bằng G, giữ để tham khảo) Agent G1 "Tiền" ⟹ `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/audits/pre-demo-pass3-2026-12-05/AUDIT-G1.md`

> Bạn là agent audit trước demo nhóm G1 (Request và tiền) của SaaS-Sentry, commit `<SHA>`, run nightly `<RUN_ID>`. Đọc và làm đúng
> "Luật chung" mục F của `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/audits/pre-demo-pass3-2026-12-05/AUDIT-PLAN.md`. Skill: đọc SKILL.md
> của `agent-skills:code-review-and-quality` và `superpowers:verification-before-completion` trước khi làm. Ca (ma trận `CASE-MATRIX-A.md`):
>
> - **MF-1 happy:** H-001, H-011, H-013, H-014, H-018, H-019, H-021, H-023, H-032, H-033, H-035.
> - **MF-1 ngoại lệ:** E-008 (Request thứ 11 trong tuần), E-011 (nhóm có chính trưởng phòng), E-045 (vượt cả dự phòng), E-066 (Người
>   duyệt chi trả về), E-086 (rút sau quyết định đầu tiên), E-111 (Người duyệt chi gửi cho chính mình).
> - **MF-4 happy:** H-002, H-005, H-009, H-011, H-012, H-013, H-014. **Ngoại lệ:** E-005 (nộp/rút sau hạn), E-019 (Người duyệt chi là
>   người dựng/gửi phiên bản).
> - **SBF-19:** H-001…H-008 (ký hóa đơn bằng OTP). **SBF-11a:** H-001, H-002.
> - **Chuyển ngân sách** 200.000 đ từ phòng Tài chính sang phòng Thiết kế (route ở `src/modules/budgets/adjustment/budget-adjustment.controller.ts`, xin mã qua `/confirmation-challenges` rồi giải mã bằng `decryptConfirmationCode` của `test/support/confirmation-challenge.ts` như `test/support/adjustment-calls.ts:44`): thành công hay bị
>   chặn "sát mức", ghi số còn lại của hai phòng trước/sau.
> - **Số trên dashboard Finance** (gọi API bằng `NV-FIN1`): ngân sách còn lại năm D0 của 4 phòng, chênh lệch chi tiêu cấp công ty; so với
>   `SEED-RUN-V6.md` của seed v6 (lệch ⟹ Important).

### F2 — (thay bằng G, giữ để tham khảo) Agent G2 "Thu hồi" ⟹ `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/audits/pre-demo-pass3-2026-12-05/AUDIT-G2.md`

> Bạn là agent audit trước demo nhóm G2 (nghỉ việc, điều chuyển, ghost seat, thu hồi) của SaaS-Sentry, commit `<SHA>`, run nightly
> `<RUN_ID>`. Đọc và làm đúng "Luật chung" mục F của `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/audits/pre-demo-pass3-2026-12-05/AUDIT-PLAN.md`.
> Skill: đọc SKILL.md của `agent-skills:code-review-and-quality` và `superpowers:verification-before-completion` trước khi làm. Ca (ma trận
> `CASE-MATRIX-B.md`):
>
> - **MF-2:** H-002, H-005, H-011, H-012, H-014, H-015, H-016, H-021. **Ngoại lệ:** E-013 (hủy nghỉ việc sau mốc chặn), E-022 (tác vụ
>   thu hồi đóng thất bại), E-023 (ghi chặn/hoàn tất không tệp), E-030 (mở thu hồi hai lần đồng thời cùng seat).
> - **MF-3:** H-001, H-004, H-008, H-009, H-010, H-011, H-013, H-014. **Ngoại lệ:** E-008 (đổi/hủy sau ngày hiệu lực), E-011 (Request phòng
>   cũ có tác vụ cấp mở), E-028 (hoàn tất thu hồi không tệp).
> - **MF-5:** H-001, H-003, H-004, H-005, H-007, H-010, H-012, H-018. **Ngoại lệ:** E-004 (quyết thiếu lý do), E-007 (quyết lần nữa),
>   E-011 (IT trả lại lần hai), E-025 (hoàn tất thu hồi trước hết ân hạn 7 ngày / không tệp).
> - **SBF-08:** S08-H-001, S08-H-003, S08-H-004; dataset có đúng 2 hồ sơ `NO_ASSIGNMENT` đang mở ở ChatGPT Team (`NV-ENG1`, `NV-ITA2` — `src/cli/seed/fixture/shared-demo-v5/README.md:224`) và IT thấy
>   trên danh sách của mình. **SBF-18:** S18-H-004, S18-H-006.
> - **Đủ trạng thái để demo:** với mỗi màn ở bảng §4 của `docs/reviews/audits/pre-demo-audit-2026-12-03/AUDIT-PASS1.md`, đếm bằng
>   `world.facts` (SQL `GROUP BY` trạng thái) ngay sau `FlowWorld.open()`, ghi số thực tế; trạng thái < 2 ⟹ Minor (seed), ghi tên màn.

### F3 — Điều phối: trước và sau khi giao

Trước khi dán: (1) seed v6 đã merge `dev`, CI xanh ⟹ lấy `<SHA>`; (2) bấm `gh workflow run nightly.yml -f ref=<SHA>`, chờ xong ⟹ lấy
`<RUN_ID>` (Owner đồng ý trước vì là thao tác trên GitHub); (3) Owner duyệt kịch bản mục E hoặc chấp nhận danh sách ca trên.

Sau khi nhận:

1. Mỗi Critical/Important: tự đọc `file:dòng` + nguồn nghiệp vụ + chạy lại `it` tương ứng trong worktree agent; ghi cột "Điều phối"
   (xác nhận/bác + lý do) vào file nhóm.
2. Lấy ngẫu nhiên 2–3 ca "Đạt" mỗi nhóm kiểm lại bằng `it` của agent; sai ⟹ gửi tiếp chính agent đó làm lại phần liên quan (không tạo mới).
3. Chặn demo ⟹ prompt Neon nhỏ (`VD-n` + `MUT-n`, có thể chuyển `it` nháp thành test thật) ⟹ review ⟹ tự chạy 3–5 đột biến ⟹ PR.
   Minor ⟹ `backlog/BACKLOG.md`.
4. Dọn: `docker rm -f audit-g1-db audit-g2-db`, `git worktree remove` hai worktree audit.
5. Khi có kịch bản Owner: chỉ kiểm thêm bước kịch bản chưa phủ ở G1/G2/G3.

## G. Kế hoạch đủ ma trận theo lớp (Owner chốt 06/12 ~00:00 — thay C, F1, F2; "Luật chung" mục F vẫn áp; tự review 06/12 ~00:30)

Mẫu số (đếm bằng script, chỉ bảng ca chính 9 cột, bỏ bảng errata trùng ID): `../case-matrix-2026-12-03/CASE-MATRIX-{A,B}.md` — **881 ca**
(**303 HAPPY**, 578 EXC), 5 main flow + 18 flow phụ. Cột "Dấu vết test" (đo trên `dev` 03/12): **632 ca có test**, **249 ca** "không thấy"/"chưa đo"
(77 HAPPY, 7 EXC P1, 43 EXC P2, 122 EXC P3).

| Lớp | Phạm vi | Ai / cách | Chi phí |
| --- | --- | --- | --- |
| **L1 — máy** | Mọi test của repo trên commit cuối `dev` (sau seed v6 + `budget-pool`): CI PR (quality, http-contract, e2e-smoke, integration ×4) + nightly `workflow_dispatch` (12 flow test 5 MF, smoke journeys, mutation có trọng điểm) | Điều phối bấm nightly (Owner đồng ý), đọc `--log-failed` | ~0 token |
| **L1b — dấu vết còn sống** | 632 ca "có test": file/`describe` ghi trong cột còn trên `dev` (script grep). Mất/đổi tên ⟹ ca xuống L2 | Điều phối | nhỏ |
| **L2 — kiểm tay** | **127 ca** chưa có test = 100 % HAPPY (77) + EXC P1/P2 (50), danh sách `CASES-LAYER2.md`, **5 đợt**: **A1** 26 (MF-1, MF-4, SBF-03/03a/07a) + 4 ca `budget-pool` (VD-1, 5, 7, 9) · **A2** 27 (SBF-11/11a/15/17/19/20: kho, hóa đơn, thuê bao, gia hạn, ký OTP) · **B1** 27 (MF-2, MF-3) · **B2a** 22 (MF-5, SBF-04, SBF-08: usage, workspace) · **B2b** 25 (SBF-01/02/05/09/10/13/16/18: tổ chức, nghỉ dài, thiết bị, báo lỗi, dữ liệu cá nhân, thông báo nhân sự, bàn giao, thu hồi) | Agent Sonnet, tối đa 2 cùng lúc ⟹ 3 vòng | 5 lượt agent |
| **L3 — kiểm lại** | Mọi Critical/Important của L2 + 3 ca "Đạt" ngẫu nhiên mỗi đợt + 10 ca L1 ngẫu nhiên (test có assert đúng **kết quả** của ma trận, không chỉ "có file") | Điều phối tự đọc code/test, chạy lại `it` của agent | vừa |
| **L4 — demo thật** | Sau deploy + `seed:reset` VPS: đủ vai đăng nhập, lời mời + OTP mail, các bước kịch bản Owner theo `DEMO-DATA-MAP.md` | Điều phối (API chỉ đọc) + Owner bấm FE | nhỏ |
| **Ngoài lớp** | 122 EXC P3 chưa có test | Một dòng gom vào `backlog/BACKLOG.md` | — |

Brief mỗi đợt L2 = "Luật chung" mục F + dòng: *"Đợt `<A1|A2|B1|B2a|B2b>`, commit `<SHA>`: làm đúng các ca trong `CASES-LAYER2.md` mục Đợt `<…>`;
kết quả đúng + nguồn đọc ở dòng cùng ID trong ma trận; quyết định sau 03/12 (`coordinator/2026-12-04b/DECISIONS.md`, `packages/tool-vendor-2026-12-02/`,
`packages/budget-pool-2026-12-05/SPEC.md`, seed `DEMO-DATA-MAP.md`) thắng ma trận; cột "Seed v5" của ma trận đã cũ — bản ghi lấy theo seed v6; file kết quả
`AUDIT-<đợt>.md`."* Ca ma trận ghi "Xóa"/trùng ⟹ `KKĐ (trùng <ID>)`.

**Lịch 06/12 (bắt đầu sớm, không chờ cả hai gói):**

| Vòng | Khi nào | Đợt | Chạy trên |
| --- | --- | --- | --- |
| 1 | Ngay khi seed v6 FIX-1 `PACKAGE READY` + review đạt (~10:00) | **B1** ‖ **B2b** (không chạm ngân sách/kho) | `fix/seed-demo-v6` @ SHA FIX-1 |
| 2 | Sau seed v6 merge; `budget-pool` merge xong thì A1 dùng `dev` mới | **B2a** ‖ **A2** | `origin/dev` |
| 3 | Sau `budget-pool` merge | **A1** (+ 4 ca `budget-pool`) | `origin/dev` |

L1 (nightly) bấm một lần trên `dev` cuối sau vòng 3; L3 chạy nối sau mỗi vòng; lỗi chặn demo ⟹ prompt Neon ngay, không chờ hết vòng. Ước tính 8–10 giờ
tổng; nếu tới 20:00 06/12 còn đợt chưa chạy ⟹ đợt đó chỉ kiểm HAPPY, EXC ghi nợ. Mục tiêu đo: 303/303 HAPPY Đạt hoặc có lỗi đã sửa; EXC P1/P2 ≥ 90 % Đạt.
