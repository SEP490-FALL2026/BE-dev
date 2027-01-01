# Review phần Bảo, lượt sửa R1 Đợt 6 (reviewer Opus, 30/12/2026)

SHA soi: `int/d6-dev` `698f2c6c0502b0c51eb4298876e36aba7e5d081b`, `int/d6` `e0a3368d0a20276954b8f552d0a8de3721586752`. Mọi tệp:dòng dưới đây ở `e0a3368d0`.

## Checklist 16 dòng

| # | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Đọc `code-review-and-quality` (gần hết, bỏ đoạn cuối về dependency), `doubt-driven-development` (gần hết), `security-and-hardening` (phần đầu, tới ba tầng ranh giới), `verification-before-completion` (80 dòng đầu, lệnh in bị cắt) |
| 2 | [x] | Đợt 1 `af4d96d4d..698f2c6c0` 44 tệp; đợt 2 `b0a09e3a7..8f110de3e` 24 tệp; `e0a3368d0` 1 tệp |
| 3 | [x] | Đọc hết diff `src/` cả hai đợt, không có `prisma/`; phần gộp bằng `--remerge-diff` (mục "Phần gộp") |
| 4 | [x] | Mục "Kỳ vọng cũ bị đổi" |
| 5 | [x] | Bảng VD, mục GAP |
| 6 | [x] một phần | Ranh giới module và chỗ đặt hàm chung đọc trên diff. Thứ tự khóa tiền, thu hồi: chat chính |
| 7 | [-] | Không có migration |
| 8 | [x] | `openapi.json` 528 operation, trước và sau hai lần gộp không đổi; chỉ đổi một câu mô tả 409. Listener `year-start-catch-up` đăng ký ở `onModuleInit` |
| 9 | [x] một phần | Chặn thôi vai chạy sau phép kiểm người giữ (`NOT_HOLDER` trả trước), không lộ thêm gì. Phần còn lại: chat chính |
| 10 | [x] | 28 lượt đột biến, bảng dưới |
| 11 | [x] chỉ đọc | `e0a3368d0`: CI 52713959741, nightly 52731164022, đều success, có `mutation` và `seed-rerun` PASS. `698f2c6c0`: CI 52713289676, nightly 52731169002, đều success |
| 12 | [x] | Báo cáo này là phần phản biện của subagent |
| 13 | [x] | `git show`, `git grep` đúng SHA. Không dùng Graphify |
| 14 | [x] | Tệp này |
| 15 | [x] | Mục "Phần chưa làm" |
| 16 | [-] | Chat chính, sau khi gộp |

## Kết luận từng phần

| Phần | Kết luận |
| --- | --- |
| Việc 1, 2, 3, 4 | Số ra đúng bảng VD-S; test chứng minh thật. Mã tiền, khóa, thu hồi chờ chat chính chốt |
| Việc 5a | Đúng `D30-1`. VD-S5c bị đổi kỳ vọng từ 201 sang 422, Owner cần chốt (GAP-B2) |
| Việc 5b | **Chưa đạt**: lỗi R2, thiếu test R3 |
| Việc 5c | Đạt. Cả năm đột biến "từng sống" nay đỏ đúng ca |
| Việc 5d | **Chưa đạt**: test không chứng minh điều nó nói, lỗi R4 |
| Việc 5e | Đạt, hai mã yếu hơn SPEC (VD-F4b, VD-21) |
| Việc 6 | VD-20b, 20c, 20d đúng. Nhánh vừa viết lại thiếu một ca, R5 |
| Việc 7 | **Chưa đạt**: `pol-mf4` chép khi đã có tin bảo khoan, R1. Xóa `FLOWS-V4-REPORT.md` và chú thích `case B` trong `src/` xong |
| `FE-HANDOFF` | Không mất dòng nào. Khoảng 40 dòng "đổi" chỉ là căn lại bảng: so sau khi chuẩn hóa khoảng trắng thì chỉ thêm 1 dòng, sửa 1 dòng |

