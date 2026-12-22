# Khối luật cứng bắt buộc cho mọi prompt giao code (AGENTS.md §4, D16-AC, D16-AF, Owner 16/12/2026)

Chép nguyên khối dưới vào mục "Luật cứng" của **mọi** prompt giao code (Neon, Bảo, Codex, Antigravity, bất kỳ coder nào), thay `<SPEC x.y>`, `<PROGRESS-…>` cho đúng gói. Điều phối kiểm khối này có mặt trước khi giao prompt; thiếu ⟹ prompt chưa được giao.

```markdown
1. Làm đúng <SPEC x.y>. Ghi `GAP-n` vào bảng GAP của <PROGRESS-…> (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
```

**Phía điều phối khi review code** (checklist `REVIEW-CODE-CHECKLIST.md` dòng 4–5): đọc bảng GAP; tự tìm test có kỳ vọng ngoài bảng VD/MUT và ca SPEC hai nghĩa mà coder **không** ghi GAP ⟹ ghi vào báo cáo review và hỏi Owner trước khi merge.
