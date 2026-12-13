# PROMPT Neon — seed v6, sửa lượt 1 (05/12/2026, **prompt fix-1 bản 2** — thay bản 1)

Người làm: chat Neon đã làm seed v6 (cùng worktree `D:/FPT/FALL2026/Code/seed-v6`, nhánh `fix/seed-demo-v6`, đang ở `fc0485a48`). Nếu đã bắt đầu theo
bản 1: giữ phần đã làm (mục A, B dưới đây trùng bản 1) và làm thêm C, D, E.
Căn cứ: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/seed-demo-2026-12-05/REVIEW-SEED-V6.md` (đọc hết) + quyết định Owner 05/12 ~23:40 và ~00:10.
Hạn: `PACKAGE READY (FIX-1)` **trước 06/12 10:00**. Log tiếp vào `D:/FPT/FALL2026/NOTE MD/logs-seed-v6.txt`, mục mới `## FIX-1`.

## 0. Skill Preflight (ghi đầu mục FIX-1)

`superpowers:systematic-debugging`, `superpowers:test-driven-development`, `agent-skills:source-driven-development` (giá + tên gói theo trang chính hãng),
repo `be-quick-check`, `superpowers:verification-before-completion`. Đọc đủ `SKILL.md`.

## 1. Quyết định Owner (không đổi)

**A. Đề xuất Y+1** của mỗi phòng = chi phí năm của **mọi ghế đang trả tiền** tại D0 + 10 %, làm tròn lên nghìn đồng. Ghế đang trả tiền = mọi quyền `K1`/`K2`
còn hiệu lực ở D0 (`valid_until` null hoặc > D0) mà phòng chịu (`license_assignments.owning_department_id`), **gồm** ghế cấp qua Request trong seed và ghế
người đã nghỉ chưa thu hồi (ENG4, ENG6). Giá tháng: `K2` = `subscription_lines.monthly_unit_price_minor` của đúng dòng (cùng `subscription_id` + `plan_id`);
`K1` = `plans.reference_price_minor`. `K4`/`K5` không tính. Dự phòng phòng của phiên bản Y+1 giữ như hiện tại.

**B. Trần năm thực tế** cho năm D0 và Y+1: `Trần = làm tròn lên triệu (tổng cơ sở + dự phòng các phòng của năm + Dự phòng kho) × 1,15`. Dự phòng kho:

- **Năm D0:** đặt để **kho "sắp hết"**: số kho đã tiêu (`sharedPoolUnallocated` lũy kế tháng đã kết thúc ở D0) = **85–95 %** Dự phòng kho ⟹ Finance demo
  được rà soát kho và (sau khi gói `budget-pool` merge) *Chuyển* phòng → kho. Nếu tỷ lệ Dự phòng kho / Trần vượt 10 % thì chấp nhận (chỉ là cảnh báo,
  ngưỡng chặn 25 %); vượt 25 % ⟹ giảm số kho đã tiêu bằng dữ liệu (ít seat Trống hơn), không nâng Trần giả.
- **Năm Y+1:** Dự phòng kho = 8 % Trần (làm tròn xuống triệu).

**C. Tên gói, loại suất và giá phải đúng thực tế — không bịa.** Màn *Nộp hóa đơn kỳ thuê bao `K2`*, *Thuê bao*, *Đối chiếu hóa đơn* hiện thẳng `plan.name`
của từng dòng. Quy tắc:
1. Mỗi `plan.name` là **đúng tên gói/loại suất chính hãng đang bán** (theo trang giá chính thức), không tên chung chung, không tên tự đặt.
2. Mỗi giá: **URL trang giá chính hãng + ngày truy cập + kỳ tính tiền** (tháng hay năm, khớp `billingPeriod` của thuê bao) ghi trong bảng giá
   README fixture. Không tra được trang chính hãng ⟹ ghi "chưa đối chiếu" và báo điều phối; **không** tự điền số.
