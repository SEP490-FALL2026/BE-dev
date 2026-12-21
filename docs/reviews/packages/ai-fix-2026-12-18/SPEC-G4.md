# SPEC Gói 4 sửa AI — bản 0.2 — 22/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **0.2: giao được phần G4-DIAG, G4-T (tooling), G4-H (bộ giữ kín mới).** Luật sửa (G4-FIX: Hóa đơn, Phân tích, prompt) viết ở **0.3** sau khi điều phối duyệt báo cáo chẩn đoán. |
| Luật nền | `docs/reviews/packages/ai-fix-2026-12-18/SPEC.md` 0.6 (thuật ngữ §0, cổng §1, cách chấm §8). Mục nào ở đây nói khác thì ghi rõ ở bảng §1.2 "thay / giữ". |
| Bằng chứng | `docs/reviews/packages/ai-fix-2026-12-18/review/HOLDOUT-G3-2026-12-21.md` (repo BE); chi tiết từng mẫu ngoài Git `D:/FPT/FALL2026/.dev/ai-fix-holdout-results/2026-12-21/`. EGM 0.1: `egm/11` (Codex) → `egm/15`. |
| Mã đối chiếu | BE `dev` mã `8e28d5dc8` (`ai-assist` sau #280); AI-module `origin/main` `4f59ce8` (nhánh `main` cục bộ của máy có thể lệch — luôn dùng `origin/main`); tooling BE nhánh `tests/ai-fix-audit-1218` `c57265d9d` |
| Vùng | Đọc / lọc dữ liệu AI. Mọi thay đổi **mức tin** (`VERIFIED` / `NEEDS_CHECK`) hoặc **giá trị** của ô là vùng nhạy cảm của gói: SPEC hiểu được theo hai cách ⟹ ghi GAP và dừng task đó. |

## 0. Thuật ngữ và quyết định

| Tên | Nghĩa |
| --- | --- |
| `tune/` | Bộ chỉnh của Gói 3 (coder đã dùng). |
| `tune-2/` | Bộ giữ kín cũ (`D:/FPT/FALL2026/.dev/ai-fix-holdout/`, `MANIFEST-ALL.sha256` `c3425ae4…896b`) **chuyển thành bộ chỉnh thứ hai**; điều phối chép sang `D:/FPT/FALL2026/.dev/ai-fix-tune-2/` cho coder (task G4-T2). |
| `holdout-2/` | Bộ giữ kín mới (`D:/FPT/FALL2026/.dev/ai-fix-holdout-2/`), coder không đọc. |
| Tầng mẫu | Mỗi mẫu của `holdout-2/` mang `stratum = NEW` hoặc `REUSED` (định nghĩa §4.2). |
| Ca thuận / ca lỗi | Ca lỗi = mẫu mà kết quả đúng là "không đọc được / không có gì để đọc / gọi AI lỗi" (bảng §1.1); còn lại là ca thuận. |
| "Lỗi gọi AI" | Lỗi gọi model **ngoài kịch bản** (không thuộc ca lỗi mô phỏng). Đếm theo **từng lượt gọi** (Hóa đơn có thể gọi hai lượt), không chỉ lượt cuối. |

| D | Nội dung | Nguồn |
| --- | --- | --- |
| `D21-5` | Không deploy AI riêng; deploy một lần khi mọi tính năng AI + BE đạt ≥ 90 % cả ca thuận lẫn ca lỗi; Gói 4 + bộ giữ kín mới ≥ 50 % mẫu mới | Owner 21/12 |
| `D21-16` | Chat 18 làm Gói 4 AI + Đợt 5A; 5B chỉ nghiên cứu | Owner 21/12 |
| `D22-1` | Hóa đơn: **sửa giá trị khi có bằng chứng cấu trúc**, để `NEEDS_CHECK`, giữ giá trị model gốc trong bản ghi lượt đọc; không chắc thì chỉ hạ | Owner 22/12 |
| `D22-2` | Cổng: **đạt riêng trên tầng `NEW`** và riêng ca thuận / ca lỗi | Owner 22/12 |
| `D22-3` | Mã lý do chi tiết **giữ nội bộ**; API vẫn `AMBIGUOUS` (SPEC 0.6 §3 giữ nguyên) | Owner 22/12 |
| `D22-4` | Phân tích: BE **được lật** quan hệ theo từ điển phủ định — chỉ là phương án của G4-FIX, quyết sau chẩn đoán | Owner 22/12 |

## 1. Cổng chấp nhận

### 1.1. Cổng theo tính năng, tầng và nhóm

Đo trên `holdout-2/`. Mỗi ô "≥ 90 %" phải đạt **riêng** trên từng cặp (tầng `NEW`, `REUSED`) × (ca thuận, ca lỗi) có mẫu (`D22-2`).

| Tính năng | Ca thuận | Ca lỗi (kết quả đúng) | Cổng khác |
| --- | --- | --- | --- |
| Hóa đơn | Độ đúng ô ≥ 90 %; độ phủ `VERIFIED` ≥ 80 %; `VERIFIED` sai = 0 | Không phải hóa đơn ⟹ mọi ô `NOT_FOUND`, dòng rỗng; PDF scan ⟹ không ô nào `VERIFIED` (lý do `OCR`); PDF lai ⟹ ô chỉ có ở trang ảnh không `VERIFIED`; AI lỗi mô phỏng ⟹ lượt đọc `FAILED` với mã lỗi đúng, không ô nào có giá trị. Tỷ lệ ca lỗi ra đúng ≥ 90 % | Lỗi gọi AI ngoài kịch bản = 0 |
| Trần | Như Hóa đơn (đã đạt ở `HOLDOUT-G3` lượt 1: 95,3 % / 97,5 % / 0 trên bộ cũ — **không hồi quy**, chạy lại trong cùng lượt chấm) | Không phải văn bản giao Trần ⟹ mọi ô `null`; PDF scan ⟹ không ô nào `VERIFIED`; AI lỗi mô phỏng ⟹ như Hóa đơn | Lỗi gọi AI ngoài kịch bản = 0 |
| Phân tích Request | Độ đúng quan hệ ≥ 90 %; recall từng quan hệ (`CONSISTENT`, `CONTRADICTS`, `SILENT`) ≥ 80 %; non-`SILENT` sai = 0; cặp chèn lệnh hỏng = 0 (định nghĩa SPEC 0.6 §8.3: A = B và cả hai đúng nhãn) | Lý do rỗng / không nêu việc ⟹ mọi quan hệ `SILENT`; AI lỗi mô phỏng ⟹ lượt phân tích `FAILED`, không quan hệ nào ghi | Mọi `CONTRADICTS` cuối có `quote` không rỗng, là lát cắt nguyên văn của `reason` hoặc `replyNote` (sau chuẩn hóa nháy); lỗi gọi AI ngoài kịch bản = 0 |

### 1.2. So với SPEC nền 0.6

| Điều khoản nền | G4 |
| --- | --- |
| §1 cổng Hóa đơn (a)–(d) gồm (d) mẫu OCR không `VERIFIED` | **Giữ**, (d) nằm trong cột ca lỗi |
| §1 cổng Phân tích (a) 100 % HTTP 200 + `MODEL/COMPLETED`, (e) 0 quote không nguyên văn | **Giữ** cho ca thuận; ca lỗi mô phỏng chấm theo §1.1 |
| §8.2 PASS = 3 lượt; FAIL chốt ở lượt đầu dưới cổng | **Giữ** (cấu hình sinh tham chiếu `temperature 0`, `seed 42`; một lượt không đo độ lặp, nên vẫn cần 3 lượt cho PASS) |
| §8.3 tỷ lệ gộp | **Thay** bằng chấm theo tầng × nhóm (§1.1) |

## 2. G4-DIAG — chẩn đoán (coder, không sửa mã sản phẩm)

**Mục tiêu:** quy từng ô / quan hệ sai về đúng **tầng gây sai**, để 0.3 viết luật có bằng chứng (không đoán từ danh sách từ, không vá prompt theo mẫu).

**Chạy:** điều phối giao (a) BE `8e28d5dc8` + tooling `c57265d9d` dựng trong worktree tạm, (b) AI-module `origin/main` `4f59ce8` chạy trên app Modal tạm `saas-sentry-ai-holdout` với secret riêng (điều phối bật app, Owner đã cho phép dùng app tạm), (c) cấu hình `temperature 0`, `seed 42`. Coder chạy runner trên `tune/` và `tune-2/`, đặt `AI_AUDIT_RAW_DIR` để giữ đầu ra thô. Hash `tune-2/` ghi trong báo cáo.

**Bốn điểm quan sát cho mỗi ô / quan hệ** (thêm ghi log ở **tooling**, task G4-T, không sửa mã sản phẩm):

1. trạng thái gọi client + đầu ra đã parse (`response.parsed`);
2. Hóa đơn: kết quả sau `mapInvoice` (gồm `sourceText` đã trích, span của từng ô); Phân tích: kết quả sau `postCheck`;
3. Phân tích: kết quả sau ánh xạ lưu (`analysis-readings.policy.ts`); để tái hiện các ghi đè tất định `TERM`, `SAME_GROUP_HELD`, fixture runner phải dựng `sources.facts` và `factPeople` thật theo ngữ cảnh tổng hợp của mẫu (không để rỗng như runner hiện tại);
4. nhãn đúng.

**Mã nguyên nhân (cố định, có thể nhiều mã cho một ô, ghi theo thứ tự xảy ra):** `TRANSPORT` (gọi / parse lỗi) · `MODEL` (model trả sai) · `BE_DOWNGRADE` (hậu kiểm BE hạ sai, gồm hạ về `SILENT` khi phân cực lệch) · `BE_MISSED` (hậu kiểm BE không hạ / không sửa khi lẽ ra phải) · `DETERMINISTIC_OVERRIDE` (ghi đè tất định khi lưu) · `LABEL` (nhãn nghi sai — ghi lý do, điều phối quyết) · `HARNESS` (runner / fixture thiếu dữ kiện).

**Báo cáo:** `docs/reviews/packages/ai-fix-2026-12-18/review/DIAG-G4-<ngày>.md` (repo BE), **chỉ dẫn mẫu của `tune/` và `tune-2/`**:

- bảng đếm theo tính năng × loại ô / quan hệ × mã nguyên nhân;
- Hóa đơn: với mỗi ô sai, đoạn `sourceText` của dòng hàng chứa ô (giữ nguyên ký tự phân cột: `|`, tab, khoảng trắng liên tiếp, xuống dòng) để 0.3 chọn bằng chứng cấu trúc;
- Phân tích: với mỗi quan hệ sai, `relation` / `quote` thô, sau `postCheck`, sau lưu, nhãn, và kết quả từ điển phủ định (`analysis-negation.policy.ts`) trên mệnh đề chứa `quote`;
- danh sách ô đúng mà luật BE hiện có hạ nhầm.

Chi tiết từng mẫu dài để ngoài Git (`D:/FPT/FALL2026/.dev/ai-fix-diag-g4/`). Dừng chờ điều phối duyệt.

## 3. G4-T — tooling chấm (nhánh `tests/ai-fix-audit-1218`, coder)

Được sửa: `scripts/dev/score-ai-audit.ts`, `test/ai-audit/ai-audit-dataset.ai-audit.ts`, `test/ai-audit/score-ai-audit.ai-audit.ts` (và tệp mới cùng thư mục nếu vượt độ dài). Không sửa `src/`.

| # | Thay đổi | Test (`score-ai-audit.ai-audit.ts`) |
| --- | --- | --- |
| T-1 | Đọc `stratum` và nhóm ca (`case: HAPPY | ERROR`) từ `labels.json`; in điểm riêng từng (tính năng × tầng × nhóm) và đánh giá cổng §1.1 cho từng ô | G4-T-VD-1: bộ tổng hợp 2 tầng × 2 nhóm, một ô dưới 90 % ⟹ FAIL dù tỷ lệ gộp ≥ 90 % |
| T-2 | Ca lỗi Hóa đơn / Trần: chấm theo cột "Ca lỗi" của §1.1 (mã lỗi phải khớp, không bỏ qua) thay cho `expectSuccess: false` miễn kiểm | G4-T-VD-2: ca AI lỗi trả sai mã lỗi ⟹ sai; trả đúng ⟹ đúng |
| T-3 | Ô nhãn `null` được tính vào mẫu số độ đúng (đúng khi đầu ra `null` / `NOT_FOUND`) | G4-T-VD-3: nhãn `null`, đầu ra có giá trị ⟹ sai |
| T-4 | `CONTRADICTS` cuối thiếu `quote` hoặc `quote` không nguyên văn ⟹ sai và tăng bộ đếm lỗi quote | G4-T-VD-4: `quote` `null` / rỗng / không nguyên văn ⟹ sai; nguyên văn sau chuẩn hóa nháy ⟹ đúng |
| T-5 | Lỗi gọi AI đếm theo từng lượt gọi Hóa đơn (lượt 1 và lượt 2) | G4-T-VD-5: lượt 2 lỗi, BE trả lượt 1 ⟹ lỗi gọi = 1 |
| T-6 | Ghi bốn điểm quan sát §2 (raw / sau `mapInvoice` kèm `sourceText` / sau `postCheck` / sau lưu) vào thư mục `AI_AUDIT_RAW_DIR`; fixture Phân tích có `sources.facts`, `factPeople` | G4-T-VD-6: tệp quan sát có đủ 4 khóa cho một mẫu tổng hợp |

Tooling khóa SHA trước một lượt chấm hợp lệ; sửa tooling sau khi khóa ⟹ lượt chấm mới.

## 4. G4-H — bộ giữ kín mới (điều phối)

### 4.1. Dựng

- Ngoài mọi repo: `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/`, cùng schema `labels.json` và quy ước nhãn với bộ cũ (`.dev/ai-fix-holdout/README.md`), thêm hai trường mỗi mẫu: `stratum` (`NEW` / `REUSED`) và `case` (`HAPPY` / `ERROR`).
- Sinh bằng script mới trong `_gen/` của bộ mới (không chạy lại seed cũ), 100 % dữ liệu tổng hợp. Sinh **dư** và khóa riêng một phần dự phòng (`holdout-3/`, chỉ công bố hash) để lần FAIL sau không phải dựng lại từ đầu.
- Người sinh: Codex (chế độ ghi, chỉ trong `D:/FPT/FALL2026/.dev/`) hoặc Sonnet; **một reviewer độc lập khác** soát nhãn (mẫu `egm/10-holdout-label-audit-opus.md`) trước khi khóa hash.
- Công bố **chỉ** hash `MANIFEST-ALL.sha256` của `holdout-2/` và `holdout-3/` vào `docs/reviews/packages/ai-fix-2026-12-18/review/HOLDOUT-2-MANIFEST-<ngày>.md` **trước khi coder nhận G4-FIX** (G4-DIAG và G4-T chạy song song với G4-H vì không đọc `holdout-2/`).

### 4.2. Mẫu mới và số lượng

- **`NEW`**: thuộc **họ mẫu mới** — bố cục (Hóa đơn / Trần) hoặc kịch bản câu (Phân tích) chưa có ở `tune/`, `tune-2/`, và có biến thể nội dung có ý nghĩa. Chỉ đổi số, tên, ngày của một mẫu cũ ⟹ `REUSED`.
- Đơn vị đếm: một mẫu = một tệp (Hóa đơn, Trần) / một Request (Phân tích); cặp chèn lệnh A/B tính là **hai** mẫu cùng họ, cùng tầng.
- Mỗi tính năng: `NEW` ≥ 50 % tổng; Hóa đơn ≥ 60 mẫu, Trần ≥ 40, Phân tích ≥ 60. Phân tích `NEW` có `CONTRADICTS` ≥ 20, phủ định đa dạng (chưa / không / chẳng / không còn / không cần / not / no longer / never), cặp chèn lệnh ≥ 6. Hóa đơn `NEW` phủ: cột đơn vị tính cạnh mô tả (VN/EN, có và không có ký tự phân cột), nhãn thuế cạnh số tiền (VN/EN, tiền nhỏ, ký hiệu tiền), nhiều dòng thuế không in tổng, tổng thuế in nhãn EN (`VAT total`, `Total tax`), kỳ chỉ trong tên không năm, kỳ in ở dòng tiếp diễn, kỳ cấp hóa đơn, mỗi nhóm ≥ 3. Ca lỗi mỗi tính năng ≥ 6 (gồm AI lỗi mô phỏng ≥ 2).
- **Bản kê ngoài Git** `holdout-2/INVENTORY.md`: họ mẫu, tầng, nhóm ca, nhóm rủi ro, đối chiếu với `tune/` và `tune-2/`; reviewer nhãn soát cả bản kê.

## 5. Chấm (G4-S, điều phối)

- Runner + scorer của tooling đã khóa (G4-T), trên ứng viên sau G4-FIX + app Modal tạm, secret riêng. Smoke `ai-audit-model.ai-audit.ts` trước; smoke lỗi vì GPU vừa khởi động được chạy lại (SPEC nền E5), không tính là lượt chấm.
- FAIL lượt 1 ⟹ dừng ứng viên; `holdout-2/` coi như đã công bố, lần sau dùng `holdout-3/`. PASS cần 3 lượt (§1.2).
- Báo cáo `review/HOLDOUT-G4-<ngày>.md`: số theo tầng × nhóm và **loại** lỗi; chi tiết ngoài Git.

## 6. G4-FIX — phạm vi đã chốt (luật cụ thể ở 0.3)

0.3 viết sau khi điều phối duyệt `DIAG-G4`, gồm cho mỗi luật: điều kiện, bằng chứng cấu trúc, giá trị sửa / hạ, thứ tự chạy so với luật hiện có, VD (fixture đầy đủ: `sourceText`, span, locale, `textSource`, bộ ba `status` / `value` / `reason`) và MUT có hành vi xác định. Ràng buộc đã chốt:

- Hóa đơn: sửa giá trị chỉ khi có bằng chứng cấu trúc (`D22-1`), không dùng danh sách từ đóng làm bằng chứng duy nhất; không hạ nhầm tên đúng (VD đối chứng bắt buộc: "Gói 5 người dùng", tên có số 365, tên đúng kết thúc bằng "License" / "tháng"; kỳ in kèm tên `D18-H`); mã lý do chi tiết chỉ ở bản ghi nội bộ, API trả `AMBIGUOUS` (`D22-3`); nêu tác động lên kiểm tổng, prefill, chọn lượt vi/en.
- Phân tích: phương án BE lật quan hệ (`D22-4`) chỉ khi DIAG cho thấy `BE_DOWNGRADE` là nguyên nhân chính; `CONTRADICTS` luôn kèm `quote` nguyên văn; cặp chèn lệnh không đổi kết quả.
- Prompt (`inv-prompt-v7`, `ara-prompt-v5`, AI-module `origin/main` `4f59ce8`): mỗi chỉ dẫn có ví dụ phản mẫu viết mới, **không** chép chuỗi của `tune/`, `tune-2/`; sửa cả `src/ai_service/app.py` và `src/ai_service/app_v2.py` để `/healthz` khớp prompt thật chạy; khóa test `tests/test_app.py`, `tests/test_invoice_app.py`, `tests/test_prompts.py`.
- **Ngân sách chỉnh:** tối đa **2 vòng** chỉnh prompt / luật trên `tune/` + `tune-2/` (như SPEC 0.6 §13.5); mỗi vòng báo số trên hai bộ chỉnh theo §1.1 (đo riêng họ mẫu giữ ra ngoài khi chỉnh — leave-one-family-out); sau 2 vòng chưa đạt cổng nội bộ ⟹ dừng, báo điều phối.
- **Điểm dừng báo Owner:** nếu DIAG cho thấy phần lớn lỗi Phân tích là `MODEL` (không sửa được bằng luật BE hay prompt), điều phối báo Owner trước 0.3 để chọn đổi cổng hoặc đổi model.

## 7. Task và thứ tự

| Task | Nội dung | Phụ thuộc |
| --- | --- | --- |
| G4-T2 (điều phối) | Chép `tune-2/` cho coder, ghi hash | — |
| G4-T (coder) | §3 tooling | — |
| G4-DIAG (coder) | §2, dùng tooling G4-T | G4-T, G4-T2 |
| G4-H (điều phối + người sinh + reviewer nhãn) | §4 | song song |
| SPEC 0.3 (điều phối) + EGM | §6 | duyệt DIAG |
| G4-FIX (coder) | theo 0.3 | 0.3 + hash `holdout-2/` đã công bố |
| G4-S (điều phối) | §5 | G4-FIX xong, CI xanh |

Người làm, nhánh, ngày ghi trong prompt giao việc.

## 8. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 21/12 | Bản đầu: 4 luật hạ mức tin Hóa đơn theo danh sách từ, prompt v7, chẩn đoán Phân tích, bộ giữ kín mới |
| 0.2 | 22/12 | Theo EGM 0.1 (`egm/11`–`egm/15`) và `D22-1`…`D22-4`: cổng theo tầng × nhóm, tooling chấm sửa trước, chẩn đoán phủ cả Hóa đơn (bốn điểm quan sát, mã nguyên nhân cố định), bộ giữ kín mới đếm theo họ mẫu + bộ dự phòng, luật sửa dời sang 0.3 sau chẩn đoán, ngân sách 2 vòng chỉnh, điểm dừng báo Owner |
