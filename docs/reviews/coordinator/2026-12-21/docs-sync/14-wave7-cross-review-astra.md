# Phản biện Docs đợt 7

**Kết luận: CHƯA ĐƯỢC PUSH.** Còn lỗi Required trong luật thu hồi, phân bổ chi phí, giới hạn Request, Use Case và bản xuất Logical ERD.

Đã kiểm tra worktree Docs tại `ec21388d`, diff chưa commit gồm 60 tệp thực sự thay đổi nội dung. Đối chiếu BE `origin/dev` tại `4fc6f0cdc`. Báo cáo của người sửa chưa đủ căn cứ để đóng toàn bộ 42 điểm.

## 1. Bảng lỗi phát hiện

Quy ước đường dẫn giữ như báo cáo gốc. `A.json` và `B.json` thuộc `Diagrams/use-case-diagram/tools/uc_content/`. `Guardrails` là `rules/domain-guardrails.md`.

| Mức          | Tệp:dòng                                                                                                                 | Trích câu                                                                                                        | Vì sao sai, nguồn                                                                                                                                                                                                                                                                           | Cách sửa                                                                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Required** | Guardrails:13                                                                                                            | “Mỗi người chỉ có một quyền cho cùng một gói, tính mọi nguồn.”                                                   | Câu cũ của điểm 1.1 vẫn còn nguyên. `QĐ-146a`, `assignment.repo.ts:129–131` chỉ kiểm quyền `PERSONAL` đang giữ hoặc chưa bắt đầu.                                                                                                                                                           | Giới hạn theo trạng thái quyền. Cho phép cấp lại sau khi quyền cũ kết thúc, thất bại hoặc bị hủy.                                                               |
| **Required** | Guardrails:13                                                                                                            | “Request cá nhân trong ân hạn MF-3 … không bị GH-1 chặn”                                                         | Vẫn giữ ngoại lệ điều chuyển đã bị `QĐ-138a/b` thay thế. Mâu thuẫn với chính phần điều chuyển đã sửa trong cùng tệp.                                                                                                                                                                        | Xóa ngoại lệ. Sau thu hồi, gửi Request thường và áp GH-1.                                                                                                       |
| **Required** | Guardrails:13 · `CTX.json:7,22` · `context-diagram/index.md:58,78,156`                                                   | “GH-2 = tối đa 10 Request cấp mới”; “GH-2 (đếm theo mục)”                                                        | `QĐ-140b` tại QĐ:588 đã bỏ hoàn toàn GH-2 và GH-3. Context vẫn mô tả một điều kiện chặn không còn hiệu lực.                                                                                                                                                                                 | Giữ GH-1 và GH-4. Sửa cả nguồn `build_context_diagram.py:330`.                                                                                                  |
| **Required** | `A.json:2978,3275` · `uc_text.py:17` · `uc_build.py:775` · `use-case-specification.md:122,2191,2327,5591`                | “cờ GH-3”; “GH-2 chặn; GH-3 bắt buộc lý do và gắn cờ”                                                            | UC14, UC16 và bảng quy tắc hiện hành vẫn dùng giới hạn đã bỏ. Dòng 3275 vừa được sửa trong đợt 7 nhưng vẫn giữ cờ GH-3.                                                                                                                                                                     | Xóa cờ, bước đếm và điều kiện chặn cũ. Đồng bộ mô tả actor và bảng quy tắc theo `QĐ-140b`.                                                                      |
| **Required** | `CTX.json:17` · `context-diagram/index.md:73` · `A.json:3535,4330` · Guardrails:14                                       | “Dùng lâu dài”; “năm sau luôn 12 × giá tháng lúc duyệt”                                                          | `QĐ-140a` tại QĐ:587 đã bỏ lựa chọn này. UC20 và UC21 vẫn dùng nó để tính số tiền năm sau.                                                                                                                                                                                                  | Thay bằng thời hạn hiện hành và công thức chuyển năm tương ứng. Xóa nhãn kỳ dành riêng cho lựa chọn cũ.                                                         |
| **Required** | `A.json:4339` · `use-case-specification.md:2794`                                                                         | “SoD-5: chỉ IT Admin cấp, và chỉ sau khi đủ phê duyệt”                                                           | Tiền điều kiện UC21 đã tách hai nhánh nhưng SoD vẫn yêu cầu phê duyệt chung. Trái `QĐ-146a`, `EP-07:537,540` và chính `CTX.json:9`.                                                                                                                                                         | Giới hạn điều kiện đủ phê duyệt cho nhánh Request. Ghi rõ căn cứ cấp trực tiếp của nhánh quyền theo vai.                                                        |
| **Required** | `A.json:4311` · `use-case-specification.md:2767`                                                                         | “thêm seat trên thuê bao của chính phòng có Request”                                                             | Kho K2 dùng chung toàn công ty, không còn thuê bao thuộc phòng. Trái `QĐ-103d`, `QĐ-115b/c` và Guardrails:23.                                                                                                                                                                               | Xác định dòng thuê bao phù hợp và IT phụ trách nguồn. Phòng Request là bên chịu chi phí theo luật tương ứng.                                                    |
| **Required** | BRD:544 · `SBF-18.json:47,429` · `manifest.json:4503` · `sm_docs.py:88` · `State-diagram/index.md:140` · `A.json:4537`   | “Hệ thống quét mỗi giờ theo từng quyền còn mở … Nếu chưa có tác vụ đang mở, tạo tác vụ theo hạn thu hồi thường.” | Đoạn mới được sao chép vào các bước tổng quát nhưng thiếu điều kiện người giữ **không còn là Người duyệt chi**. Đặc biệt UC22 đặt ngay trong đoạn điều chuyển. Code `role-right-end.service.ts:30–43` chỉ lấy quyền theo vai và bỏ qua người vẫn giữ vai. AC-11 tại EP-07:538 đã viết đúng. | Đặt điều kiện trước toàn bộ thuật toán quét. Chỉ xét quyền theo vai còn mở của người đã thôi vai. Tách khỏi nhánh điều chuyển.                                  |
| **Required** | QĐ:667,858 · Guardrails:14                                                                                               | “ngân sách và thực chi của phòng … seat-tháng đã gán × giá tháng quy đổi ở mọi nơi”                              | `QĐ-82l(1)` và `QĐ-103r` vẫn thiếu ngoại lệ, trong khi `QĐ-104c:861` đã được sửa. `seat-month-seat-facts.service.ts:37` loại ghế theo vai trước khi tính cho phòng.                                                                                                                         | Bổ sung ngoại lệ `QĐ-146e` tại từng công thức còn hiệu lực.                                                                                                     |
| **Required** | `SBF-11.json:609,653,657` · `SBF-11-…md:111–112` · `SBF-20.json:829` · `SBF-20-…md:117` · `context-diagram/index.md:155` | “seat Đã gán ⟹ phòng người giữ”; “bốn dòng con kho đều so với Dự phòng kho”                                      | Bảng căn cứ và mục mô tả quy tắc bên trong hệ thống còn công thức cũ. Các đoạn này nằm trong nội dung sử dụng để tra luật, ngoài nhật ký phiên bản. Mâu thuẫn với `QĐ-146e`, `SBF-11.json:106,131,786`.                                                                                     | Sửa nguồn bảng căn cứ, gồm `build_context_diagram.py:329`. Ghi đủ năm khoản và ngoại lệ phân bổ. Nếu giữ quyết định cũ vì lịch sử, đánh dấu rõ phần đã bị thay. |
| **Required** | Guardrails:12 · `giai-thich-flow-ngan-sach.md:223` · `giai-thich-kho-gia-han-chi-phi-ngan-sach.md:832`                   | “chỉ còn Chuyển giữa phòng”; “tổng ngân sách các phòng không đổi”                                                | `QĐ-142g:769` cho phép chuyển giữa phòng và quỹ dự phòng chung. Khi chuyển từ quỹ sang phòng, tổng ngân sách các phòng tăng. BRD:1229 cũng đã phân biệt trường hợp này.                                                                                                                     | Phân biệt chuyển phòng–phòng với chuyển phòng–quỹ. Chỉ trường hợp đầu bảo toàn tổng ngân sách các phòng.                                                        |
| **Required** | Guardrails:23                                                                                                            | “mỗi (ứng dụng, gói) là một thuê bao dùng chung”; “thuê bao trùng chỉ được ghi ở bước khởi tạo”                  | Trái mô hình workspace nhiều thuê bao của `QĐ-115b/c:404–405`. Ràng buộc hiện hành là mỗi gói tối đa một dòng đang chạy trong một workspace, kể cả khởi tạo. K4 đã chuyển sang lô theo `QĐ-115n`.                                                                                           | Viết lại phạm vi khóa duy nhất theo workspace và dòng gói. Tách mô hình lô K4.                                                                                  |
| **Required** | QĐ:857 · `SBF-11.json:609`                                                                                               | “K1 và K5: chi phí về phòng của người dùng”                                                                      | `QĐ-121h:889` đã bỏ chi phí K5 trong ngân sách, thực chi và báo cáo. Chính `SBF-11.json:106` lại ghi K5 không có chi phí.                                                                                                                                                                   | Bỏ K5 khỏi công thức quy chi phí. Giữ K5 trong quản lý danh mục và quyền.                                                                                       |
| **Required** | `ERD/logical/LOGICAL-ERD.drawio.png` · XML `LOGICAL-ERD.drawio:1`, cạnh `rel_43`                                         | PNG vẫn thể hiện `0..1` ở đầu `budget_adjustments`                                                               | Đã kiểm trực tiếp vùng ký hiệu trên ảnh PNG 7764 × 4196. Vẫn là vòng tròn và một vạch. XML đã đổi sang `ERzeroToMany`, Prisma `budgets.prisma:166,710–712` cho phép nhiều điều chỉnh.                                                                                                       | Xuất lại PNG từ XML hiện tại và kiểm ký hiệu Crow’s Foot hai đầu.                                                                                               |
| **Minor**    | QĐ:848                                                                                                                   | “Finance khai hồ sơ thuế nhà cung cấp”                                                                           | `QĐ-55a` vẫn trình bày chức năng này như nghiệp vụ hiện hành dù `QĐ-145a:942` yêu cầu ẩn. Dòng chưa ghi phần bị thay.                                                                                                                                                                       | Giữ quyết định gốc, đánh dấu vế hồ sơ thuế đã bị thu hẹp bởi `QĐ-130` và `QĐ-145a`.                                                                             |
| **Minor**    | QĐ:917 · BRD:984,2262                                                                                                    | “Backlog D19-11: baseline ngân sách năm sau còn tính ghế này vào phòng người giữ…”                               | Đây là tình trạng hiện thực tại một revision BE. Đặt liền trong định nghĩa chi phí dễ khiến người đọc coi sai lệch hiện tại là ngoại lệ nghiệp vụ được phép.                                                                                                                                | Giữ luật đích tại QĐ và BRD. Tách trạng thái hiện thực sang ghi chú GAP có revision, dẫn chiếu từ nguồn khi cần.                                                |
| **Minor**    | `SBF-11.json:131`                                                                                                        | “Việc tách riêng khoản này … còn ở D19-11. Backlog D19-11: …”                                                    | Cùng giới hạn hiển thị được ghi hai lần liên tiếp.                                                                                                                                                                                                                                          | Gộp thành một ghi chú tình trạng hiện thực.                                                                                                                     |
| **Minor**    | `SBF-19.json:457`                                                                                                        | “bốn dòng con kho”                                                                                               | Bảng căn cứ vẫn giữ số đếm cũ, dù ghi chú ở dòng 592 đã sửa thành năm khoản.                                                                                                                                                                                                                | Ghi rõ đây là mốc lịch sử đã được `QĐ-146e` bổ sung hoặc cập nhật số đếm hiện hành.                                                                             |

