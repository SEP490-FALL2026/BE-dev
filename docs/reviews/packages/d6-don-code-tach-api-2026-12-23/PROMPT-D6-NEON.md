# PROMPT — Đợt 6, phần của Neon

**Bối cảnh:** Đợt 6 trả nợ BE và dọn hệ thống trước khi giao FE. Bạn làm phần luồng phụ, số liệu dùng, hóa đơn, tách API nộp hóa đơn, Tool và AI. Bảo đã làm trước phần thu hồi, tiền, workspace trên nhánh chung.

**Bắt đầu khi bạn đã xong cả bốn phần của Đợt 5** (`PROMPT-DOT-5.md`), rồi làm **liền một mạch, đúng thứ tự** dưới đây.

**Thứ tự ưu tiên khi hai tài liệu khác nhau:** SPEC của lát; `PLAN-D6.md` mục 1 và 1a (nhánh, thứ tự); PLAN của lát; prompt này; skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- Đợt 5 xong, PROGRESS của cả bốn phần đã ghi SHA cuối.
- `int/d6-dev` đã có máy chủ 5B: `git merge-base --is-ancestor <SHA cuối Phần 1> origin/int/d6-dev`. Chưa có ⟹ báo Owner nhắc Bảo gộp; trong lúc chờ làm việc 5 (Tool).
- `origin/dev` có đủ SPEC, PLAN đúng bản ở bảng dưới.

## Skill (đọc `SKILL.md` trước khi làm)

`executing-plans`, `test-driven-development`, `verification-before-completion`; lát có migration thêm `create-migration` (`.claude/skills/create-migration/SKILL.md`); tiền, quyền, thu hồi thêm `security-and-hardening`, `doubt-driven-development`; sửa lỗi thì `systematic-debugging`. Công cụ của bạn không có đúng tên thì dùng skill tương đương.

## Việc

| # | Lát | Tài liệu | Nhánh con | Gộp vào | Bắt đầu khi |
| --- | --- | --- | --- | --- | --- |
| 1 | J, luồng phụ | SPEC-D6-JKL 0.8, PLAN-D6-HIJKL 0.14 phần J | `feat/d6-j-flows` | `int/d6-dev` | ngay |
| 2 | I4, I6, I7: số liệu dùng, `KPI-1` | SPEC-D6-I 0.8, PLAN-D6-I 0.8 | `feat/d6-i2-usage` | `int/d6-dev` | xong 1 |
| 3 | H1, H3, H4, H5: hóa đơn | SPEC-D6-H 0.9, PLAN-D6-HIJKL 0.14 phần H | `feat/d6-h-invoice` | `int/d6-dev` | lát F của Bảo đã ở `int/d6-dev` |
| 4 | B, tách API nộp hóa đơn | SPEC-D6 0.12 mục 5, PLAN-D6 0.11 mục 3 | `feat/d6-b-invoice-routes` | `int/d6` | xong 3 và đã gộp `int/d6-dev` sang `int/d6`; chưa có `int/d6` thì bạn tạo từ `int/d6-dev` |
| 5 | T, Tool: bảo vệ dữ liệu trên máy | SPEC-D6-T 0.4, PLAN-D6-T 0.4 | `feat/d6-tool-local-data`, repo Tool-SEP, tách từ `fix/5b-t-r5` `c498ea6fb` (commit cuối của Đợt 5, sau lượt sửa R5; không phải `feat/5b-t-account-usage`) | không gộp | xong Đợt 5 |
| 6 | H2, tên hãng trên hóa đơn | SPEC-D6-H 0.9, PLAN-D6-HIJKL 0.14 phần H2 | `feat/d6-h2-seller-name` | `int/d6` | xong 4 **và** AI Gói 4 đã vào `dev` |
| 7 | K, AI | SPEC-D6-JKL 0.8, PLAN-D6-KL 0.5 mục 1 | `feat/d6-k-ai` | `int/d6-dev` | AI Gói 4 đã vào `dev` |

- Việc 6 và 7: khi Gói 4 đã vào `dev`, gộp `origin/dev` vào `int/d6-dev` rồi sang `int/d6` trước khi tách nhánh. Hết việc khác mà Gói 4 chưa vào `dev` ⟹ **dừng, báo Owner**, không tự lấy mã từ `feat/ai-g4-fix` (`D26-3`).
- Phải chờ Bảo ⟹ làm việc kế trong bảng mà không cần chờ, rồi quay lại. Không lấy việc của Bảo. **Không** sửa `requests/grant/seat-release.service.ts`.

## Cách làm mỗi lát

