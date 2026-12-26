# EGM Đợt 6 — tổng hợp

## Lát A → D — SPEC-D6 0.8, PLAN-D6 0.7 — 26/12/2026: CHƯA ĐẠT ⟹ SPEC 0.9, PLAN 0.8

Ba vai chính, Opus `medium` ([26](26-ABCD-main-0.8-opus-2026-12-26.md)): 4 Critical, 19 Required, 2 Nit. Phiên chính kiểm trên mã mọi điểm Critical và D-2, D-4, D-6, D-7, C-4, C-5, C-10, C-11.

| Điểm | Kiểm trên mã | Xử lý |
| --- | --- | --- |
| D-1 (hủy nhiều gói mà hãng vẫn gia hạn) | Đúng, và là nợ #159 | **Không làm:** Owner đã chốt ở `D25-2`. SPEC C3 ghi rõ giới hạn |
| C-1, C-2 (B trái H ở xem trước và hook) | Đúng | `D26-3` chuyển H2 xuống sau B, nên B giữ thân không có `documentIds`; H2 thêm ô và nối hook vào controller của B, tham số bắt buộc |
| C-3 (mã lỗi không tồn tại) | Đúng | `SUBSCRIPTION_LINE.PLAN_NOT_K2` |
| D-2, D-3 (VD-15b không dựng được, MUT-6 không ai bắt) | Đúng: CHECK và trigger bắt gói `K2` có hãng | Bỏ VD-15b, MUT-6b; giữ `FOR SHARE`; VD-15 thêm ca nháp |
| D-4 (nháp thiếu số ghế kẹt mãi) | Đúng | Owner chọn từ chối (`D26-1`) |
| D-6 | Đúng | Thêm: còn dòng có `otherNeed > 0` cũng là `CANCEL_NOT_ALLOWED` |
| Còn lại | Nhận theo đề xuất | Bảng mã lỗi từng route, bảng kỳ vọng cũ bị thay, FE-HANDOFF |

**Bốn vai nhẹ trên SPEC 0.9, PLAN 0.8**, kèm hai prompt, Opus `medium` ([27](27-ABCD-light-0.9-opus-2026-12-26.md)): 2 Critical, 17 Required, 13 Nit ⟹ SPEC 0.10, PLAN 0.9. Nhận hết, sửa theo đề xuất. Chọn ở hai chỗ báo cáo để mở:

| Điểm | Chọn | Vì sao |
| --- | --- | --- |
| V-5 (I4 nằm trong nhánh gộp) | Tool Đợt 5 phát hành trước khi mở PR `int/d6-dev` | Đợt 5 vốn được review và phát hành trước; không cần tách nhánh |
| V-6 (5B có hai đường vào `dev`) | 5B đi PR riêng, vào trước; không đổi tên migration của 5B | Giữ đúng PLAN-DOT-5 đã giao |

**Readiness trên SPEC 0.10, PLAN 0.9**, Codex `gpt-6.2-sol` high ([28](28-ABCD-ready-0.10-codex-sol-2026-12-26.md)): 0 Critical, 9 Required ⟹ SPEC 0.11, PLAN 0.10. Nhận cả chín. Khác đề xuất ở R-9: không bắt H2, K chờ hết A → D; thay vào đó điều phối xếp lại mốc migration theo thứ tự phát hành trước mỗi PR (luật 6, PLAN mục 1).

**Readiness lượt hai trên SPEC 0.11, PLAN 0.10**, Codex `gpt-6.2-sol` high ([29](29-ABCD-ready-0.11-codex-sol-2026-12-26.md)): 0 Critical, 7 Required, đều là chữ và danh sách test ⟹ SPEC 0.12, PLAN 0.11, PLAN-D6-E 0.7. Chép nguyên chữ thay.

**Lát A → D xong phần soát tài liệu.** Bảy chỗ sửa cuối chỉ có phiên chính đọc.

## Lát E — SPEC 0.4, PLAN 0.3 — 25/12/2026: CHƯA ĐẠT ⟹ SPEC 0.5, PLAN 0.4

Ba vai chính, Opus `medium` ([23](23-E-main-0.4-opus-2026-12-25.md)): 4 Critical, 10 Required, 3 Nit. Phiên chính kiểm trên mã D-1, D-2, C-1, I-1: đúng cả bốn.