## 2. Các điểm gốc chưa đóng được

Số thứ tự dưới đây tương ứng thứ tự từng dòng trong năm nhóm của báo cáo gốc.

| Điểm gốc                           | Mức gốc  | Kết quả phản biện                                                                                                                |
| ---------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 — Trùng quyền cùng gói         | Required | QĐ và AC đã sửa. Guardrails:13 vẫn giữ câu cấm tuyệt đối.                                                                        |
| 1.2 — Dòng K2 đã ghi kỳ kế         | Required | AC-10 đúng. Guardrails:13 vẫn thiếu điều kiện dòng đang phục vụ và thời điểm cấp lại.                                            |
| 1.8 — Quét thôi vai                | Required | Đã bổ sung ưu tiên tác vụ sống và điều kiện mở lại. Các đoạn sao chép vào luồng tổng quát thiếu điều kiện người giữ đã thôi vai. |
| 2.3 — Bất biến chi phí K2          | Required | Công thức đối chiếu chính đã sửa. Các công thức ngân sách khác tại QĐ:667,858 vẫn thiếu ngoại lệ.                                |
| 2.4 — Chargeback                   | Required | US-12-18 và BR-116 đã sửa. Guardrails:14 còn công thức tổng quát cũ.                                                             |
| 2.5 — Phân bổ tổng quát            | Required | Còn sót trong QĐ và bảng căn cứ SBF-11.                                                                                          |
| 2.6 — Bốn dòng kho và ví dụ AC     | Required | AC-9 và AC-10 đã sửa. Context và bảng căn cứ vẫn còn bốn dòng.                                                                   |
| 2.7 — Lũy kế và dashboard          | Required | Các bước tính chính đã cập nhật. SBF-11, SBF-19, SBF-20 vẫn còn mô tả cũ trong bảng căn cứ.                                      |
| 3.3 — State Machine và tác vụ sống | Required | Đúng thứ tự xử lý tác vụ nhưng thiếu điều kiện đầu vào cho thuật toán quét tại SM-02.                                            |
| 3.4 — Hai nhánh UC21               | Required | Trigger và tiền điều kiện đã tách, SoD vẫn yêu cầu đủ phê duyệt chung.                                                           |
| 3.7 — Ân hạn điều chuyển           | Required | Guardrails:13 vẫn áp ngoại lệ GH-1 trong ân hạn MF-3.                                                                            |
| 4.1 — Cardinality                  | Required | Model, Markdown và XML đúng. PNG vẫn sai.                                                                                        |