3. Thuê bao `K2` nhiều dòng **chỉ** khi hãng thật sự bán nhiều loại suất trong cùng một gói/workspace. Bắt buộc có ít nhất **2 thuê bao nhiều dòng**:

   - **Claude Team**: giữ 2 dòng `Team Standard` + `Team Premium` (đối chiếu lại giá Premium và kỳ tính tiền — review thấy README ghi $125/tháng, cần
     xác nhận theo trang Anthropic).
   - **Figma Professional**: tách thành các loại suất Figma đang bán (vd *Full seat*, *Dev seat* — dùng đúng chữ trên figma.com/pricing), giá từng loại.
   Không ghép các gói mà hãng không cho trộn trong một workspace (vd Google Workspace các bản Business khác nhau).
4. Sửa các tên review đã thấy chưa đúng (đối chiếu trang chính hãng trước khi sửa):
   - `Claude · Claude Code` (`K1`): Claude Code không phải gói bán riêng ⟹ đặt tên theo gói cá nhân chính hãng có kèm Claude Code (vd `Pro`), giá theo trang.
   - `Canva · Teams`: README ghi "Teams / Business" ⟹ chọn **một** tên đúng gói Canva đang bán, giá khớp.
   - `Google Antigravity · Google AI Pro`: ghi rõ trong README là gói cá nhân Google mà công cụ dùng; nếu tên ứng dụng/gói không khớp sản phẩm thật ⟹ sửa
     cho khớp hoặc báo điều phối.
   - `K4` `Office Home & Business 2024`, `Visio Standard 2024`: đối chiếu giá mua một lần trên trang Microsoft (review nghi giá seed thấp hơn giá niêm yết).
5. Mọi chỗ dùng lại tên gói (Request, hóa đơn PDF, file usage/Members, README, test) phải đổi theo, không để tên cũ sót.

**D. Cửa sổ demo:** seed chạy **trước 1 ngày hoặc trong ngày** demo đều phải dùng được trọn ngày demo. Mọi mốc thời gian của bản ghi **đang mở** dùng
trong demo (hạn nộp/hạn duyệt kỳ, mốc chặn nghỉ việc, ngày hiệu lực điều chuyển, ân hạn, hết hạn miễn trừ, SLA, hạn rà soát, hạn hóa đơn, hạn lời mời)
phải **≥ D0 + 3 ngày làm việc** hoặc **đã qua trước D0** (trạng thái đã chốt) — không có mốc rơi vào D0+1…D0+2 làm bản ghi tự đổi trạng thái khi job chạy.

**E. Phủ demo:** đủ **happy case** + 1–2 ngoại lệ chính của **5 main flow** và các flow phụ quan trọng: kho dùng chung (seat Trống, khóa `K4`), thuê bao
(nhiều dòng, gia hạn, hóa đơn kỳ, đổi loại suất), workspace (thành viên `NO_ASSIGNMENT`), rà soát ngân sách (quý + kho sắp hết), ký hóa đơn OTP, phiếu lệch.
Danh sách ca theo `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/audits/pre-demo-pass3-2026-12-05/AUDIT-PLAN.md` mục E.

## 2. Ví dụ nghiệp vụ — assertion trong `test/integration/installation/seed-rerun.integration-spec.ts` (+ spec fixture), không sửa kỳ vọng

| # | Kiểm | Kết quả đúng |
| --- | --- | --- |
| VD-2 (thay bản cũ) | Mỗi phòng: tính **bằng SQL độc lập** (không gọi hàm seed) theo mục A | `base_minor` Y+1 = `ceil(Σ × 1,1 / 1000) × 1000` (±1.000 đ). Đối chiếu số D0 review: ENG ≈ 67,2 tr K2 + 18 tr K1, DES ≈ 52,1 tr, FIN ≈ 48,6 tr, ITO ≈ 59,2 tr (sẽ đổi nếu giá đổi theo mục C) |
| VD-12 | Kỳ năm D0 và Y+1 | `allocated + DựPhòngKho ≤ Trần ≤ (allocated + DựPhòngKho) × 1,2`; Y+1: `DựPhòngKho ≤ 10 % Trần`; D0: kho đã tiêu / Dự phòng kho ∈ [0,85; 0,95] và `DựPhòngKho ≤ 25 % Trần` |
| VD-13 | Mọi `plan` có thuê bao hoặc quyền trong seed | `plan.name` thuộc bảng giá README; mỗi dòng bảng có URL chính hãng + ngày truy cập + kỳ tính tiền (spec fixture đọc README hoặc hằng số bảng giá) |
| VD-14 | Thuê bao `K2` nhiều dòng | ≥ 2 thuê bao (Claude Team, Figma Professional), mỗi thuê bao ≥ 2 dòng `plan` khác nhau, giá khác nhau; ≥ 1 hóa đơn kỳ nhiều dòng cho mỗi thuê bao; PDF có tên từng dòng |
| VD-15 | Cửa sổ demo (mục D) | Spec fixture: mọi mốc của bản ghi đang mở ≥ D0 + 3 ngày làm việc hoặc < D0. Integration: sau seed, chạy các sweep với ngày D0+2 (nếu harness cho đặt ngày; nếu không ⟹ chỉ spec fixture, ghi `D-v6-fix-n`) ⟹ số bản ghi mỗi trạng thái của mục E không giảm dưới 2 |
| VD-16 | Phủ demo (mục E) | File `src/cli/seed/fixture/shared-demo-v5/DEMO-DATA-MAP.md`: mỗi ca của AUDIT-PLAN mục E ⟹ người đăng nhập (mã NV), bản ghi bắt đầu (mã fixture), trạng thái; integration assert từng bản ghi đó tồn tại đúng trạng thái |
| VD-1, VD-3…VD-11 | Như cũ | Vẫn xanh (VD-6: vẫn đúng 8 ứng dụng có thuê bao; VD-7 Claude 2 dòng) |

