# Ánh xạ v4 → v5 (shared-demo-v5)

Nguồn: `docs/reviews/redesign-w8-2026-12-01/SEED-TABLE.md` §7. Email v4 được **giữ** cho mọi người còn tồn tại, để harness cũ chạy tiếp. Dùng cho FE và nhánh AI-upgrade (`seed-map.json`, SPEC §3.1).

| Mã v4                                               | Mã v5                                           | Email (giữ nguyên)                                              | Ghi chú                                                                             |
| --------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| NV-DEV1                                             | NV-ENG1                                         | dung.pham@                                                      | đổi mã, giữ email                                                                   |
| NV-DEV2                                             | NV-ENG2                                         | em.hoang@                                                       | đổi mã, giữ email                                                                   |
| NV-DEV3                                             | NV-ENG3                                         | giang.vu@                                                       | đổi mã, giữ email                                                                   |
| NV-DEV4                                             | NV-ENG4                                         | phi.luong@                                                      | đổi mã, giữ email; nghỉ đột ngột (v5)                                               |
| NV-DEV5                                             | NV-ENG5                                         | tuan.pham@                                                      | đổi mã, giữ email; tài khoản bị khóa (v5)                                           |
| NV-ENGH                                             | NV-ENGH                                         | cuong.le@                                                       | không đổi                                                                           |
| NV-SA, NV-CEO, NV-FINH, NV-FIN1, NV-FIN2            | cùng mã                                         | system.admin@, an.nguyen@, ngoc.phan@, phuc.trinh@, thao.duong@ | không đổi (NV-SA do installation)                                                   |
| NV-DESH, NV-DES1, NV-DES2, NV-DES3                  | cùng mã                                         | khanh.bui@, lan.do@, manh.ngo@, hoa.truong@                     | không đổi                                                                           |
| NV-DES4 (v4: Nguyễn Anh Khôi)                       | NV-DES4 (v5: cùng người, điều chuyển DES → FIN) | khoi.nguyen@                                                    | cùng mã và email; không có tài khoản, lời mời chưa kích hoạt                        |
| NV-ITA1, NV-ITA2                                    | cùng mã                                         | quan.ly@, rang.mai@                                             | không đổi                                                                           |
| NV-ITA4                                             | NV-ITA3                                         | tu.kim@                                                         | đổi mã (IT sắp nghỉ)                                                                |
| NV-ITA3 (cũ)                                        | **bỏ**                                          | sang.doan@                                                      | không còn trong v5                                                                  |
| NV-ITOH                                             | **bỏ**                                          | thanh.tran@                                                     | phòng ITO cố ý không có trưởng phòng                                                |
| —                                                   | NV-ENG6, NV-ITO1                                | hai.dang@, yen.ho@                                              | mới ở v5 (02/12/2026), không có ở v4: nghỉ đột ngột / điều chuyển ITO → ENG hôm nay |
| —                                                   | NV-ITO2, NV-ENG7, NV-DES5                       | huy.tran@, khoa.vo@, ha.le@                                     | mới ở v6: điều chuyển ITO → ENG hôm nay (`NV-ITO2`) / 2 nghỉ đột ngột đã đóng (`NV-ENG7`, `NV-DES5`) |
| BOD, MKT, SAL, LGL, OPS và các người còn lại của v4 | **bỏ**                                          | —                                                               | phòng BOD/MKT/SAL/LGL/OPS không còn                                                 |

Request v4 (`[SV-Rnn]`) không ánh xạ sang v5 (`[W8-Rnn]`): bộ Request mới hoàn toàn.

## Danh sách mã v5 (23 người + Super Admin)

NV-SA (installation), NV-CEO, NV-FINH, NV-FIN1, NV-FIN2, NV-ENGH, NV-ENG1, NV-ENG2, NV-ENG3, NV-ENG4, NV-ENG5, NV-ENG6, NV-ENG7, NV-DESH, NV-DES1, NV-DES2, NV-DES3, NV-DES4, NV-DES5, NV-ITA1, NV-ITA2, NV-ITA3, NV-ITO1, NV-ITO2.
