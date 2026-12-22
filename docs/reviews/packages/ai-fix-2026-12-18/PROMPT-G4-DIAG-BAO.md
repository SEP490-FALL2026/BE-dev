# PROMPT Gói 4 — G4-DIAG: chẩn đoán (Bảo)

**Bối cảnh:** sau khi tooling G4-T xong, chạy hai bộ chỉnh trên AI thật và chỉ ra mỗi lỗi do đâu: model đọc sai, hay BE hạ / bỏ kết quả đúng. Điều phối dựa vào báo cáo này để viết luật sửa. **Không sửa mã sản phẩm, không sửa tooling.**

**Thứ tự ưu tiên:** prompt này > `SPEC-G4.md` 0.2.4 §2 > `SPEC.md` 0.6 > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- Điều phối đã review G4-T và ghi SHA tooling được dùng vào tin giao việc.
- Có `D:/FPT/FALL2026/.dev/ai-fix-tune-2/`; hash bộ gốc và `EXTRA-MANIFEST` khớp `review/G4-T2-METADATA-2026-12-22.md`.
- Điều phối đã bật app Modal tạm và Owner đã đặt `AI_SERVICE_BASE_URL`, `AI_SERVICE_TOKEN` thành biến môi trường. Không ghi hai giá trị này ra tệp, log hay báo cáo.

## Việc

1. Dựng worktree theo §2.4 (BE `8e28d5dc8` + overlay từ SHA tooling). Smoke `ai-audit-model.ai-audit.ts` trước.
2. Chạy `tune/` rồi `tune-2/`, `AI_AUDIT_MODE=REPORT`, thư mục ra / raw riêng từng bộ, một lượt mỗi bộ.
3. Gán mã nguyên nhân theo §2.3 cho **mọi** ô / quan hệ sai. Tên nhánh BE đọc từ mã rồi ghi tay, đánh dấu `manual`; không chắc ⟹ `UNKNOWN`, không đoán.
4. Viết `review/DIAG-G4-<ngày>.md` đủ các mục §2.5; chi tiết từng mẫu ở `D:/FPT/FALL2026/.dev/ai-fix-diag-g4/`.
5. Báo Owner và **dừng**. Không đề xuất sửa luật trong báo cáo ngoài số liệu.

Không đọc `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/` hay `holdout-3/`.

## Luật cứng

1. Làm đúng SPEC-G4 0.2.4. Ghi `GAP-n` vào bảng GAP của `DIAG-G4-<ngày>.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. Báo Owner ngay khi chạy xong để tắt app Modal.
