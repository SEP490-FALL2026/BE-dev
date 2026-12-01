# OVERNIGHT-DECISIONS — làn SEED, đợt 8

Quy ước: mỗi mục `D-n` có câu hỏi, phương án, phương án đã chọn và lý do, file:line, cách hoàn tác. Mục đánh dấu **CHỜ OWNER DUYỆT**.

## D-1 — Email của NV-DES4 (CHỜ OWNER DUYỆT)
- **Câu hỏi:** SEED-TABLE §1 ghi NV-DES4 `(chưa kích hoạt)` không email; §7 ghi "giữ email v4 cho người còn tồn tại". Email nào dùng?
- **Phương án:** (a) `khoi.nguyen@` theo v4 (cùng người, cùng mã); (b) email mới `quoc.dang@` theo bản đầu của tôi (người khác).
- **Đã chọn:** (a). Lý do: SEED-TABLE §7 là quy tắc ghi thẩm quyền; SEED-TABLE §7 dòng NV-DES4 ghi "cùng mã, người khác" nhưng §1 mô tả NV-DES4 là người điều chuyển DES→FIN, không khớp người mới; giữ email v4 an toàn cho harness cũ.
- **Vị trí:** `src/cli/seed/fixture/shared-demo-v5/organization.ts` (dòng NV-DES4), `V4-V5-MAPPING.md`.
- **Hoàn tác:** đổi email một dòng trong `organization.ts` và mapping.

## D-2 — NV-CEO thuộc phòng FIN (CHỜ OWNER DUYỆT)
- **Câu hỏi:** v4 đặt NV-CEO ở BOD; SEED-TABLE §1 không có phòng BOD, phòng Người duyệt chi không nêu rõ.
- **Phương án:** (a) FIN (nơi SEED-TABLE §1 đặt "Người duyệt chi" trong bảng vai); (b) phòng ADMIN.
- **Đã chọn:** (a). Lý do: SEED-TABLE §1 chỉ có 4 phòng (ENG, DES, FIN, ITO); ADMIN chỉ là phòng của Super Admin.
- **Vị trí:** `organization.ts` dòng NV-CEO.
- **Hoàn tác:** đổi `department` của NV-CEO.

## D-3 — Lệch số người: fixture 18 người, SEED-TABLE 19 (CHỜ OWNER DUYỆT)
- **Câu hỏi:** SEED-TABLE §1 đếm 19 người gồm Super Admin; fixture không tự tạo Super Admin.
- **Đã chọn:** fixture 18 người + NV-SA do installation (đúng cách v4). Đếm 19 được kiểm ở S5.
- **Hoàn tác:** không cần.

## D-5 — Chưa đăng ký shared-demo-v5 vào DEMO_FIXTURES (tự chốt)
- **Câu hỏi:** S0a có nên đăng ký v5 vào registry `DEMO_FIXTURES` ngay?
- **Phương án:** (a) đăng ký ngay (fixture chưa đủ mọi trường `DemoFixture`, lệnh `--fixture shared-demo-v5` sẽ ghi dở dang); (b) chỉ đăng ký ở S5, khi đủ dữ liệu.
- **Đã chọn:** (b). Lý do: `DemoFixture` ~40 trường bắt buộc; đăng ký sớm có thể ghi dở dang lên DB người dùng. Spec `shared-demo-v5-registry.spec.ts` kiểm v4 còn và v5 chưa đăng ký.
- **Hoàn tác:** thêm một dòng `[SHARED_DEMO_V5.id]` vào `DEMO_FIXTURES` ở S5.

## D-4 — S4 dừng chờ A3S
- **Câu hỏi:** prompt yêu cầu S4 sau khi merge `origin/int/redesign-w8` có A3S; int chưa có.
- **Đã chọn:** dừng S4, làm các gói khác trước. Không merge `feat/w8-ai`.
- **Hoàn tác:** không áp dụng.