## 3. Đột biến (chạy + bịt, ghi bảng vào log)

| # | Đột biến | Test phải đỏ |
| --- | --- | --- |
| MUT-7 | Bỏ ghế `K1` khỏi phép tính Y+1 | VD-2 |
| MUT-8 | Chỉ cộng ghế baseline (`fixture.seats`) như bản cũ | VD-2 |
| MUT-9 | Trần năm D0 trả lại 6.000.000.000 | VD-12 |
| MUT-10 | Đổi tên một `plan` (vd `Team Premium` ⟹ `Premium`) không cập nhật bảng giá | VD-13 |
| MUT-11 | Gộp Figma về một dòng | VD-14 |
| MUT-12 | Đặt hạn nộp kỳ Y+1 (hoặc một ân hạn đang mở) = D0 + 1 | VD-15 |

## 4. Ảnh hưởng gói `budget-pool` (Codex đang làm, chưa merge — **không** phụ thuộc)

- Seed không dùng loại *Chuyển* kho mới (chưa có trên `dev`). Dữ liệu mục B (kho D0 sắp hết, Y+1 dự phòng 8 %) đã sẵn cho demo sau khi gói đó merge.
- Kỳ Y+1 có phòng chưa duyệt (ENG/DES `SENT`, FIN `DRAFT`, ITO `CHANGES_REQUESTED`) ⟹ sau merge, Finance demo được sửa Dự phòng kho sau khóa. Giữ nguyên.
- Không thêm kiểm tra % vào seed ngoài VD-12.

## 5. LUẬT CỨNG

1. Chỉ sửa `src/cli/seed/**`, fixture, test seed, `SEED-RUN-V6.md`, README fixture, `DEMO-DATA-MAP.md`. Không đụng `src/modules/**`.
2. Không nới VD nào; không xóa test cũ. Đổi kỳ vọng test cũ chỉ khi số/tên đổi theo mục 1 — ghi lý do trong commit.
3. Không bịa tên gói/giá (mục C.2). Không thêm dependency; không đụng VPS/`.env*` thật; không mở PR, không push `dev`/`main`; push nhánh của bạn.
4. Cần chọn ⟹ chọn an toàn nhất khớp mục 1, ghi `D-v6-fix-n` (quyết định, lý do, cách đảo) và làm tiếp. Chỉ dừng khi phải đổi nghiệp vụ ngoài mục 1.
5. Kiểm: `be-quick-check`, `pnpm seed:local` trên DB rỗng + `--continue` (exit 2), `seed-rerun.integration-spec.ts` xanh, CI nhánh xanh sau commit cuối.
6. Cập nhật `SEED-RUN-V6.md` (Y+1, Trần, Dự phòng kho, kho đã tiêu, bảng tên gói đổi) và ghi **số test thật** của `pnpm jest src/cli/seed` (review đếm 640).
7. Không tạo agent con/fork. Mỗi nhóm A–E một commit.

## 6. Bàn giao