Các điểm gốc còn lại chưa phát hiện bằng chứng trực tiếp cho thấy nội dung sửa chính vẫn sai trong phạm vi đã đối chiếu.

| Nhóm             | Điểm đã đối chiếu, chưa thấy lỗi trực tiếp tại phần sửa |
| ---------------- | ------------------------------------------------------- |
| QĐ-146           | 1.3–1.7, 1.9–1.10                                       |
| Phân bổ và kho   | 2.1–2.2, 2.8–2.11                                       |
| Story, luồng, SM | 3.1–3.2, 3.5–3.6, 3.8                                   |
| Logical ERD      | 4.2–4.6                                                 |
| UC67, UC15       | 5.1–5.6                                                 |

Điểm 2.12 được loại khỏi đánh giá theo phạm vi Owner đang quyết riêng.

## 3. Kiểm tra năm khoản kho

| Khoản                   | Kết quả                                                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Chi phí seat/khóa Trống | Công thức chính đã có seat-ngày và license dư K4.                                                                     |
| Chênh lệch hóa đơn kho  | Vẫn tách riêng trong công thức UC32 và SBF-11.                                                                        |
| Mua lô khóa theo máy    | Đã tách riêng.                                                                                                        |
| Thay khóa do hỏng máy   | Đã tách riêng.                                                                                                        |
| Quyền theo vai          | Đã bổ sung vào công thức chính và phần quỹ đã dùng. Còn các câu phân bổ tổng quát trái luật và bảng căn cứ bốn khoản. |