## Lỗi

Không có Critical.

### R1. Required. Chính sách ngân sách `POL-MF4` đưa luật cũ và chữ "chưa code" vào ứng dụng
- **Kịch bản:** hệ thống cài mới, trưởng phòng Hà đọc `POL-MF4` để nộp ngân sách. Hà thấy "`BM-10` = ≥ 1 file" và "thấp hơn cam kết chạy sang ⟹ cờ đỏ, không chặn". Máy chủ thực tế chỉ nhận đúng một tệp mẫu và **chặn** khi thiếu.
- **Ở đâu:** `src/modules/policies/initial/pol-mf4.types.ts`, mục _Quy định_ khoản 3, 4 và checklist `4.7-04` (dòng 60-61).
- **Trái:** `QĐ-142a` (đúng một tệp mẫu), `QĐ-142b` (thiếu thì chặn ở bước tạo, sửa, gửi), `QĐ-142c` (gửi phiên bản bắt buộc có `BM-12`). Bản này cũng không nhắc ngưỡng 10 %/30 % của `QĐ-142e` và `BM-10` kèm giải trình quý của `QĐ-142g`.
- **Thêm mới trong đợt này:** ba chỗ ghi _chưa code — Đợt 6_ (`QĐ-155a`, `155c`, `155d`), trong khi F14, F12, F5 đã có mã. Trước đợt này `pol-mf4` có 0 chỗ. Tổng các tệp chính sách nay là 15.
- **Quy trình:** `TIN-GUI-BAO-VIEC-7.md` bảo khoan chép. Không rõ Bảo đã nhận tin chưa. `PROGRESS-D6-D.md` ghi "nội dung đối chiếu khớp" mà không nêu nguồn sai.
- **Đã chứng minh:** so tự động từng đoạn của tám tệp với bản nguồn hiện tại: khớp hết, nên lỗi nằm ở nguồn.
- **Sửa:** sửa nguồn `Docs/Decisions/Bộ chính sách khởi tạo.md` trước, bỏ mọi chữ _chưa code — Đợt 6_, rồi chép lại sáu tệp một lần. Không cần hoàn tác riêng: bản cũ của `pol-mf4` cũng sai.

### R2. Required. `lateGrantCarries` sau 01/01 vẫn hiện người không còn được giữ tiền
`D30-4`: chỉ gồm người **còn đang được giữ tiền**. Mã chỉ bỏ người có tác vụ thu hồi hoàn tất và dòng `CANCELLED`, `WITHDRAWN` (`settled-next-year.repo.ts:97`, `year-start-carried-over.service.ts:130`).

1. **Cấp thất bại trong Request nhóm (đã chứng minh).** Lan và Minh, 3 tháng, 300.000 đ/tháng, duyệt 01/11, tới 01/01 chưa cấp. Ngày 05/01 IT đóng tác vụ của Lan là không cấp được. Cam kết 2027 giảm đúng từ 1.800.000 xuống 900.000 đ, dòng của Lan là `FAILED`. Finance vẫn thấy dòng của Lan: 2 tháng, 600.000 đ.
2. **Điều chuyển sau 01/01 (đã chứng minh).** Lan cấp 10/12, giữ tháng 1 và 2. Ngày 15/01 Lan chuyển phòng; phòng cũ được trả 464.516 đ, còn giữ 135.484 đ như ca thu hồi cùng ngày. Dòng 300.000 đ của Lan vẫn hiện ở phòng cũ. Prompt chỉ nêu tên hai loại (thu hồi, hủy phần), nên đây cũng là chỗ đọc được hai nghĩa mà coder không ghi GAP.
3. **Đổi gói tại chỗ sau 01/01 (chưa chứng minh).** Đọc mã: luồng này không có tác vụ thu hồi, nên khả năng cao gặp cùng lỗi.

