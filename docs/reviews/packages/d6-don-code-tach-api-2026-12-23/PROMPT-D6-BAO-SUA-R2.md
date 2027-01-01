# PROMPT BẢO — Đợt 6, sửa sau review lượt hai (30/12/2026)

**Kết quả review `698f2c6c0` và `e0a3368d0`:** bốn lỗi tiền đã sửa đúng, số ra khớp bảng VD-S, năm đột biến từng sống nay đều đỏ; việc 6 đúng; CI và nightly đúng SHA. **Chưa đạt** vì một lỗi hiển thị số tiền ở màn Finance và vài test chưa chứng minh được điều nó nói. Đây là **một tin gom**, làm hết rồi báo một lần.

**Đọc trước**, trong `docs/reviews/packages/d6-don-code-tach-api-2026-12-23/`: `SPEC-D6-F.md` mục F14; `review/REVIEW-BAO-SUA-R1-OPUS-2026-12-30.md`. Phép thử dựng lỗi ở `review/tai-hien-r1-2026-12-30/*.ts.txt` (bỏ đuôi `.txt`, chép vào `test/integration/requests/` hoặc `licensing/` để chạy). Hai thứ này nằm ở nhánh `docs/d7-seed-plan` tới khi PR tài liệu vào `dev`: đọc bằng `git show origin/docs/d7-seed-plan:<đường dẫn>`.

**Skill (đọc `SKILL.md` trước):** `systematic-debugging`, `test-driven-development`, `doubt-driven-development`, `verification-before-completion`. Không có đúng tên thì dùng skill tương đương.

## Nhánh

| Việc    | Nhánh, tách từ                                                   | Gộp vào                             |
| ------- | ---------------------------------------------------------------- | ----------------------------------- |
| 1, 2, 4 | `fix/d6-bao-r2`, `origin/int/d6-dev`                             | `int/d6-dev`, rồi đưa sang `int/d6` |
| 3, 5, 6 | `fix/d6-bao-r2-api`, `origin/int/d6` sau khi việc 1, 2, 4 đã gộp | `int/d6`                            |

Mỗi việc một commit, test đỏ đúng lý do trước khi sửa. CI đủ xanh đúng SHA ⟹ tự gộp `git merge --no-ff`, push, chạy CI và nightly trên nhánh gộp. Neon cũng gộp vào `int/d6`: `git fetch` ngay trước mỗi lần gộp.

## Việc

### 1. `lateGrantCarries` sau 01/01 còn hiện người không còn được giữ tiền (`D30-4`)

Mã chỉ bỏ người có thu hồi hoàn tất và dòng `CANCELLED`, `WITHDRAWN` (`settled-next-year.repo.ts`, `year-start-carried-over.service.ts`). Người _còn được giữ_ phải đủ cả hai:

- dòng của người đó (Request nhóm) còn ở `APPROVED`, `EXECUTING`, `AWAITING_IT_CLOSE` hoặc `COMPLETED`;
- quyền cấp cho Request này, đi theo chuỗi gia hạn, **chưa** bị thu hồi xong, chưa điều chuyển sang phòng khác có hiệu lực, chưa bị đổi gói tại chỗ.

`year_start_seat_holds` không đổi. Request của một người bị hủy trọn thì nay đã đúng, giữ nguyên.

Chung cho các ca: `K2` 300.000 đ/tháng, 3 tháng, duyệt 01/11/2026.

| Mã     | Cho                                                                      | Khi                                            | Thì                                                                       |
| ------ | ------------------------------------------------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------- |
| VD-R1a | Nhóm Lan, Minh; tới 01/01 chưa cấp ai                                    | 05/01 IT đóng tác vụ của Lan là không cấp được | Chỉ còn dòng của Minh, 2 tháng, 600.000 đ; cam kết 2027 còn giữ 900.000 đ |
| VD-R1b | Request một người của Lan, cấp xong 10/12, đã qua lượt 01/01             | 15/01 Lan chuyển phòng, có hiệu lực            | Phòng cũ và phòng mới đều không có dòng của Lan                           |
| VD-R1c | Như R1b, nhưng 15/01 Lan đổi gói tại chỗ                                 | Đọc danh sách                                  | Không còn dòng của Request cũ                                             |
| VD-R1d | Nhóm Lan, Minh, tới 01/01 chưa cấp ai                                    | 05/01 Lan nghỉ việc, hệ thống hủy phần của Lan | Chỉ còn dòng của Minh                                                     |
| VD-R1e | Lan như VD-S1a (quyền gốc bị thay do ghi gia hạn trễ), đã qua lượt 01/01 | Hoàn tất thu hồi trên quyền nối ngày 15/01     | Không còn dòng của Lan                                                    |

Đột biến phải đỏ: bỏ từng điều kiện dòng; bỏ điều chuyển; bỏ đổi gói; bỏ phần đi theo chuỗi khi tìm thu hồi. `P1g`, `P2`, `P3g` ở `rvtmp-carries` và `rvtmp-late` dùng lại được.

### 2. Thuê bao trả tháng tự gia hạn bị trễ quá 60 ngày (`D30-12`, đóng GAP-B1)

Bỏ giới hạn `RENEWAL_DAY_LOOKBACK_DAYS` **chỉ** cho kỳ trả tháng (`commitment` `MONTHLY`) có `autoRenew`. Thuê bao năm và thuê bao không tự gia hạn giữ 60 ngày. Mỗi lượt quét tạo một kỳ. Sửa chú thích của hằng.