**Kiểm số liệu AC-9 tại EP-12:956** — 80 + 5 + 470 + 50 + 0 = 605 triệu đồng, vượt dự phòng 600 triệu đồng đúng 5 triệu đồng.

Ví dụ này vẫn chưa phát hiện được lỗi bỏ sót khoản thứ năm vì giá trị Quyền theo vai bằng 0. Nên có thêm ca biên để nghiệm thu.

| Khoản                   | Triệu đồng |
| ----------------------- | ---------: |
| Chi phí seat/khóa Trống |         80 |
| Chênh lệch hóa đơn kho  |          5 |
| Mua lô khóa theo máy    |        460 |
| Thay khóa do hỏng máy   |         50 |
| Quyền theo vai          |         10 |
| **Tổng**                |    **605** |

Với dự phòng hiệu lực 600 triệu đồng, cộng bốn khoản đầu chỉ được 595 triệu đồng. Hệ thống phải cảnh báo Finance sau khi cộng khoản thứ năm.

## 4. Đối chiếu code BE thực tế

Đã đọc bằng `git show origin/dev:<tệp>` tại `4fc6f0cdc`.

| Hành vi                       | Bằng chứng code                                              | Kết quả                                                                        |
| ----------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Trùng quyền cá nhân cùng gói  | `assignment.repo.ts:129–131`                                 | Chỉ xét quyền cá nhân đang giữ hoặc chưa bắt đầu.                              |
| Điều kiện nguồn K2/K4         | `role-right-source.service.ts:72–89,112–127`                 | Có kiểm trạng thái, nguồn phụ trách, kỳ kế, loại khóa và tồn khả dụng.         |
| Hợp đồng, email, ngày dự kiến | `role-right-grant.service.ts:119–137`                        | Hợp đồng hết đúng hôm nay không bị từ chối vì ngày hết hạn. Có trim định danh. |
| Bằng chứng                    | `role-right.dto.ts:21–25`                                    | 1–3 UUID khác nhau sau chuẩn hóa.                                              |
| Mã lỗi sai phạm vi            | `role-right.http-errors.ts:22–23`, `access-errors.ts:23–24`  | AC dùng `AUTHORIZATION.FORBIDDEN` là đúng ở tầng HTTP.                         |
| Danh sách, phân trang         | `assignment.repo.ts:185–214`                                 | Một mục mỗi chuỗi, lọc phạm vi trước phân trang.                               |
| Đọc bằng chứng                | `role-right-evidence-read.listener.ts:27–43`                 | Kiểm quyền theo nguồn hiện tại của chuỗi.                                      |
| Gia hạn                       | `renewal-outcome.service.ts:312–315`                         | Ghế cần chuyển còn tác vụ mở sẽ chặn gia hạn.                                  |
| Chi phí phòng                 | `seat-month-seat-facts.service.ts:37`                        | Loại ghế theo vai.                                                             |
| Chi phí kho                   | `shared-pool-line.policy.ts:182–213,252`                     | Tính tiền theo seat-ngày, làm tròn và cộng vào tổng kho.                       |
| Thu hồi vì thôi vai           | `role-right-end.service.ts:30–54`                            | Bỏ qua người vẫn đang giữ vai.                                                 |
| Mở lại sau đóng lỗi           | `role-right-end.service.ts:54`, `assignment.repo.ts:167–179` | **D20-2 vẫn chờ code.**                                                        |

