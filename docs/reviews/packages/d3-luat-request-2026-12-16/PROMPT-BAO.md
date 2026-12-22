# PROMPT làn Bảo — Đợt 3: làn A-cat rồi làn B — SPEC 1.12, PLAN 1.12

Thứ tự ưu tiên khi các tài liệu nói khác nhau: **SPEC 1.12 > PLAN 1.12 > prompt này > skill > tài liệu repo**. Trong SPEC, §12.20 thắng §12.19, §12.19 thắng §12.18, §12.18 thắng §12.17, §12.17 thắng §12.16, §12.16 thắng §12.15 (R13); §12.15 → §12.20 và §12.14 thắng mọi mục khác, §12.13 thắng §12.1–§12.12, §12.12 thắng §12.1–§12.11, §12.11 thắng §12.1–§12.10, §12.10 thắng §12.1–§12.9, §12.9 thắng §12.1–§12.8, §12 thắng §11, §11 thắng §1–§10. Trong PLAN, "Sửa 1.12" > "Sửa 1.11" > "Sửa 1.10" > "Sửa 1.9" > "Sửa 1.8" > "Sửa 1.7" > "Sửa 1.6" > "Sửa 1.5" > "Sửa 1.4" > "Sửa 1.3" > "Sửa 1.2" > "Sửa 1.1" > "Sửa 0.5" > "Sửa 0.4" > phần trên.

Bạn code hai làn của Bảo, theo thứ tự:

1. **A-cat:** R1 bỏ GH-2, R4 bỏ `dataLossOnRemoval`, R5 đổi tên đối chiếu seat, R7 chặn hóa đơn K2 theo Request, R13 người ghi lần mua nộp hóa đơn lần mua (SPEC §12.15 → §12.20, task A6), R6 `planSwitch` trên 4 danh sách, R3 tier.
2. **B:** R9 kỳ ngân sách của phòng, R11 `ASK` đáp từ quỹ dự phòng, R10 giải trình quý kèm BM-10.

Neon làm làn A-req song song với A-cat (làn C / R8 tách sang Đợt 3b).

## Điều kiện bắt đầu

Chạy `git fetch origin`, rồi kiểm cả hai điều sau:

- (a) `git ls-tree origin/dev src/modules/budgets/budget-forms/ceiling-form.policy.ts` có kết quả, và `git ls-tree origin/dev src/modules/budgets/proposal/ask-form.service.ts` có kết quả. Nghĩa là Đợt 1c làn Bảo và N2 đã merge.
- (b) `git ls-tree origin/dev prisma/migrations/20261231005700_ai_assist_ceiling_feature` có kết quả, **hoặc** điều phối đã ghi trong tin nhắn giao việc rằng phần BE pha 2 của 1c đã bỏ.

Thiếu điều nào thì không tạo nhánh. Thêm một dòng cuối vào `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> feat/d3-a-cat CHƯA-BẮT-ĐẦU <lý do>`, rồi dừng.

Làn B chỉ bắt đầu khi A-cat **đã merge** `dev` (điều phối báo). Trước đó, ghi `… feat/d3-b CHỜ-A-CAT` và dừng.

## Đọc trước

Trong `docs/reviews/packages/d3-luat-request-2026-12-16/`:

- `SPEC.md` §0 (thuật ngữ), §1, §2, §3 phần R1, R3, R4, R5, R6, R7, R9, R10, R11, §4, §5, §6, §7, §8, cùng §11 và §12 phần tương ứng, và toàn bộ §12.15, §12.16, §12.17, §12.18, §12.19, §12.20 (R13).
- `PLAN.md`: phần "Ràng buộc chung", các task A1–A5 và B1–B3, mục "Sửa 0.4", "Sửa 0.5", "Sửa 1.1", "Sửa 1.2", "Sửa 1.3", "Sửa 1.4", "Sửa 1.5", "Sửa 1.6", "Sửa 1.7", "Sửa 1.8", "Sửa 1.9", "Sửa 1.10", "Sửa 1.11", "Sửa 1.12" (task A6), bảng "VD → test", "Tệp chung".