| Điểm | Nội dung | Xử lý |
| --- | --- | --- |
| D-1 | `PROPOSED`, `DECIDED` vẫn sống trong mỗi lần ghi gia hạn; bản kiểm kê kết luận sai vì chỉ đếm dòng trên VPS | Giữ hai giá trị; hẹp hơn `D24-6`, báo Owner |
| C-1 | Bốn trong bảy lớp lỗi _không ai ném_ vẫn được tầng HTTP dựng | Giữ bốn lớp |
| D-2, I-1 | Bản đang chạy và hạ tầng test còn nêu giá trị sắp xóa | Mục 4a, làm trong E1 |
| C-2 | Thiếu một hàm, một chỉ mục, nhiều CHECK và trigger phụ thuộc kiểu cột | Bảng đối tượng viết lại |
| Còn lại | Đúng | Sửa theo đề xuất, thêm VD-E3 và bảng MUT |

**Bốn vai nhẹ trên 0.5**, Opus `medium` ([24](24-E-light-0.5-opus-2026-12-25.md)): 0 Critical, 8 Required, 3 Nit ⟹ SPEC 0.6, PLAN 0.5. Nhận hết. Khác đề xuất:

| Điểm | Kiểm | Xử lý |
| --- | --- | --- |
| Z-1 | `ticketItemReasonSchema` chỉ được `ticketItemRefusalSchema` (sắp xóa) dùng | Xóa luôn cả `TICKET_ITEM_REASONS`, không chỉ bỏ `export` |
| Phần _chưa kiểm_ (kết nối cũ) | Thử trên Postgres cục bộ: hàm plpgsql khai biến kiểu enum đã đổi, kết nối mở từ trước lỗi `cache lookup failed for type`; `CREATE OR REPLACE` nguyên văn thì hết | Thêm sáu hàm vào bảng đối tượng, VD-E2d, MUT-E2c |

**Readiness trên SPEC 0.6, PLAN 0.5**, Opus `medium` ([25](25-E-ready-0.6-opus-2026-12-25.md)): 0 Critical, 4 Required ⟹ SPEC 0.7, PLAN 0.6. Nhận cả bốn. R-2 (hàm `subscriptions_renewal_chain`) phiên chính đã chạy thử trên Postgres cục bộ: lỗi có thật. R-1: test mới đặt ở `price/`, không ở `subscription/` như đề xuất, vì thư mục đó đã đủ 25 tệp.

**Lát E xong phần soát tài liệu.** Bốn chỗ sửa cuối chỉ có phiên chính đọc.

## Lát T (Tool) — SPEC, PLAN 0.1 — 25/12/2026: CHƯA ĐẠT ⟹ bản 0.2

Ba vai chính, Opus `medium` ([20](20-T-main-0.1-opus-2026-12-25.md)): 2 Critical, 14 Required, 6 Nit. Phiên chính kiểm trên mã `fix12`: nơi gọi `maintain_usage`, nơi gọi `Ledger.record`, bộ lọc ở `claude_accounts.py` đều đúng như báo cáo. Nhận hết, sửa theo đề xuất. Đáng kể: chuyển dữ liệu cũ thành hàm riêng `seal_stores`; hook mã hóa lỗi vẫn phải ghi lượt; khi xóa phải giữ khóa `.Refresh`; ảnh chụp Codex không đọc được thì giữ nguyên văn, không bỏ.

**Bốn vai nhẹ trên 0.2**, Opus `medium` ([21](21-T-light-0.2-opus-2026-12-25.md)): 0 Critical, 7 Required, 6 Nit ⟹ bản 0.3, sửa theo đề xuất. **Không nhận** Z-2 (bỏ khóa HMAC): cách hiện tại đã đúng, đổi thì hook phải giải nhiều dòng DPAPI mỗi lần ghi.

**Readiness trên 0.3**, Opus `medium` ([22](22-T-ready-0.3-opus-2026-12-25.md)): 0 Critical, 4 Required ⟹ bản 0.4, chép nguyên chữ thay.

**Lát T xong phần soát tài liệu.** Phần đụng mã 5B của Tool phải soát lại tên hàm sau khi Đợt 5 vào `main`.