Request của **một** người bị hủy trọn thì không lỗi: đã chạy, dòng biến mất vì cam kết không còn giữ.
- **Phép thử:** `bao/rvtmp-carries.integration-spec.ts`; log `logs/probe-carries.log`, `logs/probe-carries-2.log`.
- **Sửa:** chỉ giữ dòng ở trạng thái `APPROVED`, `EXECUTING`, `COMPLETED`, rồi bỏ người có thu hồi, điều chuyển hoặc đổi gói đã trả tiền trên cam kết năm mới. Kèm test cho từng loại.

### R3. Required. Nửa _đã bị hủy phần_ và ca quyền đã mang sang của `D30-4` không có test
- Bỏ hẳn điều kiện `cancelledLine`: test vẫn xanh (M2).
- Bỏ phần đi theo chuỗi trong `revokedGrantBeneficiaries`: test vẫn xanh (M3). Đây đúng là ca của Lan ở VD-S1c: quyền gốc bị thay do gia hạn trễ, thu hồi trên quyền nối.
- Hành vi hiện tại của cả hai **đúng**, tôi đã chạy (P1g, `rvtmp-late`).
- **Sửa:** thêm hai ca đó vào test. Có thể lấy thẳng từ hai tệp phép thử trên.

### R4. Required. Test GAP-B1 không chứng minh giới hạn 60 ngày
- `subscription-renewal-sweep.integration-spec.ts`, ca `GAP-B1`: thuê bao trong test **không có ai giữ seat**. Lượt quét vốn không tự gia hạn thuê bao trống, trễ bao lâu cũng vậy.
- **Đã chứng minh:** nới 60 thành 365 ngày, test vẫn xanh (N2). Thuê bao trống trễ 40 ngày cũng không có kỳ mới.
- **Số thật, có một người giữ seat, kỳ hết 31/05:** quét ngày 10/07 hoặc 30/07 (trễ 40, 60 ngày) thì hai lượt quét là tới kỳ tháng 7, không trùng, không hở. Quét ngày 31/07 (61 ngày) hoặc 01/09 thì năm lượt vẫn không có kỳ mới. Log `logs/probe-b1b.log`.
- **Sửa:** cho thuê bao một người giữ seat; thêm ca trong 60 ngày nêu rõ _hai lượt_, và ca ngoài hạn theo lựa chọn của Owner ở GAP-B1.

### R5. Required. Nhánh hủy trễ hạn nhiều dòng vừa viết lại, chưa có test
- `renewal-record.service.ts`, `checkLineProposal`: sau hạn chót, mã kiểm mức sàn trước rồi mới kiểm điều kiện hủy. Bỏ hẳn phép kiểm điều kiện hủy ở nhánh này, cả 23 ca của `emergency-seat-cancel` vẫn xanh (M1).
- **Hậu quả nếu sau này ai làm hỏng:** thuê bao Claude hai dòng, 0 seat ở hạn chót 24/12, Lan nhận seat ngày 26/12; IT hủy ngày 27/12 sẽ được chấp nhận dù Lan đang dùng.
- Mã hiện tại **đúng**: đã chạy, trả 409 `CANCEL_NOT_ALLOWED`, `lines` nêu đúng dòng, `need` 1. Ca này bắt được đột biến (N5).
- **Sửa:** thêm ca đó; có sẵn ở `bao/rvtmp-emg.integration-spec.ts`, tên `RV-LATE`.

### Optional
- **O1.** `docs/guides/quy-trinh-code-ai.md` còn chữ cũ: `SONNET-PROMPT.md`, "code Gemini luôn qua bước này", "chuyển về làn nghiệp vụ", "làn `biz`". NEW-05 sinh ra vì hướng dẫn còn ghi Sonnet, Gemini. Câu "merge vào nhánh gộp chỉ Owner" cũng khác cách Bảo đang được giao.
- **O2.** `FE-HANDOFF.md`, dòng `ROLE_RIGHT_ENDED`: khuyên người thôi vai "có thể gửi Request cấp mới". Khi quyền theo vai chưa thu xong, luật chống trùng gói (`GH-1`, `QĐ-103c`) chặn Request đó. Nên ghi thêm _sau khi thu hồi xong_, và nêu người còn vai nhận 422 `REQUEST_PARTY.INELIGIBLE`. Đọc mã và QĐ, chưa chạy.
- **O3.** VD-21: SPEC đòi thông điệp chỉ sang route hủy; test chỉ kiểm 422 `VALIDATION_ERROR`.

