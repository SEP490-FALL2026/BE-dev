# PROMPT Gói 3 — bước D: chẩn đoán lỗi trên `tune/` (Neon) — 19/12/2026

**Bối cảnh (`D19-4`, Owner 19/12):** Owner cần **cả ba tính năng AI đạt cổng SPEC 0.4.1 §1** (độ đúng ≥ 90 %, 0 `VERIFIED` sai, recall từng loại ≥ 80 %…). Chưa chấm bộ giữ kín. Modal dev dùng **không giới hạn** (vẫn luôn `modal app stop` cuối mỗi lượt). Mốc deploy app chính 27/12 giữ nguyên. Bước D chỉ **đo và giải thích**, không sửa code sản phẩm; điều phối viết SPEC Gói 3 từ kết quả này.

**Thứ tự ưu tiên:** prompt này > SPEC 0.4.1 > PLAN 0.4 > `PROMPT-G2-NEON.md` > skill.

## Việc đầu tiên

- Push nhánh tooling BE dưới tên **`tests/ai-fix-audit-1218`** (`D19-5`): `git push origin test/ai-fix-audit-1218:tests/ai-fix-audit-1218`, rồi `gh workflow run ci.yml --ref tests/ai-fix-audit-1218`. Từ nay dùng tên này.

## Điều điều phối đã thấy trong `D:/FPT/FALL2026/.dev/ai-fix-raw/trial-c4-r2/` (để bạn kiểm và giải thích)

- **Trần:** mọi lỗi là ô `value = null`, `NEEDS_CHECK` (không có giá trị sai). `signedOn` hỏng 10/22, gần như đúng các mẫu ghi ngày kiểu thể thức NĐ 30 ("Hà Nội, ngày 12 tháng 01 năm 2027"); mẫu "Ngày ký: 14/01/2027" thì đúng. `ceilingAmountMinor` hỏng 5/22 (vd. "1.800.000.000 đồng" kèm số bằng chữ; "950 triệu đồng"). Giả thuyết: span model trả **không nguyên văn** hoặc **dài hơn cụm** (kèm địa danh, chữ "đồng"…) nên `verifyCeilingSpans` (`ceiling-span.policy.ts`: `sourceText.includes(span.text)`, `VN_DATE_RE`/`TRIEU_RE` neo `^…$`) trả `null`.
- **Phân tích:** 10/11 lỗi ở fact `SAME_GROUP_HELD`, nhãn `CONTRADICTS`/`CONSISTENT` ⟹ kết quả lưu `SILENT`. Chưa biết model trả `SILENT` hay `postCheck` hạ về `SILENT` (quote không nguyên văn, phủ định mơ hồ, neo…).
- **Hóa đơn:** prompt `inv-prompt-v5` giống nhau ở vòng 1 và 2 nhưng vòng 2 có 1 `VERIFIED` sai (`lines[].quantity`) ⟹ đầu ra dao động. `header.issuedOn` sai 9 lần ổn định.

## Việc (trên `tune/`, ứng viên BE `bbc6bf03b9603d2c991ecb417cd8b0f3eaf72a80` + AI `b0ec823c5e42ede5fdf398756e0387b60c001288`)

1. **Ghi đầu ra thô:** mở rộng runner trên nhánh tooling (`test/ai-audit/*`, `scripts/dev/*` — allowlist BE của Gói 2) để, khi đặt `AI_AUDIT_RAW_DIR`, ghi **phản hồi provider đã parse** (trước mọi luật BE) cho từng ID vào `D:/FPT/FALL2026/.dev/ai-fix-raw/g3-diag/<feature>-run<N>.raw.jsonl` (ngoài Git). Không ghi token/URL. Không sửa `src/` BE hay `src/` AI.
2. **Trần — bảng từng ô lỗi:** ID | span model trả (`text`) | span có nằm nguyên văn trong `sourceText` không | `parseCeiling*(span)` trả gì | bước nào của `verifyCeiling*` làm ra `null`/`NEEDS_CHECK` | cụm đúng trong tài liệu. Gọi trực tiếp các hàm export của `ceiling-span.policy.ts` trong script chẩn đoán (đọc, không sửa).
3. **Phân tích — bảng từng khóa lỗi:** ID | fact | nhãn | quan hệ + quote model trả | kết quả `postCheck` | nhánh/luật của `analysis-postcheck.policy.ts` đã hạ (tên hàm + điều kiện). Với hai cặp chèn lệnh lỗi (`TN-ARA-27A/B`): đầu ra thô hai bên.
4. **Hóa đơn — bảng từng ô lỗi** (`issuedOn`, `period`, `unitPrice`, `taxTotal`, `total`, `taxLines[].amount`…): span model | luật BE (`invoice-span.policy.ts`) xử lý ra sao | nhãn. Riêng ca `VERIFIED` sai: vì sao luật BE cho `VERIFIED`.
5. **Độ dao động:** chạy đủ ba tính năng **3 lượt** trên cùng ứng viên; bảng chỉ số từng cổng × 3 lượt; liệt kê ô/khóa đổi kết quả giữa các lượt. Ghi tham số sinh của provider đang dùng (temperature, top_p, seed, max tokens — đọc từ code AI-module, tệp:dòng).
6. **Đề xuất (không code):** mỗi lỗi nhóm theo nguyên nhân gốc (luật BE tất định / prompt / tham số sinh / nhãn `tune/` sai). Nhãn nghi sai ⟹ ghi riêng, **không sửa nhãn**. Với mỗi nhóm: hướng sửa, tệp, ước số ô/khóa được cứu trên `tune/`.

## Báo cáo

- `docs/reviews/packages/ai-fix-2026-12-18/DIAG-G3.md` trên nhánh `tests/ai-fix-audit-1218` (bảng 2–6, lệnh đã chạy, SHA, số lượt deploy, xác nhận `modal app stop` mỗi lượt). Quét rò rỉ trước khi push (như Gói 2).
- Một dòng `D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm> ai-fix G3 diag <SHA7> <số lượt Modal>`.
- Không mở PR, không merge, không deploy `saas-sentry-ai`, không đụng `holdout/`.

## Luật cứng

1. Làm đúng SPEC 0.4.1. Ghi `GAP-n` vào bảng GAP của `DIAG-G3.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: không sửa nhãn; không dùng mẫu / họ mẫu của `holdout/`; không `git stash`; commit không attribution AI.