1. **Đọc** SPEC và PLAN của lát (cùng thư mục với tệp này), `PLAN-D6.md` mục 1, 1a, 1b, và các `D…` mà SPEC dẫn (`docs/reviews/decisions/2026-12-13/DECISIONS.md`).
2. **Tách nhánh** từ nhánh gộp mới nhất ở bảng _Việc_, worktree riêng `D:/FPT/FALL2026/worktrees/be-d6-<lát>`. Không làm trong thư mục BE chính.
3. **Từng task theo thứ tự PLAN:** viết test của VD, chạy thấy đỏ **đúng lý do**, sửa, chạy xanh, chạy đột biến, commit riêng, đánh dấu ô đã xong. SPEC viết trên mã `f40d30661`; các lát trước đã đổi mã nên tên tệp hay số dòng có thể lệch ⟹ tìm lại theo tên hàm, ghi GAP (d).
4. **Kiểm trên máy:** skill `be-quick-check`, cùng từng tệp test integration hay http của task trên Postgres 17 cục bộ. Không chạy trọn bộ integration trên máy.
5. **Xong lát:** gộp nhánh gộp vào nhánh con, sinh lại các tệp sinh, `gh workflow run ci.yml --ref <nhánh>`. Xanh đúng SHA cuối ⟹ bạn **tự gộp** vào nhánh gộp bằng `git merge --no-ff` rồi push. Đây là ngoại lệ của riêng Đợt 6 so với `docs/guides/quy-trinh-code-ai.md`; `dev` và `main` thì không ai gộp.
6. **Nightly** trên nhánh gộp: `gh workflow run nightly.yml -f ref=<nhánh gộp>`. Đỏ ⟹ tìm nguyên nhân gốc, sửa xong mới sang lát kế. Người kia đang chạy nightly thì chờ.
7. **PROGRESS** `docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PROGRESS-D6-<lát>.md`: SHA trước và sau khi gộp, run ID của CI và nightly, bảng VD ⟹ tên test, bảng MUT kèm dòng đỏ, bảng GAP, kỳ vọng cũ đã đổi kèm mục SPEC, phần chưa kiểm.

Không chờ review giữa các lát. Điều phối review một lần khi cả hai bạn xong hết.

Riêng việc 5 ở repo Tool: worktree `D:/FPT/FALL2026/worktrees/tool-d6-t`, **không push**, không có CI; thay bước 5, 6 bằng toàn bộ `unittest`, `compileall`, test bản EXE. PROGRESS ở `be-integration/PROGRESS-D6-T.md`.

## Chỗ dễ sai nhất

1. **J2:** ba mục dẫn chỉ trỏ tới màn sẵn có, không tính lại số. **J3:** thời hạn 90 ngày tính từ ngày đóng, hoặc ngày bị đánh dấu _Trùng_.
2. **I4:** xóa số liệu sai phải xóa cả dòng theo tài khoản AI; Tool gửi lại sau khi xóa thì ngày đó có lại số, đúng luật.
3. **I6:** công thức `KPI-1` đã đổi ngày 27/12 (`D27-5`): tiền tính được cho phòng ÷ tổng tiền phần mềm. Dùng lại hàm của tổng quan năm. Chưa có dữ liệu thì để trống, không hiện 0.
4. **H3:** Request `K1` năm **đã gửi từ trước** vẫn chạy tiếp, kể cả bị trả về rồi gửi lại.
5. **H4:** hai migration, thêm giá trị enum trước, CHECK sau.
6. **B:** service, luật tiền, quyền và mã lỗi không đổi; route xem trước **chưa** có `documentIds`.
7. **H2:** nối hook vào **cả hai** controller, cả tám route của lát B. Trần số cờ nâng ở cả hai nơi, sót một nơi thì Finance không ký được.
8. **T:** email không được còn ở dạng đọc được trong bất kỳ tệp nào của thư mục dữ liệu; số liệu và báo cáo giữ y nguyên.
9. **K:** đúng ở ví dụ mà kém ở câu lạ là sai. Không thêm từ vào danh sách từ (`D24-36`).

## An toàn

Không mở PR vào `dev`, `main`, không deploy, không vào VPS, không gọi AI thật. Migration chỉ thử trên Postgres cục bộ. Máy ít RAM: không chạy hai bộ test nặng cùng lúc.

**Trước lệnh Python đầu tiên của Tool**, trong mọi cửa sổ lệnh, đặt hồ sơ giả rồi kiểm lại:

```powershell
$fake = Join-Path $env:TEMP ("aic-" + [guid]::NewGuid().ToString("N").Substring(0,6))
New-Item -ItemType Directory -Force "$fake\AppData\Local\Temp","$fake\AppData\Roaming","$fake\.claude","$fake\.codex" | Out-Null
$env:USERPROFILE=$fake; $env:HOME=$fake; $env:LOCALAPPDATA="$fake\AppData\Local"; $env:APPDATA="$fake\AppData\Roaming"
$env:TEMP="$fake\AppData\Local\Temp"; $env:TMP=$env:TEMP; $env:CLAUDE_CONFIG_DIR="$fake\.claude"; $env:CODEX_HOME="$fake\.codex"; $env:GEMINI_CLI_HOME=$fake
$env:PYTHONUTF8="1"; $env:PYTHONDONTWRITEBYTECODE="1"
```

Test của Tool chạy qua desktop ẩn `D:/FPT/FALL2026/coordinator/2026-12-25/tools/5a-t-r9/hid.py`; không để cửa sổ bật lên màn hình của Owner. Không ghi vào hồ sơ thật (`C:/Users/Asus/.claude`, `.codex`, `.gemini`), không đọc, tạo hay xóa lịch Windows thật. Trước và sau mỗi lượt test EXE, so mã băm các tệp cấu hình thật như `PROMPT-DOT-5.md` mục _An toàn_; khác ⟹ dừng ngay, báo Owner. Test quyền thư mục chỉ đổi quyền thư mục tạm do test tạo. Email trong test là giả.

## Báo xong

Xong việc 1 → 5, và 6, 7 nếu Gói 4 đã vào `dev` ⟹ báo Owner một tin: SHA cuối của `int/d6-dev`, `int/d6` và nhánh Tool; run ID; danh sách GAP còn mở; phần chưa kiểm.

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