| Mã     | Cho                                                               | Khi                       | Thì                                                                                                          |
| ------ | ----------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------ |
| VD-R2a | Figma trả tháng, tự gia hạn, hết 31/05, **Lan đang giữ một seat** | Quét ngày 01/09, bốn lượt | Bốn kỳ nối liền 01/06 → 30/09, không trùng, không hở; quyền của Lan nằm ở kỳ cuối; lượt thứ năm không tạo gì |
| VD-R2b | Như trên                                                          | Quét ngày 10/07, hai lượt | Tới kỳ tháng 7                                                                                               |
| VD-R2c | Như trên nhưng không ai giữ seat                                  | Quét ngày 01/09           | Không có kỳ mới, như nay                                                                                     |
| VD-R2d | Thuê bao năm tự gia hạn, có người giữ, trễ 61 ngày                | Quét                      | Không có kỳ mới, như nay                                                                                     |

Test `GAP-B1` hiện dùng thuê bao **trống** nên không chứng minh gì: nới 60 thành 365 nó vẫn xanh. Thay bằng bốn ca trên. Kiểm số thông báo khi bắt kịp nhiều kỳ: nhiều hơn một thông báo cho mỗi kỳ và mỗi người ⟹ GAP.

### 3. Hủy trễ hạn thuê bao nhiều gói: thiếu một ca

Bỏ phép kiểm điều kiện hủy ở nhánh **sau hạn chót** của `checkLineProposal`, 23 ca `emergency-seat-cancel` vẫn xanh. Mã đang đúng; thêm test `VD-R3`: Claude hai dòng, không ai giữ ở hạn chót 24/12, Lan nhận seat 26/12, IT hủy 27/12 ⟹ 409 `CANCEL_NOT_ALLOWED`, `lines` nêu đúng dòng, `need` 1. Dùng ca `RV-LATE` ở `rvtmp-emg`.

### 4. Chuỗi quyền gia hạn: ba điều kiện chưa có test giữ

Ở `renewal-carry-chain.repo.ts` và câu `tails` của `open-grant-task.repo.ts`, bỏ từng điều kiện sau mà mọi test vẫn xanh: liền ngày; `source = 'RENEWAL_CARRY'`; `cancelled_at IS NULL` ở bước chọn quyền cuối. Dựng được dữ liệu hợp lệ qua API ⟹ thêm test. Không dựng được ⟹ ghi vào PROGRESS là _tương đương_, kèm lý do; **không** tắt trigger để dựng.

### 5. Chép lại sáu tệp chính sách

Bản nguồn đã sửa: `Docs/Decisions/Bộ chính sách khởi tạo.md` **1.10** (Docs `main` `19ab5286`; `git pull` trước, thấy bản 1.9 thì chờ Owner push). `POL-MF4` quy định 2, 3, 4, 9 và câu `4.7-04` đổi theo `QĐ-142a` → `QĐ-142g`; mọi chữ _chưa code — Đợt 6_ đã bỏ. Chép lại `pol-mf1`, `mf2`, `mf4`, `mf5`, `saas`, `usage`. `4.7-04` vẫn là câu **người quyết** (`check: 'PERSON'`). `git grep "chưa code" -- src/modules/policies` phải rỗng. So lại cả tám tệp với nguồn. Bản chính sách đã phát hành trên máy đang chạy: theo đúng cách phát hành bản mới mà bạn đã làm cho v1.9.

### 6. Việc nhỏ

- `VD-F4b`: SPEC đòi thấy _đúng một dòng_ trong kết quả; ca hiện tại chỉ kiểm tham số.
- `VD-21`: kiểm cả thông điệp chỉ sang route hủy.
- `FE-HANDOFF.md`, dòng `ROLE_RIGHT_ENDED`: thêm _sau khi thu hồi xong mới gửi được Request cấp mới_, và người còn vai nhận 422 `REQUEST_PARTY.INELIGIBLE` (`D30-13`).
- `docs/guides/quy-trinh-code-ai.md`: bỏ chữ cũ `SONNET-PROMPT.md`, Gemini, _làn `biz`_.
- Tên khối test `beneficiary?s` hỏng ký tự; chú thích ở `catalog.api.ts` lẫn hai ngôn ngữ.

## Trả lời GAP

| GAP | Trả lời                                                                             |
| --- | ----------------------------------------------------------------------------------- |
| B1  | Bỏ giới hạn cho thuê bao trả tháng tự gia hạn, việc 2 (`D30-12`)                    |
| B2  | Giữ như bạn làm: 422 (`D30-13`). Ví dụ 201 trong prompt trước là sai luật `QĐ-126h` |
| B3  | Giữ cách đọc lại dữ liệu dưới khóa từng người: đúng. Không phải làm gì thêm         |

## An toàn

Không mở PR, không gộp vào `dev`, `main`, không deploy, không vào VPS, không gọi AI thật. Không đụng nhánh `chore/d6-e2-retired-values`. Trọn bộ integration và nightly chạy trên GitHub. Không `git stash`.

## Báo xong

Một tin: SHA cuối `int/d6-dev`, `int/d6`; run ID CI và nightly đúng từng SHA, **đã xong**; bảng việc 1 → 6 kèm test; đột biến kèm dòng đỏ thật; kỳ vọng cũ đã đổi kèm lý do; bảng GAP; phần chưa kiểm. Ghi tiếp vào `PROGRESS-D6-SUA-BAO.md`.

## Luật cứng

1. Làm đúng mục _Việc_ ở trên và SPEC mà mỗi việc dẫn; khác nhau thì mục _Việc_ thắng. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D6-SUA-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