Trong repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md`, `docs/rules/api-contract.md`.

Làn B đọc thêm gói 1c: `docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md` §4.6, §4.10. Đây là khuôn tệp `ADJUSTMENT_REQUEST` cần chép cho R10.

## Nhánh và thứ tự

1. `git switch -c feat/d3-a-cat origin/dev`. Làm A1 ⟹ A2 ⟹ A3 ⟹ A6 ⟹ A4 ⟹ A5, mỗi task một commit build được.
   - Sau **A6**: push, rồi chạy `gh workflow run ci.yml --ref feat/d3-a-cat` (mốc CI 1, trên SHA đã có A6).
   - Cuối làn: chạy CI, rồi nightly `gh workflow run nightly.yml --ref feat/d3-a-cat -f ref=<SHA 40 ký tự>`, rồi MUT CI. Ghi `PROGRESS-D3-A-CAT.md` và `logs.txt`, sau đó **dừng chờ điều phối review và merge**.
2. Khi A-cat đã merge: `git switch -c feat/d3-b origin/dev`. Làm B1 ⟹ B2 ⟹ B3. Cuối làn chạy CI, nightly, MUT, ghi `PROGRESS-D3-B.md` và `logs.txt`, rồi dừng.

Migration dùng **đúng tên** ở SPEC §4: A-cat có M1 `…5800`, M2 `…5900`; B có M5 `…010200`, M6 `…010300`. Gate `migration-order` đỏ thì dừng và báo điều phối. Điều phối là người đổi tên migration, không tự đổi.

## Skill

- Mỗi task: `superpowers:executing-plans` + `superpowers:test-driven-development`.
- Task có migration: thêm `.claude/skills/create-migration/SKILL.md` và chạy agent `prisma-migration-reviewer` trước khi commit. Đây là ngoại lệ duy nhất của luật 8.
- Cuối mỗi làn: `superpowers:verification-before-completion`.

## Luật cứng

1. Làm đúng SPEC 1.12. Ghi `GAP-n` vào bảng GAP của PROGRESS (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm (luật chung D16-AC):
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test ở tệp ghi trong PLAN; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD. Test lỗi phải kiểm mã lỗi trên dây.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó. Ghi lý do trong thân commit: `SPEC R<n>: <cũ> ⟹ <mới>`.
4. Chỉ sửa hoặc tạo tệp trong task của làn mình (PLAN) và phần của mình ở bảng "Tệp chung". Cần sửa tệp khác thì dừng phiên và báo điều phối.
5. Đổi route hoặc DTO thì trong cùng commit: `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`, cập nhật manifest, `openapi-example-route-codes-*`, `openapi-example-messages-*` và số route ghim.
6. Trên máy chỉ chạy `be-quick-check`. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker hay seed trên máy.
7. MUT CI: nhánh tạm `mut/d3-<MUT>` tạo từ SHA xanh cuối, mỗi nhánh một thay đổi. CI phải đỏ đúng test ghi ở SPEC §6. Ghi link rồi xóa nhánh.
8. Push chỉ các nhánh `feat/d3-a-cat`, `feat/d3-b`, `mut/d3-*`. Không mở PR, không merge, không `git stash`, không gọi agent con nào khác. Commit không ghi attribution AI.

## Báo cáo

Mỗi làn ghi `docs/reviews/packages/d3-luat-request-2026-12-16/PROGRESS-D3-<LÀN>.md`, gồm:

- mỗi task một dòng: commit, lệnh đã chạy, kết quả;
- bảng MUT: chạy ở máy hay CI, sống hay chết, link CI;
- bảng `GAP-n`;
- link CI và nightly.

Thêm một dòng cuối vào `logs.txt`: `<dd/mm hh:mm> <nhánh> <SHA7> CI <xanh|đỏ> <số GAP>`.