`PACKAGE READY (FIX-1) — fix/seed-demo-v6 @ <SHA>`, kèm: bảng Y+1 bốn phòng (Σ ghế, ×1,1, base); Trần + Dự phòng kho + kho đã tiêu hai năm; bảng tên gói
cũ ⟹ mới + URL; VD-2, VD-12…VD-16 (file › tên test); MUT-7…MUT-12 (đỏ/xanh + test bịt); CI run id; danh sách `D-v6-fix-n`.

## 7. BỔ SUNG bản 3.1 (06/12 ~01:00) — tên gói theo tier + loại suất (Owner) — **thay bản 3 nếu đã nhận**

Bối cảnh: BE hiện cho một thuê bao `K2` nhiều dòng trộn các tier khác nhau (chỉ kiểm `K2`, chưa ngừng dùng, không trùng `plan`, cùng nhà cung cấp —
`src/modules/catalog/subscription/lines/subscription-lines.service.ts:120-130`); sửa code sau demo (nợ `backlog/BACKLOG.md` #76). **Trước demo, seed phải
tự đúng** để màn *Thuê bao* / *Nộp hóa đơn kỳ `K2`* / *Đối chiếu hóa đơn* đọc là hiểu.

**F. Luật đặt tên và gộp dòng** (thêm vào mục C; chỗ nào trái mục C thì mục F thắng):

1. `plan.name` của `K2` = **`<Tier> (<Loại suất>)`** khi tier có nhiều loại suất, đều là chữ chính hãng (mục C.2 vẫn áp: URL + ngày + kỳ tính tiền).
   Dùng **ngoặc**, không dùng gạch: hệ thống đã ghép tên ứng dụng và gói bằng gạch ngang (`plan.policy.ts:43` ⟹ "Claude – Team (Standard)"), gạch
   thứ hai làm câu khó đọc. Ví dụ khung (đối chiếu chữ thật trước khi dùng): Claude `Team (Standard)`, `Team (Premium)`; Figma `Professional (Full seat)`,
   `Professional (Dev seat)`. Tier chỉ có một loại suất ⟹ chỉ tên tier (vd Jira `Standard`, GitHub `Team`, ChatGPT `Business`, Google Workspace
   `Business Standard`).
2. Một thuê bao nhiều dòng ⟹ **mọi dòng cùng một tier** (cùng phần trước ` (`). Không gộp tier khác nhau (Team + Enterprise, Business Basic + Business
   Standard…) vào một thuê bao; tier khác ⟹ thuê bao/workspace riêng (seed không cần tạo thêm).
3. Bảng giá README thêm hai cột **Tier** và **Loại suất** (ô trống nếu tier chỉ một loại) — test VD-17/VD-18 đọc từ đây.
4. Đổi tên đồng bộ mọi nơi (mục C.5): Request, hóa đơn PDF, file usage/Members, file baseline (`seat-baseline-import` có `planName`), danh sách phần
   mềm, README, `DEMO-DATA-MAP.md`, test. **Chú ý:** import tìm gói theo tên trong ứng dụng (`src/modules/catalog/plan/plan.repo.ts:154-160`,
   `normalizedName`) ⟹ sót một chỗ là import lỗi hoặc sinh gói thừa; kiểm bằng SQL: số `plans` mỗi ứng dụng sau seed = số gói trong bảng giá README.

| # | Kiểm | Kết quả đúng |
| --- | --- | --- |
| VD-17 | Mọi thuê bao `K2` có ≥ 2 dòng | Cột Tier (bảng giá README) của mọi dòng giống nhau; mỗi `plan.name` có trong bảng giá |
| VD-18 | Mọi gói `K2` mà tier có > 1 loại suất trong bảng giá | `plan.name` = `<Tier> (<Loại suất>)` đúng chữ bảng giá (không ghi trơn `Standard`/`Premium`) |

| # | Đột biến | Test phải đỏ |
| --- | --- | --- |
| MUT-13 | Thêm vào thuê bao Claude Team một dòng gói tier khác (vd `Enterprise`) | VD-17 |
| MUT-14 | Đổi `Team (Premium)` về `Premium` | VD-18 (và VD-13) |

Bàn giao thêm: bảng `plan.name` cũ ⟹ mới cho mọi gói `K2`, và số `plans` mỗi ứng dụng trước/sau.