### Nit
- Tên khối test `beneficiary?s` ở `year-start-commitments-releases` bị hỏng ký tự; chú thích ở `catalog.api.ts` lẫn tiếng Việt trong câu tiếng Anh.

## Từng việc, từng mã

_Đúng_ = đã đọc nội dung ca; dữ kiện, hành động, con số khớp dòng SPEC.

| Mã | Test | Có chứng minh thật không |
| --- | --- | --- |
| VD-S1a, S1b, S1c, S1d | `year-start-late-subscription-renewal` | Đúng. Request và quyền chèn thẳng vào DB, gia hạn và thu hồi đi qua API |
| VD-S2, VD-F9 | `revocation-future-carry` | Đúng, đủ hai thứ tự, 3.226 đ. Giờ hoàn tất được lùi bằng SQL |
| VD-F9b | như trên | Đúng: hoàn tất giữa lượt quét, gọi lại listener, một dòng trả 1.196.774 đ đúng `reference` |
| VD-S3, VD-F14p | `year-start-commitments-releases` | Đúng cả bốn lượt: 1.500.000 và 900.000 đ, xem trước bằng trả thật |
| VD-S4 | `shared-pool-line-identity` | Đúng: 3.500.000 đ |
| VD-S5a | `renewal-request` | Đúng: 409, lý do, không ghi gì. Chỉ có một đường gọi phép kiểm này |
| VD-S5b | như trên | Đúng số, nhưng dữ liệu dựng bằng cách tắt trigger. Theo luật hiện hành không tạo được Request như vậy qua API |
| VD-S5c | `role-right` | **Kỳ vọng đã đổi**: 422 thay vì 201, xem GAP-B2 |
| VD-S5d | `year-start-commitments-kept` | Đúng cho ca thu hồi; thiếu ca khác, R2 và R3 |
| VD-F9c, VD-F9d | như trên | Đúng: 1.196.774 đ; phòng cũ 0 đ |
| VD-F9e | `year-start-in-place-switch` | Đúng, hai kết nối thật, một lần khóa cho ba Request |
| VD-F14d, F14o, F14t | `year-start-commitments-kept` | Đúng: 900.000; trả 164.516; F14t rỗng cả hai lần |
| VD-F14e, F14l, F14m, F14u | như trên | Đúng: 300.000; không có; 900.000; 900.000 |
| VD-F14f, F14n | như trên | Đúng: còn 561.290 và 261.290 |
| VD-F14g | như trên | Đúng. Có thêm phép kiểm trực tiếp bộ tính, vì chỉ nhìn cam kết thì không phân biệt được |
| VD-F14i, F14s | như trên | Đúng, gồm 300.000 đ ngày 20/12 |
| VD-F14r | như trên | Đúng: chỉ trả tháng 1, 203.226 đ |
| VD-F14z, F14z2, F14z3 | như trên | Đúng: 693.548 và 806.452; không có; 1.000.000 |
| VD-F14h, F14q | `settled-next-year.service.spec` | Đúng, unit như SPEC |
| VD-F14k | `renewal-boundary-month` | Đúng: tháng 2 và tháng 3 |
| VD-F14v | `year-start-commitments-releases` | Đúng, hai kết nối khác `pid`; điểm đồng bộ đặt ngay trước lệnh khóa |
| VD-G5g | `revocation-future-carry` | Đúng |
| VD-F4b | `budget-commitments.http-spec` | **Yếu hơn SPEC**: kiểm tham số chuyển xuống, không có dữ liệu nên không thấy "đúng một dòng" |
| VD-F10 | `budget-pool-transfer` | Đúng: `FINANCE` |
| VD-G8c | `renewal-with-open-revocation` | Đúng: 200, số chưa thu 1 về 0, hồ sơ đóng, audit 01/01, trả 310.000 đ |
| VD-9b, VD-12c, VD-14c, VD-23, VD-28 | như PROGRESS | Đúng |
| VD-21 | `subscription-renewals.http-spec` | **Yếu hơn SPEC**, O3 |
| VD-25 | nightly 52731164022 | `seed-rerun` PASS |
| VD-20b, 20c (hai vế), 20d | `emergency-seat-cancel` | Đúng |
| Sai route thu hồi và thiếu tệp | `provisioning-revocation-complete` | Đúng, M13 làm đỏ |

