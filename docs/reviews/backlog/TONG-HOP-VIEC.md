# Tổng hợp việc còn lại tới buổi bảo vệ lần 2 — SaaS-Sentry

> **12/12 lượt 3:** mã góp ý đổi sang `FB-01 … FB-30` của xlsx bản 22:32 (Owner chốt; nguồn chính thức là PDF biên bản) — xem
> [REVIEW3-DOI-CHIEU.md](REVIEW3-DOI-CHIEU.md). Việc mới trong xlsx: FB-03 (Feature của hệ thống hay nhóm), FB-10 (quá hạn nộp đề xuất), FB-23
> (cột "Thao tác" trống). Mục "nút Lịch sử điều chuyển dễ thấy" của xlsx cũ không còn trong xlsx mới và ghi âm — Owner quyết giữ hay bỏ.

> Lập 12/12/2026 (chat điều phối). Một file gom **mọi việc còn mở**: góp ý hội đồng 07/12 (`REVIEW 3`), lỗi Owner tự tìm (`bugsBE.txt`),
> sổ nợ sau demo (`backlog/BACKLOG.md` #1–#99) và các nợ rải rác tìm thêm khi quét workspace. Chi tiết từng việc vẫn nằm ở nguồn;
> file này là **chỉ mục + thứ tự làm**. Quyết định trong file là của Owner, chưa phải xác nhận GVHD/hội đồng.
>
> Mốc: hội đồng cho **bảo vệ lần 2 (dự kiến tuần 19–20)**; lý do chính là _số liệu lệch giữa các màn hình_. Hạn nội bộ của nhóm: trước 30/12/2026.

> **Trạng thái 31/12/2026 (chat 47; thắng mọi bảng bên dưới).** `dev` `d91cbb7f5`. Góp ý hội đồng xem [REVIEW3-DOI-CHIEU.md](REVIEW3-DOI-CHIEU.md) mục 6; nợ xem [BACKLOG.md](BACKLOG.md). **Sau bảo vệ không làm gì nữa** (`D30-25`).
>
> | Đợt | Trạng thái | Còn lại |
> | --- | --- | --- |
> | Đ1 → Đ5 | Code xong, đã ở `main` | FE của Review 3 (chín ý) |
> | **Đ6** và FIX-AI | Code đủ ở `int/d6-dev`, `int/d6`, `feat/ai-90`; đang sửa lượt R2 | Review R2; E2 đi cùng lượt phát hành (`D30-26`); cập nhật mô tả API ngay khi đạt (`D31-2`); FE đổi route |
> | **Đ7** | Bốn gói, xem dưới | Soát, giao code |
> | Đ8 | Sơ đồ hội đồng góp ý đã vẽ lại | Quyển báo cáo cuối, đặc tả Use Case, `mainflows` mục 5.2, `domain-guardrails.md`, README của BE, sổ `QĐ` từ `D28-6`; slide, nộp bài |
> | AI | Hóa đơn 93,7 % trên bộ chấm | Phân tích v5: dựng 60 mẫu, đo bằng AI thật (xin Owner), đạt 90 % mới deploy |
> | Sau cùng | Chưa làm | Drop database, deploy, nạp một lần; chạy lại trọn luồng Tool và BE; Test Report; kịch bản và tập demo |
>
> **Đợt 7 làm gì:**
>
> | Gói | Việc | Tình trạng |
> | --- | --- | --- |
> | 7A chặng 1 | Dữ liệu demo nạp được tháng 1/2027; bảng dữ liệu demo đúng; người diễn `MF-2`, `MF-3`; ba tính năng AI; so số giữa các màn (FB-14, 19, 20, 30) | Có prompt, chờ R2 của Bảo gộp |
> | 7A chặng 2 | Dữ liệu năm 2025, 2026: ngân sách, thực chi, hóa đơn | Còn soát một lượt |
> | 7B | CI nhanh hơn, giữ đủ mọi test (NEW-10) | PLAN xong, chưa soát; giao được sớm |
> | 7C | 12 việc vá máy chủ và báo cáo tiết kiệm (BACKLOG 175 → 187) | SPEC, PLAN xong, chưa soát |
>
> **`bugsBE.txt`:** mọi dòng đã có mã, trừ hai dòng phía FE: ẩn luồng ngoài quy trình (`BUG-09`, danh sách ở `FE-HANDOFF.md`), và phần trao đổi trong phiếu báo lỗi (BE đã có). Dọn CI là gói 7B. `NEW-12` (rà luồng workspace, gói) đã làm ở lát I, M, M6; lượt rà toàn hệ thống (`Prompt 4+6`) còn lại nếu kịp.
>
> **Bỏ** (`D30-25`): nợ 30, 58, 151, 165, 168 → 174. Nợ 58 (hoàn tiền sau Request thất bại, SD-25) từng xếp ở Đ1; Owner dời ngày 24/12 (`D24-30`). Hội đồng hỏi thì trả lời là hướng phát triển.

> **Trạng thái 28/12/2026 (chat 42; đã thay bằng bảng 31/12).** `main` `0a77c0084` = `dev` `23049291e`.
>
> | Đợt | Trạng thái | Còn lại |
> | --- | --- | --- |
> | Đ1 → Đ5 | Code xong. Máy chủ đã ở `main`; Tool đã ở `main` của repo Tool-service (`9b06623`) | Owner thử VD-40 với hai tài khoản Codex thật; màn FE của FB-08, 09, 17, 18 |
> | **Đ6** | Bảo: `int/d6-dev` có G, F1, F2, 5B, #98; các lát khác đang làm, chưa review. Neon bắt đầu | Cả các nợ 160 → 163 (`D28-6` → `D28-9`), cần SPEC trước. **#141 hạn 01/01/2027.** FE đổi màn cùng lượt với nhánh tách API |
> | **Đ7** | SPEC 0.4 | Seed chạy được năm 2027, CI dưới 25 phút, Test Report FB-28/29, kịch bản demo FB-30, vòng test cuối NEW-07 |
> | Đ8 | Mô tả API cho FE viết lại 28/12 | FB-01 nộp bài; FB-02, 03 slide; hình và ERD theo `QĐ-155`; nợ 68, 69, 70, 74; cập nhật mô tả API sau Đ6 |
> | AI | Gói 1 → 3 đã ở `main` | Gói 4 đạt 90 %, Phân tích v5, chấm bộ giữ kín, deploy AI; 111 |
> | Sau cùng | Chưa làm | Rà soát nghiệp vụ, bảng ca đủ năm luồng, rồi Prompt 4+6 |

> **Trạng thái 27/12/2026 (chat 39, đã thay bằng bảng 28/12).** `dev` `23aef03c1`, `main` `5e2282436` (đã lên VPS 25/12).
>
> | Đợt | Trạng thái | Còn lại |
> | --- | --- | --- |
> | Đ1 → Đ4, Đ1b, Đ1c, Đ3b | Xong, đã vào `main` | Màn FE của FB-08, 09, 17, 18 |
> | **Đ5** | Review R1 27/12: **máy chủ 5B đạt**, PR #333. Tool chưa đạt, còn lượt sửa R2 (`PROMPT-DOT-5-FIX-R2.md`) | Merge #333, Bảo gộp vào `int/d6-dev`; Neon sửa R2 rồi review; Owner thử trên máy thật; chạy lại toàn bộ luồng Tool và BE (NEW-03, `D24-45`) |
> | **Đ6** | Bảo: #141, lát G và #98 (seed) đã ở `int/d6-dev`, lát F đang làm, chưa review. #141 đang sửa lượt R1, **hạn 01/01/2027** | Bảo: F, I1 → I3, L (test, việc vặt), A, C, D, E. Neon vào sau khi xong Đ5: H, I4 → I7, J, B, T. H2 và K chờ AI Gói 4 |
> | **Đ7** | SPEC 0.2 nháp, hướng seed và CI đã chốt (`D27-16`, `D27-17`): `../packages/d7-seed-ci-2026-12-27/` | Seed dùng được mọi năm (#83, #92, #97, #102, #107; #98 đã làm ở Đ6), CI dưới 25 phút (NEW-10), rồi vòng test cuối NEW-07, Test Report FB-28/29, kịch bản demo FB-30. PLAN chốt sau Đ6 |
> | Đ8 | `Docs` đồng bộ tới `QĐ-155` (27/12, nhãn _chưa code_). Bốn sơ đồ hội đồng góp ý đã đối chiếu 25/12 | FB-01 nộp bài; FB-02, 03 slide; vẽ lại hình các luồng bị `QĐ-155` chạm, cập nhật ERD và tài liệu API sau khi code Đ6 xong; nợ #68, #69, #70, #74 |
> | **Đ9** | **Đóng phía BE** (`D27-14`): nợ code đã vào Đ6 (`D24-5`), chín màn mobile giao team Mobile | — |
> | AI | Gói 4 `f1254e6fb` chưa đạt ngưỡng 90 % (`D24-37`), chưa vào `dev` | Phân tích v5 (`D24-46`), chấm bộ giữ kín, deploy; #111 (địa chỉ dịch vụ Modal còn trong repo `AI-module-SEP`, mức cao, **chưa ai nhận**) |
> | Sau cùng | Chưa làm | Rà soát nghiệp vụ, rồi Prompt 4+6 |
>
> **Mốc:** từ 01/01/2027 tới khi xong Đ7 **không nạp lại seed trên VPS** (`D27-9`).

> **Trạng thái 25/12/2026 (chat 34, đã thay bằng bảng 27/12).** `dev` `6a8f04caa`, `main` `5e2282436`.
>
> | Đợt | Trạng thái | Còn lại |
> | --- | --- | --- |
> | Đ1, Đ1b, Đ1c | Xong, đã vào `main` | — |
> | Đ2 | Xong, đã vào `main` | BL-#123 (thu hồi trong ngày làm việc cuối) ⟹ Đ6 lát G |
> | Đ3, Đ3b | Xong (#258, #261, #265, #271, #274, #275, #282), đã vào `main` | BL-#124 → #126, #128 ⟹ Đ6 |
> | Đ4 | Xong: làn T #281, làn S #296, đã vào `main` | Màn FE của FB-08, 09, 17, 18 |
> | Đ5 | 5A phần BE xong (#312, mới ở `dev`); 5A phần Tool R7 `db6d883a` đã review, còn năm lỗi nhỏ | Neon làm R8 rồi T2 (`D25-1`, `D25-5`), sau đó T2, T3, rồi chạy lại toàn bộ luồng Tool + BE (NEW-03, `D24-45`); 5B mới nghiên cứu |
> | Ngoài đợt | Seat admin xong (#286). Tài khoản khẩn cấp R2 `2b535aa8e` đã review, đạt. AI Gói 4 R4 `a4c6daeca` đạt mốc SPEC, chưa vào `dev` vì ngưỡng 90 % (`D24-37`) | Gói khẩn cấp đã vào `dev`, `main` (#321, #322); chờ gói AI Phân tích v5 (`D24-46`); chấm bộ giữ kín AI, deploy T5 |
> | **Đ6** | Đủ SPEC và PLAN mọi lát A–L. BUG-11, BL-#50, #54 đã xong từ 13–14/12 | Chờ Owner duyệt thiết kế rồi mới chạy EGM (`D24-44`); chỉ bắt đầu code khi xong Đ5, gói khẩn cấp và AI Gói 4 (`D24-50`) — `../packages/d6-don-code-tach-api-2026-12-23/` |
> | Đ7 | Seed VPS chạy trọn (#309, mới ở `dev`) | Seed theo luật mới, Test Report FB-28/29, vòng test cuối NEW-07 |
> | Đ8 | Docs đồng bộ tới `QĐ-152`, ERD 4.2, tài liệu API theo `main` `d9b80449d` | FB-25, 26, 27, slide, nộp bài |
> | Đ9 | Phần code BE gộp vào Đ6 (`D24-5`) | Mobile, tài liệu |
> | Sau Đ9 | Chưa làm | Rà soát nghiệp vụ, rồi Prompt 4+6 |

> **Trạng thái 20/12/2026 (chat 15; thắng bảng 19/12 dưới ở các dòng nêu):** Đ3 + Đ3b đã merge `dev` (#274, #275), còn hai nhánh sửa; Đ4 làn T sẵn sàng giao (`GIAO-LAN-T-2026-12-20.md`); Đ5 đang nghiên cứu (astra); Gói 3 AI chờ kết quả `tune/` theo SPEC 0.6; Đ8 đợt 6 đã commit, đợt 7 sửa theo astra. Chi tiết `../coordinator/2026-12-20/HANDOFF-CHAT-15.md`.

> **Trạng thái 19/12/2026 (chat điều phối 14 — thay dòng 16/12 dưới):**
>
> | Đợt                                             | Trạng thái                                                                                                                                                           | Còn lại                                                                                                                                  |
> | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
> | Đ1, Đ1b, Đ1c                                    | Đã merge `dev` (Đ1/1b/Đ2 đã lên `main` #243; 1c chưa lên `main`)                                                                                                     | —                                                                                                                                        |
> | Đ2                                              | Đã merge                                                                                                                                                             | Thêm `OFFB-REVOKE-LASTDAY` (backlog 123, `D18-AN`) — SPEC nhỏ, giao sau 3b                                                               |
> | Đ3                                              | A-cat, A-req, B đã merge (#258–#266)                                                                                                                                 | **Đ3b** (R8 quyền theo vai): P1 review chưa đạt ⟹ Bảo sửa theo SPEC 0.9 (`D19-1`…`D19-3`); rồi P2 (Bảo T3/T4/T6 ∥ Neon T5)               |
> | Đ4                                              | SPEC/PLAN 1.4 + 2 prompt sẵn                                                                                                                                         | Giao làn T (Bảo) khi 3b tích hợp xong, làn S (Neon) sau T + phần code AI                                                                 |
> | Đ5                                              | BE tool-vendor có từ trước demo; **chưa có** kênh tài khoản BE (BL-#28, route `ai-account-usage-batches` chưa có), Tool (`Tool-SEP` `8d62838`) chưa gửi dữ liệu thật | Cần SPEC riêng + chạy thử đầu–cuối (NEW-03)                                                                                              |
> | Đ6                                              | Xong BUG-11, BL-#50, #54                                                                                                                                             | BUG-02 (Q-19), BL-#53 (Q-20), #55, NEW-04, NEW-05                                                                                        |
> | Đ7                                              | Chưa làm                                                                                                                                                             | Seed theo luật Đ1–Đ3 (+3b, Đ4), Test Report FB-28/29, vòng test cuối NEW-07                                                              |
> | Đ8                                              | Đang làm: sổ QĐ 138–145, BRD 4.23, Phạm vi 2.18, US v0.22 (Docs `7eee4931`); `mainflows` + Quy trình đang sửa sau phản biện                                          | Sơ đồ MF/SBF/SM, ERD, use case, FB-25/26/27, slide, nộp bài; lượt đồng bộ cuối sau Đ9 + R + Prompt 4+6                                   |
> | Đ9                                              | Chưa làm                                                                                                                                                             | Toàn bộ bảng §3 Đ9 (`D12-42`: làm hết trước bảo vệ) + backlog 100–123 chưa gán đợt                                                       |
> | Gói sửa AI (ngoài 9 đợt, từ kiểm định 17–18/12) | Gói 1 merged (#267, AI #10); Gói 2 xong (C7 #270); tune: Hóa đơn gần đạt, Trần 72,7 %, Phân tích recall `CONTRADICTS` 20 %                                           | Gói 3 (`D19-4`: cả ba tính năng đạt cổng ≥ 90 %): Neon đang chẩn đoán ⟹ SPEC Gói 3 ⟹ code ⟹ 3 lượt chấm giữ kín ⟹ deploy app chính 27/12 |
> | Sau Đ9                                          | Chưa làm                                                                                                                                                             | R rà soát nghiệp vụ ⟹ Prompt 4+6 (làm cuối)                                                                                              |
>
> **Nguồn việc:** Đ1–Đ8 xử lý góp ý hội đồng Review 3 (`FB-xx`, 07/12), `NOTE MD/bugsBE.txt` (`BUG-xx`), các dòng sổ nợ liên quan (`BL-#n`) và nợ tìm thêm (`NEW-xx`, gồm NEW-10…14 của góp ý mentor 14/12). Đ9 = phần còn lại của sổ nợ `BACKLOG.md` lập 05/12 (trước Review 3) không nằm trong góp ý; các dòng backlog thêm sau (100–123, 13–18/12) đa số đã gắn vào gói đang làm (3b, AI-fix, Đ4), phần lẻ gom vào Đ9.

> **Trạng thái 16/12/2026:** Đ1 (+ 1b) và Đ2 đã merge `dev` và `main` (#243). Đợt 1c (tài liệu ngân sách, NEW-14c) đang code: N1 đã merge (#244). Đ3 đã có gói
> `packages/d3-luat-request-2026-12-16/` (SPEC 1.0). Gói này gồm FB-13, BUG-01, 06, 07, 08, 14, 15, BL-#96, #76, #52, #44, cùng `shared-pool-budget-gaps` và `gói.md`; NEW-12 để sau.
> Quyết định ở D16-A → D16-W (`decisions/2026-12-13/DECISIONS.md`).

## 0. Cách đọc

- **Mã:** `R3-Txx` = góp ý hội đồng (`Docs/Requiments/REVIEW 3/GFA26SE125_Feedback_Review_Action_Items.xlsx`);
  `BUG-xx` = dòng trong `NOTE MD/bugsBE.txt`; `BL-#n` = dòng `n` của `backlog/BACKLOG.md`; `NEW-xx` = nợ tìm thêm lượt này.
- **Kiểm:** `✔ code` = điều phối đã đọc code/DB ngày 12/12; `✔ VPS` = đã xem dữ liệu thật trên VPS (chỉ đọc); `—` = chưa kiểm, chỉ chép từ nguồn.
- **Mức:** `RC` rất cao · `C` cao · `V` vừa · `T` thấp (lấy theo nguồn; REVIEW 3 theo cột Ưu tiên của xlsx).
- **Người làm:** BE = Neon theo prompt (điều phối không code) · FE = team FE · Docs = điều phối viết, Owner duyệt · Tool = repo `Tool-SEP` · Nhóm = cả nhóm.
- **Q-n** ở cột "Quyết" = câu hỏi Owner phải chốt trước khi viết SPEC (danh sách ở §5).

## 1. Số lượng

| Nhóm                              | Tổng dòng | Mở  | Đã xong / trùng (phát hiện lượt này)                                                   |
| --------------------------------- | --------- | --- | -------------------------------------------------------------------------------------- |
| Góp ý hội đồng `FB-04, FB-05…T21` | 21        | 20  | 1 xong (`FB-24` OTP → Redis, deploy 08/12)                                             |
| `bugsBE.txt` (`BUG-01…15`)        | 15        | 12  | 2 xong (`BUG-05` nhắc SLA cấp, `BUG-13` kho dùng chung); 1 trùng (`BUG-12` = `BL-#96`) |
| Sổ nợ `BL-#1…#99` (không có #73)  | 98        | 92  | 6 xong (`#80 #85 #86 #89 #90 #91` qua PR #181); `#84` mới xong một phần (#185)         |
| Tìm thêm `NEW-01…09`              | 9         | 9   | —                                                                                      |

Tổng việc mở: **~130** sau khi gộp trùng (`BUG-03` = `FB-11`, `BUG-10` = `NEW-01`, `BUG-15` = `BL-#76`). Phần lớn (Đ9) đề xuất để sau buổi bảo vệ.

## 2. Thứ tự làm đề xuất (9 đợt code ⟹ rà soát nghiệp vụ ⟹ Prompt 4+6 cuối — Owner 14/12)

Nguyên tắc xếp: (1) cái hội đồng chấm lại trước — số liệu khớp; (2) mỗi đợt một vùng code để Neon làm một nhánh, ít đụng nhau;
(3) việc tài liệu chạy song song do điều phối làm; (4) seed + test chạy lại sau mỗi đợt; (5) nợ không ảnh hưởng buổi bảo vệ để cuối hoặc ghi giới hạn.

| Đợt    | Tên                                                                                               | Gồm                                                                                                               | Vì sao thứ tự này                                                                    | Cỡ      |
| ------ | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------- |
| **Đ1** | Số liệu khớp (ngân sách, Request)                                                                 | FB-19, FB-20, FB-06, FB-07, FB-11, FB-04, FB-05, NEW-01, BUG-03, BL-#15, #16, #58, #87                            | Lý do chính bị bảo vệ lại; T-03 đổi cách tính tiền Request ⟹ làm trước seed          | L       |
| **Đ2** | Thu hồi khi nghỉ việc / điều chuyển                                                               | FB-15, T06, T07, T08, T10, BL-#47, #56, #99, #46, NEW-02                                                          | Cùng vùng `personnel` + `licensing/revocation`; hội đồng hỏi trực tiếp               | M–L     |
| **Đ3** | Luật Request, danh mục, gói                                                                       | FB-13, BUG-01, 06, 07, 08, 10, 14, 15, BL-#96, #76, #44, #52                                                      | Luật nghiệp vụ Owner tự tìm; cần chốt Q trước                                        | M       |
| **Đ4** | Chữ và màn hình (BE + FE)                                                                         | FB-08, FB-09, FB-17, FB-18, T13, T14, BUG-09                                                                      | Phần BE là chữ thông báo/nhãn tham số; FE đổi màn                                    | S–M     |
| **Đ5** | MF-5 nối Tool + vendor                                                                            | BL-#27–#39, #22, #43, #57, NEW-03                                                                                 | Owner giao riêng; độc lập với Đ1–Đ4 ⟹ chạy song song được (Bảo/Owner)                | L       |
| **Đ6** | Dọn code còn lại, tách tài liệu API, nợ kiến trúc (Prompt 4+6 **tách ra làm cuối** — Owner 14/12) | BUG-02, 11, BL-#50, #53, #54, #55, NEW-04, NEW-05                                                                 | Chạy **sau** Đ1–Đ3 để không review code sắp đổi                                      | L       |
| **Đ7** | Seed chuẩn + test liên tục                                                                        | FB-28, FB-29, T21, BL-#79, #83, #84, #97, NEW-06, NEW-07                                                     | Seed theo luật mới sau Đ1–Đ3; test chạy lại sau mỗi đợt, vòng cuối trước buổi bảo vệ | M (lặp) |
| **Đ8** | Tài liệu, sơ đồ, slide, nộp bài                                                                   | FB-01–T18, T20, BL-#94, #18, #68–#75, #81, NEW-08, NEW-09                                                         | Điều phối làm song song từ bây giờ; chốt sau Đ7                                      | M       |
| **Đ9** | Nợ để sau buổi bảo vệ / ghi giới hạn                                                              | hóa đơn BL-#1–#14, #19, mobile #59–#67, WS-#20–#26, #92, #93, flow phụ #45, #48–#51, #57, #77, #78, #82, #88, #95 | Không nằm trong góp ý; hệ thống đã xử lý an toàn (BRD 10.4)                          | —       |

Song song được: **Đ5 ∥ Đ1→Đ3**, **Đ8 ∥ mọi đợt**. Tuần tự bắt buộc: Đ1 → (Đ2, Đ3) → Đ4 → Đ6 → Đ7 vòng cuối. **Owner 14/12:** xong 9 đợt code ⟹ **rà soát lại các chỗ nghiệp vụ khó hiểu, sửa nếu cần** ⟹ **Prompt 4+6 làm cuối cùng** (mục "Sau Đ9").

## 3. Bảng việc theo đợt

### Đ1 — Số liệu khớp

| Mã                       | Việc                                                                                                                                                                                                       | Mức | Kiểm              | Người   | Quyết | Nguồn / ghi chú                                                                                                                                                                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ----------------- | ------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-20                    | Lệch tiền trả về khi điều chuyển: xem trước chỉ hiện tiền **Request bị hủy** (1.000.000đ), lịch sử chỉ hiện tiền **phần chưa dùng của quyền đã cấp** (1.013.710đ); tổng thật 2.013.710đ không màn nào hiện | RC  | ✔ VPS ✔ code      | BE + FE | Q-1   | `transfer-impact.service.ts` (`commitmentToRelease` từ `previewBeneficiaryGone`) vs `transfer-effects.service.ts:36-49` (`releaseForTransfer`). Ca thật: Hoàng Văn Em, điều chuyển 07/12. = nợ cũ B-1/D-36 (18/11) chưa từng làm             |
| FB-19                    | Lệch số Request chờ cấp (màn điều chuyển 1, màn admin 2)                                                                                                                                                   | RC  | ✔ code (một phần) | BE/FE   | —     | Hai màn đếm hai tập: xem trước đếm Request **trả phí của phòng cũ** (+ riêng `provisioningInFlight`), màn thành viên phòng đếm **mọi** Request mở (`department-member-query.service.ts:59`). Cần Owner chỉ đúng hai màn trong ghi âm để chốt |
| FB-19, FB-20 (kiểm chéo) | Viết test chéo: cùng dữ liệu, các màn trả cùng số                                                                                                                                                          | RC  | —                 | BE      | —     | Ghi chú xlsx: "cần viết unit/integration check chéo"                                                                                                                                                                                         |
| FB-06, FB-07             | Cam kết chuyển sang năm sau phải **tự tính** từ dữ liệu năm trước, không nhập tay; xử lý khoản đang chờ duyệt chi; màn đối chiếu năm cũ – năm mới (ca 2026: 62 triệu, chờ chi ~3 triệu, lệch 55.036.000đ)  | RC  | —                 | BE + FE | Q-2   | Liên quan `year_start_commitment_runs`, `next_year_amount_minor`. Kiểm số 55.036.000đ trên VPS trước khi SPEC                                                                                                                                |
| FB-11                    | Bỏ kiểu "Lâu dài" (không thời hạn ⟹ "Chưa tính được tổng"); bắt buộc thời hạn cụ thể (tới hết năm tài chính hoặc theo kỳ gói/hợp đồng) để tính tổng tiền                                                   | RC  | —                 | BE + FE | Q-3   | = BUG-03 (làm rõ đăng ký theo tháng/năm). Ảnh hưởng `term_months`, `pricing_status`, kiểm ngân sách, seed                                                                                                                                    |
| FB-04, FB-05             | Import sheet _summary_ của Excel dự toán (BM-10), hiện lên màn, tự đối chiếu với số khai tay; chặn/cảnh báo khi lệch; giữ sheet chi tiết làm minh chứng                                                    | RC  | —                 | BE + FE | Q-4   | Hiện chỉ upload lưu file. Cần mẫu Excel cố định (tên sheet, ô tổng)                                                                                                                                                                          |
| NEW-01                   | Ngưỡng dự phòng kho: code chặn ở **25 %** trần (`SHARED_POOL_RESERVE_CAP_PERCENT`, cảnh báo 10 %), Owner ghi "≤ 30 %"                                                                                      | V   | ✔ code            | BE      | Q-5   | = BUG-10. `parameter-definitions-budget.types.ts:52-72`. Có thể chỉ cần đổi mặc định tham số                                                                                                                                                 |
| BL-#15                   | Ngày giữ seat không có bản ghi xếp phòng ⟹ chi phí rơi khỏi seat-tháng lẫn seat Trống (M-3 MONEY)                                                                                                          | C   | —                 | BE      | —     | Lệch số tổng chi phí phòng — cùng nhóm "số liệu khớp"                                                                                                                                                                                        |
| BL-#16                   | Bộ lọc cam kết K1/K4 còn giữ thừa sau khi Request kết thúc (M-4)                                                                                                                                           | V   | —                 | BE      | —     | Số "đang giữ" sai làm lệch màn ngân sách                                                                                                                                                                                                     |
| BL-#58                   | Hoàn tiền sau Request thất bại: thực chi âm cho phòng đã chịu (SD-25)                                                                                                                                      | C   | —                 | BE      | —     | Không làm ⟹ thực chi phòng cao hơn thật                                                                                                                                                                                                      |
| BL-#87                   | Đổi Cost Center giữa năm bị chặn khi còn cam kết (QĐ-124h đã chấp nhận là nợ)                                                                                                                              | V   | —                 | BE      | —     | Có thể chỉ ghi giới hạn                                                                                                                                                                                                                      |

### Đ2 — Thu hồi khi nghỉ việc / điều chuyển

| Mã                  | Việc                                                                                                                                                                                                | Mức | Kiểm  | Người   | Quyết | Nguồn / ghi chú                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ----- | ------- | ----- | ------------------------------------------------------------------------------------------------------- |
| FB-15               | Cảnh báo chủ động khi IT chưa thu hồi đủ 100 % quyền của người nghỉ việc (thông báo theo ngưỡng ngày + màn tập trung các ca chưa xong); kích hoạt khi số đã thu < số đang cấp, dù thiếu 1 hay nhiều | C   | —     | BE + FE | —     | = góp ý "cơ chế chuông thông báo" (md §2); đối chiếu ghi âm mục 3. Gần với BL-#47                       |
| FB-21, FB-22        | Thống nhất "hạn" và "ân hạn": điều chuyển = _thu hồi trong vòng 5 ngày_ (cho thu sớm) có hạn chót rõ; đồng bộ với hạn thu hồi 1 ngày của nghỉ việc                                                  | C   | —     | BE + FE | Q-6   | Tham số `TRANSFER_GRACE_WORKING_DAYS`, `REVOCATION_DUE_WORKING_DAYS`; nhãn ở FB-08, FB-09, FB-17, FB-18 |
| FB-12               | Lưu và hiện **lý do thu hồi** (nghỉ việc / chuyển phòng / mức sử dụng không đạt) + hạn hoàn tất ở Kho dùng chung, hàng đợi và chi tiết từng người                                                   | C   | —     | BE + FE | —     | Nguồn thu hồi đã có (`revocation_source`); cần đưa ra API/màn                                           |
| FB-16               | Danh sách "Người kế nhiệm" lọc theo phòng/cấp (không đổ cả công ty, không CEO); ẩn khi không cần; giống nhau ở nghỉ việc và điều chuyển                                                             | C   | —     | BE + FE | Q-7   | `personnel-successor.policy.ts`                                                                         |
| FB-16, FB-23 (ngày) | Kiểm ngày nhất quán: "Ngày làm việc cuối" (≥ hôm nay) ở nghỉ việc và "Ngày hiệu lực" ở điều chuyển                                                                                                  | V   | —     | BE      | Q-8   | Nhóm phải trả lời được luật khi bị hỏi                                                                  |
| BL-#47              | Hạn thu hồi + nhắc quá hạn cho 3 nguồn: hết hạn, hoàn trả, hết ân hạn điều chuyển (SD-18)                                                                                                           | V   | —     | BE      | —     | Gộp với FB-15                                                                                           |
| BL-#99              | Tác vụ thu hồi mở từ bảng ghost seat G2 không có hạn                                                                                                                                                | V   | —     | BE      | —     | Cùng cơ chế hạn                                                                                         |
| NEW-02              | Tác vụ thu hồi nguồn `RETURN` của Hoàng Văn Em nằm `QUEUED` từ 06/12, không ai nhắc                                                                                                                 | V   | ✔ VPS | BE      | —     | Ví dụ thật cho FB-15/BL-#47 (tác vụ hoàn trả không có hạn — `QĐ-121e`)                                  |
| BL-#56              | Tự chuyển hồ sơ nghỉ việc sang _đã nghỉ việc_ sau ngày làm việc cuối (SD-21)                                                                                                                        | V   | —     | BE      | —     |                                                                                                         |
| BL-#46              | Điều chuyển sinh việc thu máy PC cho IT phòng cũ (SD-17)                                                                                                                                            | V   | —     | BE      | —     | Có thể để Đ9 nếu thiếu thời gian                                                                        |

### Đ3 — Luật Request, danh mục, gói

| Mã     | Việc                                                                                               | Mức | Kiểm   | Người                      | Quyết | Nguồn / ghi chú                                                                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------- | --- | ------ | -------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-13  | Giới hạn 10 Request cấp mới/tuần: bỏ, hoặc cấu hình theo quy mô phòng                              | V   | ✔ code | BE                         | Q-9   | Hiện là tham số chung `REQUEST_OPEN_NEW_LIMIT` (1–20, mặc định 10)                                                                                    |
| BUG-01 | Bỏ field "Thu hồi quyền làm mất dữ liệu" (`dataLossOnRemoval`) khi tạo gói                         | V   | ✔ code | BE + FE                    | Q-10  | Field có ở 27 file non-spec; gắn lưu ý trước khi thu hồi (`FR-1.9`, `SBF-18`). Bỏ hẳn hay chỉ bỏ khỏi form                                            |
| BUG-06 | Thiếu bước nộp tài liệu trong luồng rà soát; kiểm lại luồng điều chuyển giữa phòng và kho          | V   | —      | BE                         | Q-11  | Cần Owner nói rõ "rà soát" nào (rà soát ngân sách quý, rà soát kho, MF-5)                                                                             |
| BUG-07 | Đề xuất phần mềm mới chỉ cho trưởng phòng; trưởng phòng tách rõ "đã có trong danh mục" / "chưa có" | V   | —      | BE + FE                    | Q-12  | Đổi luật `QĐ` hiện hành (mọi vai gửi được) ⟹ cần ghi QĐ mới                                                                                           |
| BUG-08 | Thiếu API cho trưởng phòng xem các năm tài chính (kỳ Finance đã tạo, đã chốt…)                     | V   | ✔ code | BE                         | —     | **Đã có** `GET /departments/{id}/budget-cycles` (#265, `D16-F`); đóng theo `D25-43`. FE dùng route này |
| BUG-14 | Chức năng "Ghi suất sử dụng theo nhà cung cấp" (ghi chênh lệch sổ seat với hãng) có thừa không     | T   | —      | BE + FE                    | Q-13  | `NOTE MD/images/image3.png`; `catalog/public/seat-ledger.api.ts`                                                                                      |
| BUG-15 | Thuê bao nhiều dòng trộn được tier khác nhau (Team + Enterprise)                                   | V   | ✔ code | BE                         | Q-14  | = BL-#76 (`subscription-lines.service.ts:120-130`). `NOTE MD/gói.md` giải thích là hiểu nhầm chữ "Gói" — Owner chọn: chặn khác tier, hay chỉ sửa nhãn |
| BL-#96 | Hóa đơn K2 nộp theo `requestId` không bị chặn khi Request không có lần mua ghế                     | C   | ✔ code | BE                         | —     | = BUG-12 (`image4.png`); `purchase-invoice-plan.service.ts:270-280`                                                                                   |
| BL-#44 | Quyền theo vai thu gọn: IT ghi thẳng quyền cho Super Admin/Người duyệt chi (SD-15)                 | C   | —      | BE                         | —     | Có thể Đ9 nếu không demo                                                                                                                              |
| BL-#52 | `planSwitch` trên 4 danh sách (D-7 BKLG)                                                           | V   | —      | BE                         | —     | Nguồn chỉ một dòng; kiểm khi làm                                                                                                                      |
| BUG-04 | Bỏ nhắc lời mời nhà cung cấp (TC-1005) — **Owner 12/12 D12-37: bỏ hẳn**, đóng BL-#48               | T   | —      | Docs + gói dọn code lượt 2 | ✔     | **Trái** BL-#48 (SD-19: nhắc sau 3 ngày, thu lại sau 14 ngày). Owner chọn một                                                                         |

### Đ4 — Chữ và màn hình

| Mã                         | Việc                                                                                                                                                                                                                                                                                                                                                | Mức | Kiểm | Người                                 | Quyết | Nguồn / ghi chú                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ---- | ------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------- |
| FB-08, FB-09, FB-17, FB-18 | Rà toàn bộ thuật ngữ: "Hạn nộp đề xuất" ⟹ "Ngày bắt đầu nộp đề xuất"; "thuê bao tem" ⟹ "Gói Team"; nút "Mở" (thu hồi) ⟹ "Thu hồi"; nhãn 750 triệu ⟹ "Tổng ngân sách còn lại cho tất cả phòng ban"; "Căn cứ có thẩm quyền" ⟹ "Mã quyết định nghỉ việc"; "Xem trước tác động" ⟹ "Tóm tắt phần mềm & yêu cầu bị ảnh hưởng"; nhãn tham số F3/F4; tên F5 | C   | —    | FE (+ BE chữ thông báo, nhãn tham số) | —     | 15 dòng ở tab `Bang_Thuat_Ngu_UI`. BE giữ nhãn tham số (`parameter-definitions*.ts`) và chữ thông báo ⟹ phải đổi cùng |
| FB-14                      | Màn chi tiết dùng Claude: "tối đa 366 ngày" (giải thích hoặc 365), trạng thái "Dữ liệu chưa đầy đủ" khi demo                                                                                                                                                                                                                                        | V   | —    | BE/FE + seed                          | Q-16  | Seed đủ dữ liệu usage (Đ7)                                                                                            |
| (không còn trong xlsx mới) | Nút "Lịch sử điều chuyển" dễ thấy hơn                                                                                                                                                                                                                                                                                                               | V   | —    | FE                                    | —     |                                                                                                                       |
| BUG-09                     | Bỏ/ẩn các luồng ngoài quy trình của từng vai                                                                                                                                                                                                                                                                                                        | V   | —    | FE (+ BE nếu bỏ route)                | Q-17  | Gắn với Đ6 (dọn luồng)                                                                                                |

### Đ5 — MF-5 nối Tool và vendor

Trạng thái hiện tại (✔ code 12/12): BE phần tool-vendor (TV-A, TV-B, TV-C, TV-S) đã vào `main` trước demo; **Tool chưa gửi dữ liệu thật lên BE**
(TV-T + T-1…T-3 chuyển sau demo, `PROMPT-TV-T-tool.md` dòng 1); `Tool-SEP` `main` = `4b22f32` (08/12, sửa UI). Cần một SPEC riêng cho đợt này.

| Mã                    | Việc                                                                                                        | Mức | Kiểm  | Người | Quyết | Nguồn / ghi chú                                |
| --------------------- | ----------------------------------------------------------------------------------------------------------- | --- | ----- | ----- | ----- | ---------------------------------------------- |
| BL-#27                | Tool: T-1 xác nhận tự gửi, T-2 gửi bù 14 ngày, T-3 gửi theo tài khoản                                       | C   | ✔ git | Tool  | —     | PD-1                                           |
| BL-#28                | BE kênh tài khoản: `POST /ai-account-usage-batches`, `collector_account_days`, `vendorTenantRef`…           | C   | —     | BE    | —     | PD-2                                           |
| BL-#29                | Chọn phương án T-3 cho số Codex (token cả tài khoản)                                                        | C   | —     | Owner | Q-18  | research C-1                                   |
| BL-#30, #31, #32      | Tool: gộp ledger theo ngày, ACL + DPAPI, dừng ghi khi `COLLECTION_STOPPED`                                  | V   | —     | Tool  | —     | AUDIT-TOOL I-1, I-4, I-5                       |
| BL-#34, #35, #36, #37 | Tool phần nhẹ: ẩn tên gói/`lifetime_tokens`, hỏi trước `codex logout`, `totalTokens`, che email trong HTML… | T–V | —     | Tool  | —     | = PROMPT-TV-T                                  |
| BL-#33                | Xóa dữ liệu collector khi người giữ máy nghỉ việc (+30 ngày)                                                | V   | —     | BE    | —     | FR-10.6                                        |
| BL-#38                | Route định danh chưa kiểm hồ sơ về chính mình                                                               | V   | —     | BE    | —     | M-15 ERRATA                                    |
| BL-#39                | Ghi chú độ tin cậy collector, KPI-5, Never…                                                                 | T   | —     | Docs  | —     | VERIFY-BIZ                                     |
| BL-#22                | `UsageSource` gắn ứng dụng chứ không gắn workspace ⟹ báo động giả                                           | C   | —     | BE    | —     | WS-3; cần trước khi nối vendor nhiều workspace |
| BL-#43                | KPI-1 chưa tính trong code                                                                                  | V   | —     | BE    | —     |                                                |
| BL-#57                | Khuyến nghị tạm dừng đóng ngay khi người nghỉ dài bị ghi nghỉ việc (SD-24)                                  | T   | —     | BE    | —     |                                                |
| BL-#40, #41, #42      | Test bổ sung tool-vendor (A9, unit cạnh file, đường chỉ integration bắt)                                    | T   | —     | BE    | —     |                                                |
| NEW-03                | Chạy thử thật đầu–cuối: Tool trên máy công ty ⟹ BE (VPS) ⟹ khuyến nghị MF-5 ⟹ màn trưởng phòng              | C   | —     | Nhóm  | —     | Tiêu chí xong của đợt                          |

### Đ6 — Dọn code còn lại, tách tài liệu API, nợ kiến trúc

BUG-11, BL-#50, BL-#54 **đã xong** trong gói dọn code A1/A2/pha B (13–14/12); BL-#55 cần kiểm lại (`ROLE_RIGHT` còn 15 chỗ trong `src`). Review toàn hệ thống chuyển sang mục "Sau Đ9".

**23/12:** có bản thiết kế `../packages/d6-don-code-tach-api-2026-12-23/` (SPEC 0.1, chưa EGM). Owner chốt `D22-65` → `D22-68`: thay luôn API cũ, làm trước demo, không mở lại lịch sử gọi AI. Cột *Ghi chú* của BUG-02 bên dưới là khuyến nghị cũ, đã bị `D22-65` thay.

| Mã     | Việc                                                                                                                                              | Mức | Kiểm   | Người                     | Quyết | Nguồn / ghi chú                                                                                                                                                                                                                  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------ | ------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BUG-11 | Liệt kê, audit, review code logic và flow phụ để xóa phần thừa                                                                                    | C   | —      | Điều phối review ⟹ BE xóa | —     | **Owner 12/12: làm ngay**, kế hoạch `../audits/dead-code-2026-12-12/PLAN.md`; giữ SBF-07a và hồ sơ thuế nhà cung cấp (ẩn khỏi phạm vi)                                                                                           |
| BUG-02 | Tách API cấp phát, hóa đơn, thu hồi, kho, thuê bao, gói, workspace cho rõ (khó demo, khó kiểm soát)                                               | V   | —      | BE                        | Q-19  | Đã có nghiên cứu `Docs/Research-AI/redesign-2026-11-21/W5-tach-api.md`, `V5-solid-tach-api.md` (còn câu W1, W2, V5-Q2). **Đổi contract FE lớn** ⟹ khuyến nghị chỉ tách tài liệu API theo nhóm, không đổi route trước buổi bảo vệ |
| BL-#54 | Gỡ code Shadow IT — **trừ SBF-07a rà soát ngoài quy trình (Owner 12/12: giữ, chỉ ẩn khỏi phạm vi/tài liệu)**: còn `ACCOUNT_COUNT`, `RE_EXECUTION` | V   | —      | BE                        | —     | PD-6; kiểm kê ở `../audits/dead-code-2026-12-12/`                                                                                                                                                                                |
| BL-#55 | Gỡ code phần đã bỏ (SBF-09, SBF-11, cột QĐ-116z, tóm tắt tháng, `ROLE_RIGHT` cũ)                                                                  | T   | —      | BE                        | —     | PD-7                                                                                                                                                                                                                             |
| BL-#50 | Gỡ mục nợ 7 ngày (`DEBT_AFTER_DAYS`)                                                                                                              | T   | —      | BE                        | —     | SD-22                                                                                                                                                                                                                            |
| BL-#53 | Route lịch sử gọi AI: mở lại hay bỏ (QĐ-118b)                                                                                                     | T   | —      | Owner                     | Q-20  |                                                                                                                                                                                                                                  |
| NEW-04 | Nợ kiến trúc chỉ có trong memory: N-7 (8 relation Prisma chéo module trong allow-list), `Asia/Ho_Chi_Minh` cứng trong migration backfill wave-3   | T   | —      | Điều phối                 | —     | BACKLOG "mục không chắc"                                                                                                                                                                                                         |
| NEW-05 | Xóa `FLOWS-V4-REPORT.md` ở gốc BE; sửa `docs/guides/quy-trinh-code-ai.md` (còn ghi Sonnet/Gemini code — nay Neon code, điều phối review)          | T   | ✔ code | Điều phối                 | —     | Memory `project_prompt46_reachability`                                                                                                                                                                                           |

### Đ7 — Seed chuẩn + test liên tục

> **27/12:** phạm vi mới ở [SPEC Đợt 7](../packages/d7-seed-ci-2026-12-27/SPEC.md). Thêm #92, #102, #107 (từ Đợt 6) và NEW-10. #79 ở lại Đợt 6 lát L; #84 còn nightly theo dõi.

| Mã           | Việc                                                                                                                                                                                                       | Mức | Kiểm | Người                     | Quyết | Nguồn / ghi chú                                                                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ---- | ------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| FB-30        | Kịch bản demo chi tiết + seed đúng dữ liệu từng flow (không chọn người rỗng), không nhảy năm ở F1, demo 3 tính năng AI, slide chuyển cảnh trước mỗi flow, đối khớp mọi con số trước giờ G; dry-run ≥ 2 lần | C   | —    | Nhóm + seed BE            | —     | Seed v6 làm lại theo luật Đ1–Đ3                                                                                                            |
| FB-28, FB-29 | Test Report: đổi tên sheet theo **tên tính năng**; chạy thật đủ Round 1, 2, 3 có số lượng/ngày thật và minh chứng; Unit Test file                                                                          | RC  | —    | Nhóm (+ điều phối lập ca) | —     | Workbook `Docs/Reports` (sửa qua Excel COM — memory `project_test_report_workbooks_v14`). Hội đồng sẽ gọi ngẫu nhiên từng bạn test tại chỗ |
| BL-#83       | Seed nhỏ còn thiếu: không ai giữ ChatGPT Plus, thực chi theo phòng = 0, `seat_month_runs` tới 01/10, không có thuê bao cam kết 12 tháng, không có phần mềm nội bộ                                          | V   | —    | BE seed                   | —     | AUD-A1                                                                                                                                     |
| BL-#97       | `SEED_DEMO_FINANCE_EMAIL` làm seed thoát mã 4 (file vendor vẫn dùng email fixture)                                                                                                                         | V   | —    | BE seed                   | —     |                                                                                                                                            |
| BL-#98       | Seed xếp mọi người từ D0 ⟹ không ghi được điều chuyển hiệu lực trong ngày seed                                                                                                                             | V   | —    | BE seed                   | —     |                                                                                                                                            |
| BL-#84       | Nightly: còn run bị hủy (08/12: 2 xanh, 2 hủy); mutation lệch code                                                                                                                                         | V   | ✔ gh | BE                        | —     | #185 sửa một phần                                                                                                                          |
| BL-#79       | Test `beneficiary-gone-cancellation.integration-spec.ts:399` đỏ ngẫu nhiên theo UUID                                                                                                                       | T   | —    | BE                        | —     |                                                                                                                                            |
| NEW-06       | Test `seed-rerun.integration-spec.ts` lệch theo ngày lịch (flaky)                                                                                                                                          | T   | —    | BE                        | —     | Memory test report                                                                                                                         |
| NEW-07       | Vòng test cuối: CI đầy đủ trên `main` + `seed:reset` VPS + chạy kịch bản demo theo tài khoản; ghi minh chứng cho Test Report                                                                               | C   | —    | Điều phối + Nhóm          | —     | Lặp sau mỗi đợt; vòng cuối trước buổi bảo vệ                                                                                               |

### Đ8 — Tài liệu, sơ đồ, slide, nộp bài

| Mã                   | Việc                                                                                                                                                                                    | Mức | Kiểm  | Người        | Quyết | Nguồn / ghi chú                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ----- | ------------ | ----- | --------------------------------------------------------------------- |
| FB-01                | Nộp đúng file, đúng bản mới, đúng mục EduNext (Project Report); sửa mục lục, format; một bạn tải về kiểm lại                                                                            | RC  | —     | Nhóm         | —     | Chờ email Khảo thí báo hạn                                            |
| FB-25                | Vẽ lại đúng cú pháp **Feature Tree** và **Context Diagram** (ghi âm nói Feature Tree, biên bản ghi Context)                                                                             | C   | —     | Docs         | —     | `Docs/Diagrams/functional-decomposition-diagram/`, `context-diagram/` |
| FB-26                | Vẽ lại System Architecture: khung lớn hệ thống nhóm, AI API/FastAPI nằm trong khung (tự host), khung Third-party riêng, Client trái ⟹ Server giữa ⟹ DB dưới; hình Report = hình Slide   | C   | —     | Docs         | —     | `Docs/Diagrams/system-architecture/` (08/12 mới thêm nhãn Redis)      |
| FB-27                | Use Case Diagram: ảnh độ phân giải cao hoặc tách theo nhóm chức năng                                                                                                                    | V   | —     | Docs         | —     | Owner đã sửa file use case 08/12 (`72ca8be1`)                         |
| FB-02, FB-03, FB-30  | Slide: "User Classes" ⟹ "Actor" (hoặc lý do); tên tiếng Việt F5; gọi tính năng nhất quán                                                                                                | V   | —     | Nhóm         | Q-21  |                                                                       |
| —                    | Ghi âm mục 4: quá hạn nộp ngân sách — Finance nộp thay rồi vẫn gửi Người duyệt chi duyệt, hay khóa? Chốt và viết khớp tài liệu                                                          | C   | —     | Owner + Docs | Q-22  | Tab `Doi_Chieu_Ghi_Am` mục 4                                          |
| BL-#94               | Cập nhật Docs nghiệp vụ theo mọi logic đổi từ 05/12 (budget-pool, R1/R1b, seed) + mọi QĐ mới của Đ1–Đ5                                                                                  | C   | —     | Docs         | —     |                                                                       |
| BL-#68–#75, #81, #18 | Nợ tài liệu cũ: 85 phát hiện US, 10 câu Owner US, ERD ProvisioningTask, BRD 5.12.3 lệch code, QĐ-122k ở MF-4, mainflows/UC chưa rà toàn văn, BRD 10.4, US-03-01 AC-6, chú thích budgets | T–V | —     | Docs         | —     | Làm khi đồng bộ lần cuối                                              |
| NEW-08               | `Định nghĩa phạm vi` §7.1: `ND-2`, `ND-3` (bản nháp chờ review), `ND-5` (thiết kế kỹ thuật) còn mở                                                                                      | T   | ✔ đọc | Docs         | —     |                                                                       |
| NEW-09               | BRD 10.1: `OQ-35` hóa đơn XML chưa đối chiếu Công báo                                                                                                                                   | T   | ✔ đọc | Docs         | —     | Chỉ ghi giới hạn                                                      |

### Đ9 — Nợ còn lại: **đóng phía BE 27/12** (`D27-14`; trước đó `D12-42` — làm hết trước buổi bảo vệ)

> Hóa đơn, kho, luồng phụ, ngân sách nhỏ và #82, #95 đã chuyển vào Đợt 6 (`D24-5`). Chín màn mobile #59 → #67 giao team Mobile, gọi cùng API với web. 43 việc cũ của Đợt 9 nay ở đâu (dò từng mã 27/12):
>
> | Nay ở đâu | Số việc | Mã |
> | --- | --- | --- |
> | Đợt 6 lát F, tiền và ngân sách | 7 | #1, #5, #10, #14, #17, #77, #78 |
> | Đợt 6 lát H, hóa đơn | 8 | #2, #4, #8, #9, #12, #13, #19, #88 |
> | Đợt 6 lát I, kho và workspace | 4 | #20, #21, #24, #25 |
> | Đợt 6 lát J, luồng phụ | 5 | #45, #49, #51, #57, #95 |
> | Đợt 6 lát K và L | 2 | #11, #82 |
> | Đợt 7, seed | 1 | #92 |
> | Team Mobile | 9 | #59 → #67 |
> | Đã đóng: Owner bỏ hoặc chốt không làm | 7 | #3, #6, #7, #23, #26, #48, #93 |
>
> Bảng gốc dưới đây giữ để tra.

| Nhóm                           | Mã                                                                                           | Lý do để sau                                                                                                                                               |
| ------------------------------ | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hóa đơn                        | BL-#1–#14, #19, #88                                                                          | Không có trong góp ý; BRD 10.4 đã ghi cách hệ thống xử lý an toàn. **Ngoại lệ:** #1 (SD-01) và #5 (SD-05), #14 (M-2) mức cao — xem lại nếu Đ1 chạm hóa đơn |
| Kho / workspace                | BL-#20, #21, #23–#26                                                                         | Cần nghiên cứu hãng; demo dùng một workspace mỗi gói                                                                                                       |
| Hóa đơn thật, AI tự điền mức 2 | BL-#92, #93                                                                                  | Chờ ý GVHD                                                                                                                                                 |
| Mobile                         | BL-#59–#67                                                                                   | Team Mobile; không trong góp ý                                                                                                                             |
| Flow phụ                       | BL-#45, #48, #49, #51, #57                                                                   | Không demo; ghi giới hạn                                                                                                                                   |
| Ngân sách nhỏ                  | BL-#17, #77, #78                                                                             | Thấp                                                                                                                                                       |
| Khác                           | BL-#82 (login 500 một lần), #95 (IT được giao phiếu SaaS mà người báo đã chuyển phòng ⟹ 404) | Theo dõi; #95 có thể làm cùng Đ2 nếu rẻ                                                                                                                    |

### Sau Đ9 — Rà soát nghiệp vụ, rồi Prompt 4+6 (Owner 14/12)

| Bước | Việc                                                                                                                                                                                                                                                                                                                                                                                                            | Người                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| R    | Rà soát lại các chỗ nghiệp vụ khó hiểu trên code đã xong 9 đợt (đi lại từng flow MF/SBF, đối chiếu QĐ/BRD), liệt kê chỗ cần sửa, Owner chốt, sửa nhỏ                                                                                                                                                                                                                                                            | Điều phối ⟹ Owner ⟹ BE |
| P46  | **Prompt 4+6 — làm cuối cùng**: review toàn hệ thống, săn luồng ma, kiểm đường kích hoạt, sổ phủ từng tệp. Bản việc: `../coordinator/2026-11-30/PROMPT-4-6-TASKS.md` (luật đường kích hoạt `HIỆN TẠI`/`DỮ LIỆU CŨ`/`LÝ THUYẾT`, sổ phủ từng file, săn luồng ma) và ma trận ca `../case-matrix-2026-12-03/CASE-MATRIX-{A,B}.md`. Theo memory: review do **điều phối tự làm**, tuần tự theo luồng, không fan-out. | Điều phối              |

### Việc thêm 14/12 (`NEW-10` → `NEW-14`, Owner 14/12)

Các dòng thêm vào `NOTE MD/bugsBE.txt` sau lần quét 12/12 và góp ý mentor 14/12 (quyết định `D14-5` → `D14-13`, `decisions/2026-12-13/DECISIONS.md`).

| Mã     | Việc                                                                                                                                                                                                                                                                                               | Mức | Kiểm   | Người                 | Đợt                                                                                                                                                 | Nguồn / ghi chú                                                      |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------ | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| NEW-10 | Flow dọn CI/test: bỏ test thừa, trùng để CI nhanh hơn, đỡ tốn tài nguyên (không nới test khóa nghiệp vụ)                                                                                                                                                                                           | V   | —      | BE + Điều phối        | Đ7                                                                                                                                                  | `bugsBE.txt`; luật memory `feedback_test_and_ci`                     |
| NEW-11 | Luật API theo SOLID (một route một việc, không dồn nhiều flow vào một API) ghi vào rule repo BE; tách API nộp hóa đơn sau khi sửa lỗi                                                                                                                                                              | V   | —      | Điều phối (rule) + BE | Đ8 (rule), Đ6 (tách, cùng BUG-02)                                                                                                                   | `bugsBE.txt`; memory `feedback_api_solid_single_purpose`             |
| NEW-12 | Rà lại flow workspace, gói trước khi tách API (Owner nghi có bug nghiệp vụ)                                                                                                                                                                                                                        | C   | —      | Điều phối ⟹ BE        | Đ3                                                                                                                                                  | `bugsBE.txt`; cùng BUG-15, `NOTE MD/gói.md`                          |
| NEW-13 | Hoàn thành 100 % phần AI (code/sửa/test) + xem làm được "ranking prompt" không                                                                                                                                                                                                                     | V   | —      | BE + AI               | Đợt AI riêng (song song, repo `AI-module-SEP`)                                                                                                      | `bugsBE.txt`                                                         |
| NEW-14 | Góp ý mentor 14/12: (a) gỡ ân hạn MF-2/MF-3, hạn IT = ngày cuối/ngày hiệu lực, bỏ R-49; ghost seat MF-5 giữ cơ chế, mặc định 0 ngày; (b) bỏ giới hạn Request của nhân viên; (c) quy định tài liệu từng stage ngân sách (trưởng phòng, Finance, rà soát/chuyển) + đọc Excel và PDF (chữ + ảnh scan) | RC  | ✔ code | BE + Điều phối        | (a) Đ2 0.6 · (b) Đ3 (= FB-13) · (c) **Đợt 1c** sau Đ2 (D14-41; quy định đã chốt D14-34 → D14-38, `audits/tai-lieu-ngan-sach-2026-12-14/DE-XUAT.md`) | `D14-5`, `D14-7` → `D14-13`; `audits/bo-an-han-2026-12-14/IMPACT.md` |

### Đối chiếu từng dòng `bugsBE.txt` (29/12/2026, chat 45)

Kiểm trên `origin/dev` `c58fd1aa1` và `origin/int/d6` `92e277641`. Mười lăm mã `BUG-n` lập ngày 12/12 không phủ hết tệp: Owner thêm dòng sau đó. Sau lượt bổ sung cuối ngày 29/12 không còn dòng nào chưa có chỗ; các dòng chưa xong ghi rõ đợt hoặc bên làm.

| Dòng trong tệp | Trạng thái |
| --- | --- |
| Bỏ ô _thu hồi làm mất dữ liệu_; nhắc lời mời; nhắc quá SLA; chỉ trưởng phòng đề xuất phần mềm, tách hai loại; API năm tài chính; dự phòng kho 30 %; bỏ giới hạn Request; bỏ _dùng lâu dài_; bỏ ân hạn; `planSwitch` bốn danh sách; hóa đơn `K2` nộp theo Request; chuyển tiền phòng và kho; chặn trộn bậc gói; tệp minh chứng ở rà soát quý | xong, đã ở `dev` |
| Tách API cấp, thu hồi, hóa đơn, thuê bao, gia hạn | Đợt 6 lát A, B, C, đã gộp ở `int/d6`, chờ review và FE đổi màn |
| Dọn code thừa | hai lượt ở Đợt 1 → 2 đã xong; Đợt 6 lát E: E1 đã gộp, E2 đang chạy CI |
| Dọn CI, test | Đợt 7 phần B |
| Hoàn thành phần AI | Hóa đơn 90 %, Phân tích v5, H2, lát K, chấm cuối rồi deploy |
| Rà luồng workspace, gói (`NEW-12`) | một phần ở lát I, M, M6; lượt rà trọn vẹn ở _Sau Đ9_ |
| Ẩn luồng ngoài quy trình của từng vai (`BUG-09`) | FE; chưa có danh sách màn (Q-17 chưa trả lời) |
| Chat phiếu báo lỗi thiếu realtime | làm **phiếu có trả lời**, không chat (`D29-19`). BE: báo lời nhắn ở Đợt 6 lát M (`D29-20`). FE: màn nhân viên và màn IT chưa có phần trao đổi, trả lời, mở lại (`main` `b14d852a`) |
| Nhiều tệp thì làm _abstract_ (góp ý mentor 14/12: MF-4 và rà soát chỉ xử lý Excel) | xong ở Đợt 1b, 1c (`D14-6`, `D14-13`, `D14-34` → `D14-38`, `D16-G`): đọc `BM-10`, `BM-12`, `BM-13` qua lớp chung `infrastructure/spreadsheet`; PDF có lớp chữ của văn bản giao Trần đọc qua `AiServiceClient`. PDF scan và ảnh: không đọc (`D14-36`) |
| Luật API theo SOLID ghi vào `docs/rules` (`NEW-11`) | xong: `docs/rules/api-contract.md`, mục `API-ONE-JOB.1` |
| Xem làm được _ranking prompt_ không (`NEW-13`) | bỏ, `D29-18` |
| Mười một flow phụ và O-1 → O-3 ở cuối tệp | đã xử lý: xem dòng _flow phụ_ ở mục 4; tải dữ liệu cá nhân (#2) ở Đợt 6 lát J |

## 4. Đã đóng (phát hiện lượt này, chuyển xuống "Đã đóng" của BACKLOG khi Owner đồng ý)

| Mã                                                                    | Đóng bởi                                                                                                                                                            | Kiểm                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| FB-24 OTP → Redis                                                     | PR #194/#195 ⟹ `main` `2fd0c5cd9`, deploy run `48099509317`; VPS: 2 bảng cũ đã xóa, `confirmation_uses` 18 dòng                                                     | ✔ VPS                                    |
| BL-#80, #85, #86, #89, #90, #91                                       | PR #181 (R1, Task 5)                                                                                                                                                | ✔ gh                                     |
| BL-#84 (một phần)                                                     | PR #185 (nightly mutation anchors, integration chia nhóm)                                                                                                           | ✔ gh                                     |
| BUG-05 nhắc khi cấp quá SLA (D-1 nhắc lặp, D-2 không tính lại hạn cũ) | PR #134, #137 (`GRANT_SLA_REMINDER`)                                                                                                                                | ✔ code — Owner xác nhận còn muốn gì thêm |
| BUG-13 kho dùng chung (dự phòng sửa sau khóa, chuyển phòng ↔ kho)     | PR #177 (`cycle-reserve.service.ts`, `reserveEditable`)                                                                                                             | ✔ code — 2 nợ nhỏ còn lại là BL-#77, #78 |
| Bảng "flow phụ còn lại" cuối `bugsBE.txt` (03/12)                     | Đã thay bằng `SBF-REMAINING-v2`: #1, #2, #4, #7, #8 ⟹ BL-#44–#48; #3, #9, #11b, #5, #6, O-1…O-3 bỏ phạm vi ⟹ chỉ còn gỡ code BL-#54, #55; #10, #11a xong trước demo | ✔ đọc                                    |

## 5. Câu hỏi Owner phải chốt (theo thứ tự đợt)

**Đã chốt 12/12/2026:** Q-1 → Q-5 (và Q-3b) theo khuyến nghị — xem [quyết định D12-1 → D12-7](../decisions/2026-12-12/DECISIONS.md). Thứ tự 9 đợt được Owner đồng ý.

| Q    | Câu hỏi                                                                                    | Khuyến nghị điều phối                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Q-1  | Màn xem trước và lịch sử điều chuyển hiện tiền trả về thế nào?                             | Cả hai màn hiện 3 dòng: hủy Request chưa cấp · trả phần chưa dùng của quyền đã cấp · tổng; xem trước dùng đúng phép tính lúc hiệu lực |
| Q-2  | Cam kết chuyển năm: tính từ đâu, khoản chờ duyệt chi xử lý sao, có màn đối chiếu riêng?    | Tính tự động lúc mở năm mới từ cam kết năm trước đã duyệt; khoản chưa duyệt không cộng sẵn; màn đối chiếu chỉ đọc                     |
| Q-3  | Bỏ "Lâu dài": thời hạn mặc định là gì?                                                     | Mặc định tới hết năm tài chính; gói cam kết theo kỳ gói; bỏ giá trị null                                                              |
| Q-4  | Mẫu Excel dự toán cố định thế nào (tên sheet summary, ô tổng)? Lệch thì chặn hay cảnh báo? | Mẫu cố định do hệ thống phát; lệch ⟹ chặn gửi                                                                                         |
| Q-5  | Trần dự phòng kho 25 % hay 30 %?                                                           | Đổi mặc định tham số sang 30 % nếu đúng ý; không đổi code                                                                             |
| Q-6  | "Ân hạn 5 ngày" và "hạn 1 ngày": một định nghĩa chung?                                     | Cả hai là _hạn hoàn tất thu hồi, trong vòng N ngày làm việc, được thu sớm_                                                            |
| Q-7  | Người kế nhiệm được chọn từ đâu?                                                           | Nhân viên đang trong cùng phòng, trừ chính người đó                                                                                   |
| Q-8  | Luật ngày cuối/ngày hiệu lực                                                               | Cả hai ≥ hôm nay; quá khứ phải qua sửa hồ sơ có lý do                                                                                 |
| Q-9  | Giới hạn 10/tuần                                                                           | Bỏ giới hạn cứng (đặt tham số tối đa cao/tắt), giữ cảnh báo                                                                           |
| Q-10 | `dataLossOnRemoval`                                                                        | Bỏ khỏi form tạo gói, mặc định `false`; giữ cột để không đổi DB                                                                       |
| Q-11 | "Nộp tài liệu trong luồng rà soát" là rà soát nào?                                         | Owner chỉ rõ màn                                                                                                                      |
| Q-12 | Đề xuất phần mềm mới chỉ trưởng phòng?                                                     | Cần QĐ mới; khuyến nghị đồng ý (khớp thực tế)                                                                                         |
| Q-13 | Giữ "Ghi suất sử dụng theo nhà cung cấp"?                                                  | Giữ (là cách bắt chênh lệch sổ seat) nhưng đổi tên dễ hiểu                                                                            |
| Q-14 | Chặn thuê bao trộn tier?                                                                   | Chặn khác tier (một thuê bao một tier)                                                                                                |
| Q-15 | Nhắc lời mời nhà cung cấp: bỏ (BUG-04) hay làm (SD-19)?                                    | Bỏ, ghi QĐ, xóa SD-19                                                                                                                 |
| Q-16 | 366 ngày                                                                                   | Đổi chữ "tối đa 1 năm (366 ngày nếu năm nhuận)" hoặc 365                                                                              |
| Q-17 | Luồng "ngoài quy trình" nào cần ẩn?                                                        | Owner liệt kê màn/vai                                                                                                                 |
| Q-18 | Phương án T-3 số Codex                                                                     | Theo `AUDIT-TOOL-DATA.md` §7                                                                                                          |
| Q-19 | Tách API: đổi route hay chỉ tách tài liệu?                                                 | Chỉ tách tài liệu + tag OpenAPI trước buổi bảo vệ                                                                                     |
| Q-20 | Route lịch sử gọi AI                                                                       | Không mở lại                                                                                                                          |
| Q-21 | "User Classes" hay "Actor"                                                                 | Actor                                                                                                                                 |
| Q-22 | Quá hạn nộp ngân sách: Finance nộp thay?                                                   | Owner chốt nghiệp vụ                                                                                                                  |
| Q-23 | Danh sách Đ9 để sau buổi bảo vệ                                                            | Đồng ý như §3 Đ9                                                                                                                      |

## 6. Nguồn đã quét

| Nguồn                                                                                                       | Kết quả                                                                       |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `Docs/Requiments/REVIEW 3/` (xlsx 4 tab + md)                                                               | 21 task, 4 điểm lệch ghi âm/biên bản, 15 dòng thuật ngữ                       |
| `NOTE MD/bugsBE.txt` + `images/image3.png`, `image4.png`, `shared-pool-budget-gaps-2026-12-05.md`, `gói.md` | 15 việc (dòng kho dùng chung ghi hai lần)                                     |
| BE `docs/reviews/backlog/BACKLOG.md` (#1–#99)                                                               | 98 dòng: 92 mở, 6 đóng sau kiểm                                               |
| BE handoff 06, 06b, 08; `PROMPT-4-6-TASKS.md`; `packages/tool-vendor-2026-12-02/v2/`; `SBF-REMAINING-v2`    | Trạng thái Đ5, Đ6                                                             |
| Docs BRD 10.1, 10.3, 10.4; `Định nghĩa phạm vi` 7.1; `Diagrams/open-items.md`                               | 10.4 trùng BACKLOG; NEW-08, NEW-09                                            |
| `Docs/Research-AI/redesign-2026-11-21/`                                                                     | Câu còn mở chỉ ở W5/V5 (gắn BUG-02)                                           |
| `NOTE MD/QD-cho-duyet-truoc-prompt4.md`                                                                     | Đã xử lý (QĐ-114, OLD-QD-A/B); mục B-1/D-36 = FB-20                           |
| `NOTE MD/schedule.txt`, `TasksNote.txt`                                                                     | Ghi chú lịch sử 10–11/2026, việc đã làm hoặc đã thay bằng QĐ — không tính lại |
| GitHub BE: PR mở (0), issue mở (0), nightly; `Tool-SEP`, `AI-module-SEP`                                    | Không có PR treo; Tool chưa có TV-T                                           |
| `src` BE: `TODO`/`FIXME`                                                                                    | 0 dòng còn ý nghĩa                                                            |

Không quét: FE-web, Mobile (repo của team khác — chỉ ghi phần FE trong cột Người).