### D20-2

SPEC Đợt 3b v1.0 §17, đặc biệt VD-29f–h, yêu cầu ưu tiên tác vụ sống, xử lý riêng từng hàng quyền và xét lần thôi vai mới nhất để mở lại sau đóng lỗi.

BE hiện vẫn truyền `noReopenAfterFailure: true`. Truy vấn vẫn loại trường hợp đã đóng lỗi và không có tác vụ sống theo điều kiện cũ.

Việc đợt 7 ghi **đang chờ hiện thực** là đúng. Không được chuyển trạng thái này thành đã triển khai khi đóng đợt đồng bộ Docs.

## 5. Kiểm chứng tệp sinh

Các kiểm tra dưới đây do mình chạy lại trong chế độ chỉ đọc.

| Kiểm tra                                                                           | Kết quả                                              |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `git diff --check`                                                                 | PASS                                                 |
| `build_us.py --check`                                                              | PASS                                                 |
| `flowkit.py check Diagrams/specs/*.json`                                           | PASS — 31 luồng                                      |
| `build_index.py --check`                                                           | PASS — 3 tệp                                         |
| `build_context_diagram.py --check`                                                 | PASS — 8 tác nhân, 45 luồng                          |
| `smgen.py check`                                                                   | PASS — 7 state machine                               |
| `uc_check.py`                                                                      | PASS                                                 |
| `uc_build.py --check`                                                              | PASS                                                 |
| `generate-logical-erd.py --check`                                                  | PASS                                                 |
| Đối chiếu Logical ERD với 20 tệp Prisma lấy trực tiếp từ `origin/dev` trong bộ nhớ | PASS — 35/35 bảng, 330 cột                           |
| XML Logical ERD `rel_43`                                                           | PASS — đầu con `ERzeroToMany`, đầu cha `ERzeroToOne` |
| PNG Logical ERD                                                                    | **FAIL — còn ký hiệu cũ**                            |

Các checker nguồn–bản sinh đều qua nhưng vẫn tái tạo được những câu luật sai ở bảng lỗi. Vì vậy kết quả PASS không đủ để kết luận đồng bộ nghiệp vụ.

## 6. Điều chưa kiểm được

- Chưa chạy integration test BE hoặc kiểm chứng hành vi trên môi trường đang vận hành.
- Chưa render và kiểm trực quan toàn bộ trang MF/SBF/SM. Đã kiểm nguồn, bản sinh, checker và vùng cardinality trên PNG Logical hiện có.
- Chưa kiểm toàn bộ Word/PDF, API production và mọi liên kết lịch sử.
- Không đánh giá hai phần Owner giữ riêng theo yêu cầu.

## 7. Quyết định push

**NO-GO.** Đề nghị trả lại đợt 7 để sửa các Required trước khi push. Ưu tiên theo thứ tự:

1. Điều kiện quét thôi vai và SoD của UC21.
2. Xóa GH-2, GH-3, ân hạn điều chuyển và _Dùng lâu dài_ còn hiệu lực trong tài liệu.
3. Hoàn tất ngoại lệ chi phí theo vai, năm khoản kho và chuyển ngân sách qua quỹ.
4. Xuất lại Logical ERD PNG.
5. Chạy lại checker và kiểm kịch bản biên sau khi sửa.

D20-2 có thể tiếp tục là GAP được ghi rõ trong Docs. Không cần coi việc BE chưa hoàn thành D20-2 là điều kiện bắt buộc để push bản tài liệu đã mô tả đúng luật đích.

**Không sửa tệp, không commit, không push.** Rủi ro còn lại lớn nhất là các nguồn và bản sinh cùng khớp nhau nhưng cùng mô tả sai nghiệp vụ.