**Test dựng lỗi của lượt trước:** cả ba tệp chạy lại, 19/19 xanh, số in ra khớp bảng VD-S và VD-F14. Riêng lượt F14s trong `rvtmp-c` in "không có cam kết 2027" vì vòng lặp chạy lượt 01/01 lần hai trong cùng ca; ca VD-F14s của Bảo ra đúng 300.000 đ. Log `logs/rvtmp.log`.

### `renewal-record.service.ts`, trước và sau
Hành vi không đổi. Chưa tới hạn: 409 điều kiện hủy đi trước. Quá hạn: 422 `REDUCTION_AFTER_DEADLINE` trước, rồi 409. Mức sàn nay chỉ kiểm một lần. Vì vậy đột biến "bỏ kiểm trong `checkLineCancellation`" không còn chỗ để làm; hai đột biến tương đương (C6a, C6b) đều làm đỏ VD-20d.

## Đột biến tự chạy

Bảng gốc: `logs/mut.txt`, `logs/mut2.txt`. Cột trạng thái trong `mut.txt` ghi _SONG_ sai cho mọi dòng vì script tìm nhầm ký hiệu; kết quả dưới đây lấy từ log từng lượt.

| Mã | Đột biến | Kết quả |
| --- | --- | --- |
| C1 | Bỏ thu hồi khỏi trả bù đầu năm | Đỏ VD-F9, VD-S2 (100.000 thay vì 3.226) |
| C2 | Bỏ điều chuyển | Đỏ VD-F9d (600.000 thay vì 0) |
| C3 | Bỏ ngày hết hợp đồng khi chưa cấp | Đỏ VD-F14i, F14r |
| C4 | `K1` bỏ hóa đơn đã ký | Đỏ VD-F14z3 |
| C5 | Tính cả _dùng tới cuối năm_ | Đỏ VD-F14g |
| C6a, C6b | Bỏ mức sàn sau hạn chót, hai cách | Đỏ VD-20d |
| M1 | Bỏ kiểm điều kiện hủy ở nhánh trễ, nhiều dòng | **Sống**, R5 |
| M2 | Bỏ lọc dòng đã hủy | **Sống**, R3 |
| M3 | Tìm thu hồi không theo chuỗi | **Sống**, R3 |
| M4 | Một người thu hồi thì ẩn cả nhóm | Đỏ VD-S5d |
| M5 | Bỏ chặn thôi vai lúc gửi | Đỏ VD-S5a và ca D30-1 |
| M6 | Bỏ chặn thôi vai lúc áp | Đỏ VD-S5b |
| M7 | Dự báo theo quyền đầu chuỗi | Đỏ VD-S4 |
| M8 | Ngày kết thúc lấy từ `valid_until` | Đỏ VD-S2 |
| M9 | Lấy quyền đầu chuỗi | Đỏ VD-S4 |
| M10 | Quyền nối không cần liền ngày | Sống. Chưa tìm được ca thật nào lộ; chat chính xem khi đọc mã chuỗi |
| M11, N1 | Bỏ lọc quyền đã hủy ở bước chọn quyền cuối (`open-grant-task.repo.ts`) | Sống. Chưa tìm được ca thật nào lộ |
| M12 | Xem trước bỏ `holdsMoney` ở service | Sống, tương đương: `cancelRefundOf` kiểm lại |
| M13 | Gắn tệp trước khi kiểm route | Đỏ ca sai route |
| M14 | Khóa từng nhóm ở listener | Đỏ VD-F9e |
| N2 | Cửa sổ 60 thành 365 ngày | **Sống**, R4 |
| N3 | MUT-2b của SPEC | Đỏ VD-8c |
| N4, N4b | Bỏ chặn, bỏ kẹp khoản năm cũ đã trả | Sống, tương đương: chỗ đọc cam kết chỉ trả về khoản `HELD` |
| N5 | M1 với ca `RV-LATE` | Đỏ |
| N6 | Xem trước bỏ phần năm sau | Đỏ cả bốn lượt VD-S3 |

