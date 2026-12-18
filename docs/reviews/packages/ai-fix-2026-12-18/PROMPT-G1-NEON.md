# PROMPT Gói 1 — Sửa AI gộp (code) — giao Neon — 18/12/2026

**Thứ tự ưu tiên:** prompt này > SPEC 0.4 > PLAN 0.4 > skill > tài liệu repo.
**Đọc trước:** `SPEC.md` 0.4 và `PLAN.md` 0.4 (bản chính thức sẽ ở BE `docs/reviews/packages/ai-fix-2026-12-18/`; trước khi PR tài liệu merge, đọc ở `D:/FPT/FALL2026/.dev/docs/ai-fix-2026-12-18/`). Báo cáo EGM: `D:/FPT/FALL2026/.dev/docs/egm-2026-12-18/ai-fix/` (chỉ để hiểu lý do; luật là SPEC).

## Điều kiện bắt đầu (theo thứ tự, không đảo)

1. **Y4 của A-cat** (`PROMPT-A-CAT-FIX2-NEON.md`) xong và điều phối đã merge `feat/d3-a-cat`.
2. **Rebase A-req** theo prompt riêng điều phối gửi sau khi A-cat merge; điều phối review + merge.
3. **Gói 2 C1 (bộ chỉnh `tune/`)** có thể làm song song bước 2 (chỉ AI-module, không đụng BE).
4. Điều phối đã **công bố hash `holdout/`** (`D18-T`): `MANIFEST-ALL.sha256` = `c3425ae4310300396410f1c9c59abe393673f85dd725d16f75209b56c3fa896b` (18/12; 49 hóa đơn, 33 văn bản Trần, 40 Request). Ghi hash này vào PROGRESS. Bạn **không** tạo, không xem, không hỏi nội dung `holdout/`; runner (C2) phải đọc được thư mục cùng định dạng `eval/audit/<tính năng>/labels.json` + `files/` của bộ kiểm định bản 4.

Chỉ khi đủ 1, 2, 4 mới bắt đầu task Gói 1 dưới đây.

## Nhánh và thư mục

- BE: `git fetch`; `git worktree add D:/FPT/FALL2026/Code/be-ai-fix-1218 -b fix/ai-fix-1218 origin/dev`.
- AI-module: `git fetch`; `git worktree add D:/FPT/FALL2026/Code/ai-fix-1218 -b fix/ai-fix-1218 origin/main`.
- Ghi SHA base hai repo vào PROGRESS. Không dùng chung thư mục với A-req, A-cat, kiểm định cũ hay làn B của Bảo.
- SPEC đối chiếu code BE `d89923b08`, AI `587aa12`. Base mới hơn mà tệp SPEC nêu đã đổi ⟹ GAP (d).

## Việc

Làm đúng bảng task **PLAN §3** (A1, A2, B1 → B8): mỗi task một commit; mỗi task thực hiện đúng mục SPEC, viết **mọi** VD và chạy **mọi** MUT ghi trong hàng đó.

Nhấn mạnh (đã có trong SPEC, nhắc lại vì là chỗ dễ làm sai):

- **Tiền (§4.2):** span tiền bị luật dấu âm bắt ⟹ `value: null` + cờ nội bộ `signConflict` (không ra DTO/API); prefill khi có `signConflict` không điền `netAmount`, không điền thuế, không suy từ ô khác.
- **Hai lượt hóa đơn (§4.4):** theo bảng bốn ô; mỗi lượt map bằng locale của chính nó; so theo đường dẫn + chỉ số bằng `Decimal`; lượt hai lỗi vẫn giữ lượt một; đọc lại công tắc ngay trước lượt hai.
- **Quan hệ (§5.1):** đúng thứ tự 7 bước; "chép nhãn" là **bằng**, không phải "chứa"; ranh giới mệnh đề gồm `nhưng`/`but`/`tuy nhiên`/`however`; vi phạm ⟹ `SILENT` + `quote null`, không bỏ quan hệ.
- **Trần (§6.2–6.4):** một `checkedAt` lúc đầu `check`; kiểm `RUNNING` + ghi phần PDF **trước** `finish` ở cả hai nhánh; thua sweep ⟹ 503; chỉ lượt giữ lượt thăm dò được kết thúc nó.
- **B6 (§6.5):** codec, DTO đọc kỳ, DTO POST kiểm Trần và chỗ ghi `providerMode` trong **một commit**; `pnpm openapi:export`.
- **B8 (`D18-M`):** chỉ tra và ghi GAP, **không sửa code**.

## Kiểm cuối

Đúng PLAN §3 "Kiểm cuối Gói 1":

- BE `be-quick-check`; test theo tệp mọi spec đã sửa; integration (VD-16, 16b, 18, 19, 19b, 27, 28) trên Postgres cục bộ nếu có.
- BE CI `gh workflow run ci.yml --ref fix/ai-fix-1218` + nightly `gh workflow run nightly.yml --ref fix/ai-fix-1218 -f ref=<SHA 40>`, chờ bằng `gh run watch <id> --exit-status`.
- AI-module `uv run pytest -q`, `uv run ruff check src tests eval`.
- MUT-1 → MUT-19: áp tay, chạy test đích, ghi tên test đỏ + dòng assertion (đỏ do assertion, không do biên dịch), hoàn tác ngay (`git checkout -- <tệp>`, `git status` sạch). MUT-8, MUT-12 chạy Postgres cục bộ; không được thì nhánh `mut/ai-fix-<MUT>` trên CI rồi xóa nhánh.
- Push chỉ `fix/ai-fix-1218` (hai repo) và `mut/ai-fix-*`. Không mở PR, không merge, không deploy, không đụng app Modal chính `saas-sentry-ai`.

## Báo cáo

- BE `docs/reviews/packages/ai-fix-2026-12-18/PROGRESS-AI-FIX-G1.md`: SHA base + SHA cuối hai repo; mỗi task: commit, tệp, VD đã viết, lệnh + kết quả thực chạy; link CI + nightly; bảng MUT (MUT, test đỏ, dòng assertion, máy/CI, link); bảng GAP.
- Một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`.
- `git status` thật của cả hai worktree trong báo cáo (không ghi "đã hoàn tác sạch" khi chưa kiểm).

## Luật cứng

1. Làm đúng SPEC 0.4. Ghi `GAP-n` vào bảng GAP của `PROGRESS-AI-FIX-G1.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: không migration (SPEC §3); không thêm giá trị vào `fieldReasonSchema`; không đổi schema `questions` của AI-module; không xem / không dùng `holdout/`; không ghi token, URL Modal hay dữ liệu cá nhân vào tệp, log, commit. Không `git stash`. Commit không attribution AI. Skill: làm Skill Preflight (process + domain + verification) trước khi code, ghi tên skill đã đọc vào PROGRESS.
