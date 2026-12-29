# PROMPT — Đợt 6, phần của Bảo

**Bối cảnh:** Đợt 6 trả nợ BE và dọn hệ thống trước khi giao FE: thu hồi và gia hạn, tiền và ngân sách, chọn đúng workspace khi cấp, tách các API đang gộp nhiều việc, dọn mã và giá trị cũ. Bạn làm chín việc, **liền một mạch, đúng thứ tự**, bắt đầu ngay (`D26-2`). Neon còn đang làm Đợt 5, vào sau.

**Thứ tự ưu tiên khi hai tài liệu khác nhau:** SPEC của lát; `PLAN-D6.md` mục 1 và 1a (nhánh, thứ tự); PLAN của lát; prompt này; skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `origin/dev` có đủ SPEC, PLAN đúng bản ở bảng dưới.
- Trên GitHub có nhánh `int/d6-dev` (điều phối tạo).

## Skill (đọc `SKILL.md` trước khi làm)

`executing-plans`, `test-driven-development`, `verification-before-completion`; lát có migration thêm `create-migration` (`.claude/skills/create-migration/SKILL.md`); tiền, quyền, thu hồi thêm `security-and-hardening`, `doubt-driven-development`; sửa lỗi thì `systematic-debugging`. Công cụ của bạn không có đúng tên thì dùng skill tương đương.

## Việc

| # | Lát | Tài liệu | Nhánh con | Gộp vào | Bắt đầu khi |
| --- | --- | --- | --- | --- | --- |
| 1 | #141, ngày cứng trong test | PLAN-D6-KL 0.5 mục L-1 | `test/d6-l1-test-dates`, tách từ `origin/dev` | `int/d6-dev` | ngay; xong **trước 01/01/2027** |
| 2 | G, thu hồi và gia hạn | SPEC-D6-G 0.8, PLAN-D6-G 0.8 | `feat/d6-g1-revocation`, rồi `feat/d6-g2-renewal-locks` | `int/d6-dev` | xong 1 |
| 3 | F, tiền và ngân sách | SPEC-D6-F 0.11, PLAN-D6-F 0.11 | `feat/d6-f1-money`, `feat/d6-f2-year-turn`, `feat/d6-f3-budget-view` | `int/d6-dev` | xong 2 |
| 4 | I1, I2, rồi I3: workspace | SPEC-D6-I 0.8, PLAN-D6-I 0.8 (khác 0.7 chỉ ở I6 của Neon) | `feat/d6-i1-workspace`; `feat/d6-i3-import-workspace` | `int/d6-dev` | I1, I2: xong 3. I3: 5B đã ở `int/d6-dev`; chưa có thì làm việc 5, 6 trước rồi quay lại |
| 5 | L, **chỉ** test và việc vặt: L-2, L-4, L-5. **Bỏ phần còn lại của L-3 (seed)**, chuyển sang Đợt 7 (`D27-13`); #98 bạn đã làm thì giữ nguyên; #141 là việc 1 | SPEC-D6-JKL 0.8, PLAN-D6-KL 0.5 mục 2 | `test/d6-l-seed-tests` | `int/d6-dev` | I1, I2 đã gộp |
| 6 | A, tách API cấp và thu hồi | SPEC-D6 0.12, PLAN-D6 0.11 | `feat/d6-a-provisioning-routes` | `int/d6` | xong 2 và I1; bạn tạo `int/d6` từ `int/d6-dev` lúc này nếu chưa có |
| 7 | C, tách API thuê bao, gia hạn | như A | `feat/d6-c-subscription-routes` | `int/d6` | xong 6 |
| 8 | D, Swagger | như A | `feat/d6-d-swagger-cleanup` | `int/d6` | D2, D3, D4: xong 7. D1, D5: lát B của Neon đã ở `int/d6` |
| 9 | E1, rồi E2: dọn mã và giá trị cũ | SPEC-D6-E 0.7, PLAN-D6-E 0.7 | `chore/d6-e1-dead-code`; `chore/d6-e2-retired-values` | E1 vào `int/d6`; **E2 không gộp vào đâu** | H (trừ H2), I4, I6, I7, J của Neon đã ở `int/d6-dev` và đã gộp sang `int/d6`; việc 6 → 8 xong. E2: điều phối đã đếm trên VPS 26/12, không còn khuyến nghị nào ghi `K3` (0 trên 27) ⟹ bỏ `K3` ở mọi nơi, kể cả bộ đọc JSON |

**Việc chen giữa: gộp máy chủ 5B.** Khi Owner báo Neon xong Phần 1 của Đợt 5, bạn gộp `origin/feat/5b-b-account-usage` vào `int/d6-dev`, giải xung đột (5B sửa `licensing/public`, `licensing/assignment`, `optimization/`, giống lát G), chạy lại CI và nightly. **Không đổi tên migration của 5B**; đổi mốc các migration của Đợt 6 đang nhỏ hơn nó. Giữ hành vi của cả hai bên; không giữ được cả hai ⟹ GAP, hỏi.

Phải chờ Neon ⟹ làm việc kế trong bảng mà không cần chờ, rồi quay lại. Hết việc làm được ⟹ dừng, báo Owner. Không lấy việc của Neon.

## Cách làm mỗi lát