## Kỳ vọng cũ bị đổi

| Chỗ | Đổi | `SPEC …` trong commit | Nhận xét |
| --- | --- | --- | --- |
| `role-right`, #128(c) | 201 ⟹ 409 | Có (`793e1154a`) | Đúng `D30-1` |
| VD-S5c | 201 ⟹ 422 | Có (`15d593184`, "as confirmed by the requester") | Sửa kỳ vọng VD, luật cứng số 2 cấm. Tôi không kiểm được ai đã xác nhận. Kết quả 422 đúng `QĐ-126h` |
| `cancel-refund.policy.spec`, VD-1b | Bỏ dữ liệu năm sau và `held`, `releasedAt` | **Không** (`2948702e3`) | Hợp lý với việc 3, vì phép lọc chuyển sang `GroupSeatReleaseService`; thiếu ghi chú |
| `budget-pool-transfer`, VD-10 | Đổi dữ kiện dự phòng cho khỏi phụ thuộc thứ tự chạy | Không cần | Kỳ vọng giữ nguyên |
| `year-start-commitments-kept` | Hàm dựng dữ liệu chuyển sang `year-start-settlement-harness.ts` | Không cần | Không ca cũ nào biến mất, không kỳ vọng nào nới lỏng; một phép so chặt hơn (`toContainEqual` ⟹ `toEqual`) |

## Phần gộp
- `698f2c6c0`: không xung đột.
- `b0a09e3a7`: xung đột ở `FE-HANDOFF.md`, `module-graph.md`, một dòng import test. Không có `src/`.
- `8f110de3e`: `module-graph.md`, PROGRESS, hai tệp test đổi sang route mới. Không có `src/`.

## GAP của coder, để Owner chọn

**GAP-B1, thuê bao trả tháng trễ quá 60 ngày không tự gia hạn.** Figma trả tháng hết 31/05, tự gia hạn, có người đang dùng. Trễ 60 ngày thì hệ thống tự bắt kịp sau hai lượt quét. Trễ 61 ngày thì đứng yên: không có kỳ mới, dòng seat vẫn mở, không có thông báo nào gắn với thuê bao đó. Hay gặp nhất khi khai thuê bao cũ lúc cài đặt, hoặc nạp dữ liệu demo năm 2025, 2026 mà Owner vừa yêu cầu.
1. _Khuyến nghị:_ thuê bao trả tháng tự gia hạn thì không giới hạn 60 ngày, mỗi lượt quét bắt kịp một kỳ. Cần xem lại số thông báo sinh ra khi bắt kịp nhiều kỳ.
2. Giữ 60 ngày, quá hạn thì báo IT một lần để ghi tay.
3. Giữ nguyên như nay.