## Lát J, K, L — SPEC 0.4 — 25/12/2026: CHƯA ĐẠT ⟹ bản 0.5

Ba vai chính, Opus `medium` ([17](17-JKL-main-opus-2026-12-25.md)): 4 Critical, 24 Required, 6 Nit. Phiên chính kiểm trên mã bốn điểm Critical và C-12.

| Điểm | Kiểm trên mã | Xử lý ở 0.5 |
| --- | --- | --- |
| D-1 (J5) | Đúng: `departmentBudgetCycleList` đã có từ #265. Lỗi của điều phối: chỉ xét `GET /budget-cycles` | Owner chọn bỏ J5 (`D25-43`) |
| D-3, D-4, D-5 (J3) | Đúng: phiếu đóng là trạng thái cuối; trigger cấm đổi tệp đã gắn | Có migration; xóa cả tệp phiếu _Trùng_ (`D25-44`) |
| D-6 (#57) | Đúng: DB đòi khuyến nghị thay thế, `QĐ-131m` cũng vậy | Tạo `G2` thay trong cùng giao dịch |
| D-7 (J2) | Đúng | Ba mục dẫn (`D25-45`) |
| C-12 (#102) | Đúng: mã 2 là _không còn gì để đổi_ | Sửa VD-L1, không đổi luật mã thoát |
| Còn lại | Nhận theo đề xuất; C-5 ghi rõ là suy từ mã, coder phải đo trước khi sửa | Viết lại PLAN phần J, sửa từng mục K và L |

**Bốn vai nhẹ trên 0.5**, Opus `medium` ([18](18-JKL-light-0.5-opus-2026-12-25.md)): 2 Critical, 9 Required, 4 Nit ⟹ bản 0.6, nhận theo đề xuất. Khác đề xuất ở V-3 (#107): không chuyển seat của `NV-CEO` sang `NV-FIN2` (đang có hồ sơ nghỉ) mà sang `NV-ITOH`, vì người này chưa giữ seat, không có Request hay hồ sơ nghỉ, nên số khuyến nghị demo không đổi.

**Readiness trên 0.6**, Opus `medium` ([19](19-JKL-ready-0.6-opus-2026-12-25.md)): 1 Critical (dấu âm trong ngoặc, thử bằng chuỗi ngoài bảng), 4 Required ⟹ bản 0.7, chép nguyên chữ thay. #98 lớn hơn dự kiến: tiền seat các tháng trước của seed phải tính thật (mục L-3a), có lối dừng nếu đồ thị lệnh seed không nạp được.

**Lát J, K, L xong phần soát tài liệu.** Khi review code: đọc kỹ K 1.2 (tự thử chuỗi lạ) và L-3a.

## Lát I — SPEC, PLAN 0.4 — 25/12/2026: CHƯA ĐẠT ⟹ bản 0.5

Ba vai chính, **Opus `medium`** vì Codex hết credit ([13](13-I-main-0.4-opus-2026-12-25.md)): 4 Critical, 14 Required, 4 Nit. Phiên chính kiểm trên mã các điểm Critical và các điểm về trần gate.

| Điểm | Kiểm trên mã | Xử lý ở 0.5 |
| --- | --- | --- |
| D-1 | Đúng: `judgePurchase`, `verifyStock` tính cả gói | Owner chọn xét theo từng workspace (`D25-40`); VD-I1d, I1e |
| D-2, D-3 | Đúng: chép điều kiện `closedOn: null` làm mất workspace có kỳ sau ghi trước | Workspace hiệu lực; điều kiện phục vụ theo dòng; VD-I3g → I3i |
| D-4, D-5 | Đúng: `getItAdminInChargeOfDepartment` không xét tài khoản bị khóa | Phạm vi ghi riêng, thứ tự kiểm rõ ràng |
| D-6, D-7, C-1 → C-7, I-1 → I-8 | Đúng | Sửa theo đề xuất. C-6: bỏ vế _màn chọn seat_ vì chưa có API nào cho màn đó |

**Bốn vai nhẹ trên 0.5**, Opus `medium` ([15](15-I-light-0.5-opus-2026-12-25.md)): 0 Critical, 9 Required, 7 Nit ⟹ bản 0.6, sửa theo đề xuất. Đáng kể: tác vụ chưa gắn thuê bao, thuê bao đã quyết hủy (Z-1); kỳ đã hết mà còn người giữ seat (V-1); lời nhắc nguồn cũ nêu tên workspace (V-2, V-3); câu về gửi lại ngày đã xóa sai sau 5B (H-3).

**Readiness trên 0.6**, Opus `medium` ([16](16-I-ready-0.6-opus-2026-12-25.md)): 0 Critical, 5 Required, đều đúng ⟹ bản 0.7, chép nguyên chữ thay: vị trí tệp để không vướng gate, tác vụ nằm ở kỳ trước vẫn được đếm khi mua thêm, một test cũ bị sót, lời nhắc cho workspace chỉ còn bản nhập cũ.

**Lát I xong phần soát tài liệu.** Soát lại số tệp, số tham số trên `dev` sau khi 5B, G, F, H vào.

## Lát H — SPEC 0.5, PLAN 0.6 — 25/12/2026: CHƯA ĐẠT ⟹ bản 0.6

Ba vai chính, Codex `gpt-6.3-astra` high ([08](08-H-main-0.5-codex-astra-2026-12-25.md)): 19 phát hiện (6 Critical). Phiên chính kiểm trên mã; bản 0.5 là phần phiên chính tự sửa trước khi soát (hạn nộp, người thấy lô).

| Điểm | Kiểm trên mã | Xử lý ở 0.6 |
| --- | --- | --- |
| D-01, D-02, C-01, C-09 (H2) | Đúng. SPEC cũ chưa có đường nào đưa tên từ AI tới lúc nộp, và sót trần cờ thứ hai | BE tự tra theo tệp, chốt lúc nộp, cột mới, một hằng cho cả hai trần |
| D-03 (H3) | Đúng là mâu thuẫn, nhưng **chọn cách khác** đề xuất: xem trước đang ném lỗi khi ứng dụng đã nghỉ, nên gói không còn cung cấp cũng trả 409 như vậy | Bỏ câu `canSubmit = false` |
| C-02 (H3) | Đúng: gửi lại không qua `assess` | Thêm phép chặn, VD-H3e |
| C-03 (H3) | Đúng. Chọn theo khuôn sẵn có của phiếu: 422, thêm một lý do | VD-H3d |
| C-04, C-05, C-06, D-05 (H4) | Đúng | Hai migration, quyền đọc, 201, kiểm số tệp |
| D-04 (H1) | Đúng | Mở lại tác vụ, VD-H1g |
| C-11 (#19) | Đúng | Dùng chung phép tính với xem trước, VD-H5 |
| C-07, C-08, C-10, I-01 → I-05 | Đúng | Sửa theo đề xuất |

**Bốn vai nhẹ trên 0.6**, Codex `gpt-6.2-sol` high ([10](10-H-light-0.6-codex-sol-2026-12-25.md)) ⟹ bản 0.7.

| Điểm | Kiểm | Xử lý ở 0.7 |
| --- | --- | --- |
| V-1 Critical | Đúng, và **ngược** với C-02 của báo cáo 08. `QĐ-129f` ghi _Quyền/Request `K1` năm đã có chạy tiếp như lịch sử_ | Bỏ phép chặn ở đường gửi lại; VD-H3e đổi thành khóa hành vi cũ |
| Z-1 Critical | Đúng | Gọi `attachRequiredEvidence` |
| Các điểm Required | Đúng | Sửa theo đề xuất; thêm VD-H2f, H2g, H4d, H5b |

**Readiness trên 0.7** ([12](12-H-ready-0.7-opus-2026-12-25.md)): Codex hết credit giữa lượt nên **Opus `medium`** làm thay (`D25-24`). 0 Critical, 3 Required, đều đúng trên mã ⟹ bản 0.8: nối hook qua controller, bỏ vòng phụ thuộc giữa hai dịch vụ, VD-H4c nêu đích danh loại chứng từ. Thêm VD-H3f cho ca người soát ghi chú.

**Lát H xong phần soát tài liệu.** Các chỗ sửa ở 0.8 chép nguyên chữ thay của báo cáo.

## Lát F — SPEC, PLAN 0.4 — 25/12/2026: CHƯA ĐẠT ⟹ bản 0.5

Ba vai chính, Codex `gpt-6.3-astra` high ([05](05-F-main-0.4-codex-astra-2026-12-25.md)): 31 phát hiện (15 Critical). Phiên chính kiểm trên mã.

| Điểm | Kiểm trên mã | Xử lý ở 0.5 |
| --- | --- | --- |
| D-01 → D-04, C-01 → C-03, I-02, I-03 (F14) | Đúng. Ba trigger cấm sửa số đã duyệt, số cam kết và phần từng tháng; ngày kết thúc quyền đã có sẵn trên quyền | Viết lại: một công thức, bảng chỉ ghi thêm, phép tăng có cột riêng và guard, thứ tự khóa |
| D-05, I-01, I-04, I-07 (F9) | Đúng. Thêm: ca đáng kể nhất là **điều chuyển 01/01**, phòng cũ giữ thừa cả năm | Một listener chung, số tuyệt đối trong VD |
| C-04 (F3) | Đúng, là lỗi thứ hai của cùng nợ #1 | Kỳ cũ vẫn trong danh sách |
| C-05, I-06 (F5b) | Đúng một phần: mã đã lọc phòng theo năm; phòng đã ngừng không tạo khác biệt nhìn thấy được | Bỏ phần này khỏi F5 |
| D-07 (F7) | Đúng: kho không có số dự báo nào. Thêm: bỏ tháng đang chạy thì tháng đó không nằm ở đâu | Trường riêng, gồm tháng đang chạy; VD-F7 đổi 1.000.000 thành 1.500.000 |
| D-06, C-08 (F2) | Đúng | Tính theo từng quyền |
| C-06 (F10), C-09 → C-13, I-05, I-08 → I-10 | Đúng | Sửa theo đề xuất |
| C-07 (F1) | Đúng | Giữ luật giá đã ghi; đọc giá ở `SeatMonthSeatFactsService` |

**Bốn vai nhẹ trên 0.5**, Codex `gpt-6.2-sol` high ([06](06-F-light-0.5-codex-sol-2026-12-25.md)) ⟹ bản 0.6.

| Điểm | Kiểm trên mã | Xử lý ở 0.6 |
| --- | --- | --- |
| V-01, V-02, V-03, V-04 (F14) | Đúng cả bốn. Chung một gốc: 0.5 giữ thiếu ở 01/01 rồi mới tăng cam kết sau | **Bỏ phép tăng.** Seat chưa cấp tới 01/01 thì lượt quét giữ luôn đủ số tháng đã duyệt; không còn cam kết nào phải sửa, không cần đối soát từng người hay guard mới |
| Bảng `request_late_grant_carries` | Không cần: ngày hoàn tất cấp có sẵn ở `license_assignments.granted_on`, ngày cuối ở `expected_end_date` | Số năm sau là số **tính ra**; F14 không còn migration |
| Z-01 | Đúng: thiếu hai nơi đọc | Một phép tính dùng chung cho năm nơi |
| Z-02 | Đúng | `lateGrantCarries` tính riêng, không qua `rowsOf` |
| H-01 | Đúng: `amountMonths` của nhóm là số tháng của người dài nhất | Lấy hai dòng tiền của đúng người, VD-F14h |
| H-02, H-03 | Đúng | Ghi rõ ngày hoàn tất, ngày cuối đã ghi ở từng VD; luật _chỉ tăng_ |
| Z-03, H-04, H-05, S-01, S-02, S-04 | Đúng | Sửa theo đề xuất |
| S-03 (F10) | Đúng: bảng không lưu vai lúc quyết | Sửa hàng cũ theo dòng audit |

Tự phát hiện khi viết 0.6: số năm sau trống không có nghĩa là không giữ gì. Lượt 01/01 tính lại theo ngày kết thúc và giá ngày đó, nên Request 2 tháng cấp 10/12 đang được giữ 2 tháng của năm sau thay vì 1 (VD-F14e).

**Readiness trên 0.6**, Codex `gpt-6.2-sol` high ([07](07-F-ready-0.6-codex-sol-2026-12-25.md)): 5 Critical, 4 Required ⟹ bản 0.7. Phép tính của mọi VD-F14 được tính tay lại và khớp.

| Điểm | Kiểm trên mã | Xử lý ở 0.7 |
| --- | --- | --- |
| R-1 | Đúng nhưng **hạ mức**: phải có người đổi hợp đồng đúng giữa lượt quét và lúc cấp. Mọi số đã duyệt đều có tính chất này | Ghi rõ mốc và cách xử lý chênh |
| R-2 | Đúng một phần. Thu hồi B trả nhầm tháng của A là lỗi do F14 tạo ra. Rút người sau 01/01 mà không trả phần năm sau là lỗi có sẵn, F14 làm to thêm. Thực chi trừ chung trong nhóm **không nhận**: cùng một cam kết, cùng một phòng, tổng không đổi | Giới hạn theo tháng của từng người, VD-F14o, F14p |
| R-3 | Đúng | Đếm tháng lấy số nhỏ hơn; một người thiếu căn cứ thì cả Request theo cách cũ |
| R-4 | Đúng, **không phải lỗi**: lượt chốt tháng 12 và dọn năm cũ đang có sẽ trả | Ghi rõ, thêm kiểm vào VD-F14c |
| R-5 | Nhận Cost Center và nhánh nhóm của tháng ranh giới. **Không nhận** phần đuôi chuỗi: bản ghi nối tiếp chỉ sinh khi gia hạn, luôn cùng người | Sửa hai điểm; màn kiểm ngân sách ghi rõ là số lúc duyệt |
| R-6 → R-9 | Đúng | Sửa theo đề xuất; bỏ luôn việc loại trừ đổi gói tại chỗ vì không cần |

**Readiness lượt hai trên 0.7**, Codex `gpt-6.2-sol` high ([09](09-F-ready-0.7-codex-sol-2026-12-25.md)): 4 Critical, 5 Required, đều ở F14 và VD-F9e ⟹ bản 0.8. Các số của VD-F9, F9c, F14m → F14o được tính lại và khớp.

| Điểm | Kiểm trên mã | Xử lý ở 0.8 |
| --- | --- | --- |
| R-10 | Đúng, do vế `max(L, …)` | Bỏ vế này; VD-F14s |
| R-11, R-15 | Đúng, hiếm. Nhưng gốc là phần đã giữ của từng người không được ghi ở đâu | Bảng chỉ ghi thêm `year_start_seat_holds`, ghi cùng lúc tạo cam kết; VD-F14r, F14t |
| R-12, R-13, R-14, R-16, R-17 | Đúng | Sửa theo đề xuất |
| R-18 | Đúng là câu chữ sai; **không sửa mã** | SPEC ghi đúng hành vi hiện có |

**Readiness lượt ba trên 0.8**, Codex `gpt-6.2-sol` high ([11](11-F-ready-0.8-codex-sol-2026-12-25.md)): 4 Critical, 3 Required, đều trong phần đổi của 0.8 ⟹ bản 0.9. Cả bảy điểm đúng trên mã và được sửa theo đề xuất: không âm, khóa ngoại gây vòng chờ, một tập tháng, đọc sau khi khóa, bỏ năm đã trả hết, người hưởng của quyền cấp thay, thứ tự hai nguồn của `lateGrantCarries`.

**Bản 0.10** thêm `K1` trả tháng theo `D25-41`. Vì là phạm vi mới, chạy thêm **một** lượt xác nhận cho riêng phần đổi của 0.9 và 0.10, do Opus `medium` làm ([14](14-F-ready-0.10-opus-2026-12-25.md)): phần `K2` đóng hết R-19 → R-25; phần `K1` còn 1 Critical, 3 Required, đều đúng ⟹ bản 0.11. Phiên chính tính tay lại VD-F14w → F14z3 sau khi sửa định nghĩa `N`: khớp.

**Lát F xong phần soát tài liệu ở 0.11.** Không chạy thêm lượt nào. F14 là phần rủi ro nhất của lát: khi review code phải đọc kỹ F14, chạy VD-F14c, F14o → F14v và các đột biến MUT-F14*.

## Lát G — SPEC, PLAN 0.5 — 25/12/2026: CHƯA ĐẠT ⟹ bản 0.6

Ba vai chính, Codex `gpt-6.3-astra` high ([02](02-G-main-0.5-codex-astra-2026-12-25.md)): 32 phát hiện (12 Critical, 19 Required, 1 Nit). Phiên chính mở mã, nhận 31; **D-05 nhận một phần**.

| Điểm | Kiểm trên mã | Xử lý ở 0.6 |
| --- | --- | --- |
| D-01 | Đúng. `listAdjustmentSubjectIds` lọc `FIXED`, `pointOf` trả `MEMBER_COUNTED` ⟹ thuê bao theo thành viên không bao giờ có quyền mang sang sớm | Bỏ nhánh `MEMBERS` của G3, VD-G5i thành ca hồi quy |
| D-02 | Đúng. Trigger cấm hủy quyền đã có `valid_until` | Quyền như vậy ở lại kỳ cũ như nay; ca 8 của VD-G7c |
| D-03 | Đúng. Hai lượt nhắc dùng hai tiêu chí | Hỏi `personnel` qua điểm mở rộng; ba luật xét theo thứ tự |
| D-04 | Đúng. Quyền kết thúc do đổi gói cũng lọt | Bốn điều kiện, VD-G8f |
| D-05 | Một phần. Kỳ cũ đóng bằng `closed_on`, không ghi bút toán giảm, và `takeBack` đã chạy như vậy khi hủy cấp ⟹ ca thường an toàn. Rủi ro chỉ khi có bút toán sau ngày hết | VD-G5f thêm hai ca trên đúng dòng vừa mở lại; bị từ chối ⟹ GAP |
| D-06 | Đúng. `A` và `S` đang bị đếm thành hai quyền chưa thu xong | Một chuỗi là một quyền, một điều kiện SQL chung |
| D-07, C-07, I-05 | Đúng. Hôm nay không có thông báo nào nói mở lại tài khoản công ty | Mã thông báo mới, VD-G3c |
| D-08 | Đúng | Quyền bắt đầu từ ngày đầu kỳ kế mà đang thu hồi ⟹ chặn tự gia hạn như nay |
| C-01, C-02 | Đúng. `recordAccessCut` dùng chung tham số; `takeBack` trả `true` cả khi không mở lại được | Đường riêng cho cắt truy cập; đọc lại sau mỗi `takeBack` |
| C-03 | Đúng. Lỗi hiện có không mang mã nào và nằm trong `catalog` | Hỏi `findLive` trước khi chèn, lỗi công khai mới |
| I-04 | Đúng. Ba kỳ vọng của gói khẩn cấp trái `D24-22` | Bảng _kỳ vọng cũ bị thay_ |
| Còn lại | Đúng | Sửa theo đề xuất |

**Bốn vai nhẹ trên 0.6**, Codex `gpt-6.2-sol` high ([03](03-G-light-0.6-codex-sol-2026-12-25.md)): 3 Critical, 10 Required, 1 Nit ⟹ bản 0.7.

| Điểm | Kiểm trên mã | Xử lý |
| --- | --- | --- |
| Z-01 Critical | **Không nhận mức.** Quyền đã hết, không ai nối tiếp, IT xác nhận đã gỡ: trả tiền từ ngày hết là đúng, dù quyền hết vì lý do gì. Nhưng điều kiện _nối tiếp_ thiếu đường đổi gói tại chỗ | Thêm `switch_source_assignment_id`, VD-G8f (e) |
| Z-02 Critical | Đúng. `pageLate` chỉ lấy hồ sơ đã quá hạn | Hỏi _hôm nay hồ sơ có nhắc không_, VD-G6d |
| V-01 Critical | Đúng | Chỉ bỏ lại quyền **không** có tác vụ loại khác, VD-G8d ca hai |
| V-02 | Đúng, cực hiếm: hai người cùng lúc gia hạn hai thuê bao trùng nhau hai gói | Không thêm khóa: 503 rồi gọi lại ra 409; VD-G7e ghi rõ |
| H-02 | Nhận, trừ `FAILED`: tác vụ lỗi là việc còn dở, vẫn tính là đã bắt đầu | Bộ trạng thái ghi rõ ở G1d |
| Còn lại | Đúng | Sửa theo đề xuất |

**Readiness trên 0.7**, Codex `gpt-6.2-sol` high ([04](04-G-ready-0.7-codex-sol-2026-12-25.md)): 2 Critical, 9 Required ⟹ bản 0.8.

| Điểm | Kiểm trên mã | Xử lý |
| --- | --- | --- |
| R-1 Critical | Ca ba của VD-G5f bị Postgres từ chối là đúng, nhưng **dữ kiện đó không thể tồn tại**: dòng còn mở thì trigger sức chứa của sổ từ chối giảm seat, dòng đã đóng thì `seat_changes_effective_on_in_service` từ chối | Bỏ ca ba, ghi lý do. `takeBack` giữ nguyên |
| R-2 Critical | Nửa đầu đúng: tác vụ thu hồi đã rút hết lý do lọt qua hai cờ mới. Nửa sau không nhận: quyền bị `carriedPast` loại thì nằm lại kỳ cũ như hiện nay | Giữ `hasOpenTask` làm phép chặn, VD-G8d ca ba |
| R-3 → R-8, R-10, R-11 | Đúng, phần lớn là dữ kiện VD chưa đủ để dựng | Sửa dữ kiện, danh sách test cũ, cách dựng vòng chờ |
| R-9 | Đúng: K1 báo muộn một ngày | `PLAIN` giữ công thức cũ |

**Lát G xong phần soát tài liệu.** Các chỗ sửa ở 0.8 chỉ có phiên chính đọc. Soát lại tên hàm trên `dev` sau khi máy chủ 5B vào.

## Lát G (thu hồi) — SPEC, PLAN 0.2 — 24/12/2026: CHƯA ĐẠT

Ba vai chính đã chạy ([01](01-G-main-astra-2026-12-24.md)). Bốn vai nhẹ **chưa chạy**: chờ bản 0.3, vì bản 0.2 phải viết lại nhiều.

Phiên chính đã mở mã và xác nhận năm điểm nặng:

| Mã | Lỗi của SPEC / PLAN | Kiểm trên mã |
| --- | --- | --- |
| C-01 | VD-G4 trên mã cũ ra **422** `OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE`, SPEC ghi 409; coder sẽ dừng nhầm | Đúng: `offboarding.http-errors.ts` dòng 36 là `UNPROCESSABLE_ENTITY` |
| D-01 | Khóa hộp thư do hệ thống ghi **không** xét mốc chặn, nên có thể ghi ngay trong ngày làm việc cuối | Đúng: `systemMailboxLockDue` chỉ xét bốn điều kiện, không có mốc chặn |
| D-02 | Hủy hồ sơ nghỉ ngay trong ngày cuối thì bỏ qua việc rút thu hồi đã mở | Đúng: `settleBlock` chỉ gọi `withdrawRevocations` khi `inForce` |
| D-08 | Thuê bao đếm theo thành viên: sổ seat giảm theo dòng của quyền trên tác vụ, sai dòng khi tác vụ nằm ở quyền kỳ sau | Đúng: `recordMemberReduction` lấy `task.assignment.subscriptionId` |
| D-10 | `D24-23`: quyền đã hết cùng kỳ cũ thì IT **không hoàn tất được** tác vụ còn mở | Đúng: `AssignmentEndService.end` ném lỗi khi `validUntil` đã có |

**Bản 0.3 đã viết** (24/12), xử lý D-01 → D-12, C-01 → C-10, I-01 → I-11; G1d đã chốt ở `D24-39` (bản 0.4). Đọc thêm trên mã khi viết: `AssignmentCarryRepo`, `AssignmentEndService`, `RevocationCompletionService`, `OffboardingCancelTakeBack`, `renewalCarryChainsOf`, `continueInto`. Chưa chạy test nào. **Chưa EGM lại**, theo lời Owner. Việc đã nêu cho bản 0.3:

1. Viết lại G1 (hộp thư, hủy hồ sơ, dời ngày cuối) và G2 (chỉ đi qua cạnh gia hạn, dùng `renewalCarryChainsOf` của gói khẩn cấp).
2. G3: tách chuỗi được sửa khỏi chuỗi tra tiền; kiểm từng câu ghi qua trigger trên Postgres thật; hai loại thuê bao; cách ghép vào luồng hoàn tất mà không quá 8 tham số.
3. Phần 2: một công thức ngày mang sang cho cả ba nơi. Phần 3: đường hoàn tất tác vụ trên quyền đã hết; bảng lệnh được thử lại.
4. Viết trên `dev` **sau khi** gói khẩn cấp vào: ba tệp chính của G2, G3 bị gói đó viết lại, và nhánh đã lên `baef82c1a`.