1. **Đọc** SPEC và PLAN của lát (cùng thư mục với tệp này), `PLAN-D6.md` mục 1, 1a, 1b, và các `D…` mà SPEC dẫn (`docs/reviews/decisions/2026-12-13/DECISIONS.md`).
2. **Tách nhánh** từ nhánh gộp mới nhất ở bảng _Việc_, worktree riêng `D:/FPT/FALL2026/worktrees/be-d6-<lát>`. Không làm trong thư mục BE chính.
3. **Từng task theo thứ tự PLAN:** viết test của VD, chạy thấy đỏ **đúng lý do**, sửa, chạy xanh, chạy đột biến, commit riêng, đánh dấu ô đã xong. SPEC viết trên mã `f40d30661`; các lát trước đã đổi mã nên tên tệp hay số dòng có thể lệch ⟹ tìm lại theo tên hàm, ghi GAP (d).
4. **Kiểm trên máy:** skill `be-quick-check`, cùng từng tệp test integration hay http của task trên Postgres 17 cục bộ. Không chạy trọn bộ integration trên máy.
5. **Xong lát:** gộp nhánh gộp vào nhánh con, sinh lại các tệp sinh, `gh workflow run ci.yml --ref <nhánh>`. Xanh đúng SHA cuối ⟹ bạn **tự gộp** vào nhánh gộp bằng `git merge --no-ff` rồi push. Đây là ngoại lệ của riêng Đợt 6 so với `docs/guides/quy-trinh-code-ai.md`; `dev` và `main` thì không ai gộp.
6. **Nightly** trên nhánh gộp: `gh workflow run nightly.yml -f ref=<nhánh gộp>`. Đỏ ⟹ tìm nguyên nhân gốc, sửa xong mới sang lát kế. Người kia đang chạy nightly thì chờ.
7. **PROGRESS** `docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PROGRESS-D6-<lát>.md`: SHA trước và sau khi gộp, run ID của CI và nightly, bảng VD ⟹ tên test, bảng MUT kèm dòng đỏ, bảng GAP, kỳ vọng cũ đã đổi kèm mục SPEC, phần chưa kiểm.

Không chờ review giữa các lát. Điều phối review một lần khi cả hai bạn xong hết.

## Chỗ dễ sai nhất

1. **G:** `takeBack` nhận mã của quyền **trước**, không phải quyền bị hủy. Hủy hồ sơ nghỉ trong ngày cuối: tìm tác vụ theo hồ sơ, vì quyền có thể đã sang kỳ khác.
2. **F14, phần khó nhất của Đợt 6:** trước 01/01, số tháng năm sau là số **tính ra** từ ngày cấp thật và ngày cuối đã ghi. Lượt 01/01 tạo cam kết thì **cùng giao dịch** ghi phần của từng người vào `year_start_seat_holds`; từ đó mọi lần trả đọc bảng này, không tính lại. Seat chưa cấp giữ đủ số tháng đã duyệt. Lượt chạy lại sau lỗi giữa chừng: phần trả bù vẫn đúng một lần.
3. **F:** tính lại tháng cũ thì phần chênh vào _điều chỉnh kỳ trước_, không ghi đè số đã ký. Chỉ lát này sửa `requests/grant/seat-release.service.ts`.
4. **I1, I2:** gói có từ hai workspace thì IT phải chọn; mua thêm xét chỗ trống của **đúng** workspace đó.
5. **A:** kiểm sai kiểu cấp đứng sau kiểm người phụ trách và trước khi gắn tệp, ở **cả** cấp lẫn thu hồi.
6. **C1:** chụp dữ liệu lưu của cách khai một gói **trước khi** xóa nhánh đó; C3: thuê bao nhiều gói mà hãng vẫn gia hạn là giới hạn đã chốt (`D25-2`), không sửa.
7. **E:** `PROPOSED`, `DECIDED` của hồ sơ gia hạn và bốn lớp lỗi ghi **giữ** vẫn đang dùng. E2 phải tạo lại **bảy** hàm giữ kiểu cũ, nếu không kết nối mở sẵn sẽ lỗi.
8. **Seed:** không sửa số đếm trong `seed-rerun` để xanh.

## An toàn

Không mở PR vào `dev`, `main`, không deploy, không vào VPS, không gọi AI thật. Migration chỉ thử trên Postgres cục bộ. Máy ít RAM: không chạy hai bộ test nặng cùng lúc.

## Báo xong

Xong cả chín việc ⟹ báo Owner một tin: SHA cuối của `int/d6-dev`, `int/d6`, `chore/d6-e2-retired-values`; run ID; danh sách GAP còn mở; phần chưa kiểm. Riêng việc 1 xong thì báo ngay, để điều phối đưa vào `dev` trước 01/01/2027.

## Luật cứng

1. Làm đúng SPEC của lát đang làm, đúng bản ghi ở bảng _Việc_. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D6-<lát>.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
7. Không sửa migration đã vào `dev`; `openapi.json`, `docs/generated/`, `src/generated/` chỉ sinh bằng lệnh. Không `git stash` trần, không ghi công AI trong commit. Không ghi token, email thật, dữ liệu thật vào tệp, test hay log.
8. Mọi `MUT-n` của lát phải chạy đúng chữ và đỏ ở test đã ghi. Đột biến sống ⟹ bổ sung test, không đổi nội dung đột biến.