**GAP-B2, người còn vai gửi Request tiếp tục.** Quyền theo vai chỉ cấp cho Người duyệt chi (`QĐ-146a`), mà Người duyệt chi không được gửi Request (`QĐ-126h`, `QĐ-93d`). Vậy còn vai thì 422, thôi vai thì 409: **không ai** gia hạn được quyền theo vai bằng Request. VD-S5c trong prompt viết 201 là trái QĐ. Hệ quả: quyền theo vai có ngày hết thì phải chờ hết rồi IT cấp lại, vì cấp khi còn giữ bị từ chối `ALREADY_HELD`; route `role-rights` chỉ có cấp và xem.
1. _Khuyến nghị:_ giữ 422, sửa VD-S5c trong hợp đồng; hướng dẫn IT để trống ngày hết khi cấp quyền theo vai.
2. Thêm route cho IT đổi ngày hết của quyền theo vai.
3. Cho Người duyệt chi gửi Request: phải đổi QĐ, và người này sẽ tự duyệt chi cho mình.

**GAP-B3, đọc lại dữ liệu sử dụng cho từng seat.** Lý do của Bảo **đúng**. Báo cáo có thể được xác nhận giữa lượt quét; đọc một lần ở đầu thì có thể đề nghị thu hồi seat của người vừa có hoạt động. Phép đọc này có từ 23/12 (#312), không phải do Đợt 6. Prompt nói "đọc lại mọi seat" không chính xác: mã chỉ đọc ngày hoạt động của một người, nhưng đọc lại phần chung của ứng dụng (nguồn, máy, định danh). Theo mã, khoảng 13 lượt đọc mỗi seat; tôi chưa đo thời gian.
1. _Khuyến nghị:_ giữ, ghi backlog đo thời gian lượt quét tuần.
2. Đọc phần chung một lần, phần của từng người dưới khóa: nhanh hơn, nhưng nguồn mới xác nhận giữa lượt bị bỏ sót.

## Sổ tệp

**Đợt 1, đọc hết diff cả 44 tệp:** 21 tệp sản phẩm trong `src/`, 4 spec trong `src/`, 15 tệp ở `test/`, `openapi.json`, `module-graph.md`, `FE-HANDOFF.md`, `PROGRESS-D6-SUA-BAO.md`.
Đọc thêm **trọn tệp**: `renewal-carry-chain.repo.ts`, `settled-next-year.service.ts`, `settled-next-year.policy.ts`, `year-start-catch-up.listener.ts`, `year-start-late-subscription-renewal`, `year-start-commitments-kept`, `year-start-commitments-releases`, `year-start-settlement-harness.ts`. Các tệp `src/` còn lại: đọc trọn phần đổi và đoạn quanh đó.

**Đợt 2, 24 tệp:** đọc hết diff 23 tệp; trọn tệp `renewal-record.service.ts`, `quy-trinh-code-ai.md`, `usage-rules-seat.service.ts` (không đổi). `FLOWS-V4-REPORT.md`: **không đọc nội dung bị xóa**, chỉ kiểm nơi trỏ tới: còn trong backlog, SPEC và hồ sơ cũ, không có liên kết sống.

## Phần chưa làm
- Không tự chạy trọn các bộ test; dựa vào CI và nightly ở dòng 11.
- Không chạy lại đủ mọi dòng MUT trong PROGRESS. Ngoài năm vế của 5c và mục 6, chỉ kiểm lại MUT-2b và vế khóa của MUT-F9.
- Ca đổi gói tại chỗ của R2 chưa chạy.
- Thứ tự khóa, mã tiền và thu hồi của đợt 1: chat chính. Một điểm nên xem: `assignment-renewal.service.ts` khóa nhân viên và tài khoản lúc áp kết quả, khi giao dịch hoàn tất tác vụ có thể đã giữ khóa tầng dưới. Chỉ xảy ra với quyền theo vai, mà theo GAP-B2 không tạo được Request như vậy. Chưa chứng minh.
- `ARCHITECTURE.md` và bốn tệp `docs/rules/` chỉ tra phần liên quan, không đọc hết.
- Worktree `rv-bao` sạch, HEAD `e0a3368d0`.
