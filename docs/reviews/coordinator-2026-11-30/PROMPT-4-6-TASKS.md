# Prompt 4+6 — lượt review, dọn và sửa cuối (bản việc chi tiết, 30/11/2026)

> Thay cho danh sách ngắn ở [handoff 28/11 §7](../coordinator-2026-11-28/HANDOFF-CHAT.md#7-prompt-46--lượt-cuối-sau-đợt-8-và-đợt-7)
> (vẫn giữ làm nguồn danh mục code thừa R5/R20/…). Chạy **sau đợt 8 và đợt 7**, trước lượt tài liệu cuối. Người viết prompt con: chat điều phối
> (Opus). Người duyệt: Owner.

## 0. Mục tiêu và điều kiện bắt đầu

**Mục tiêu:** trước demo, hệ thống BE chạy đúng nghiệp vụ hiện hành (BRD + sổ QĐ + SPEC các đợt), không còn code chết, luồng ma, test giả hay giá trị cứng;
FE/Mobile có API description khớp code.

**Bắt đầu khi:** đợt 5, 6, 8, 7 đã merge vào `dev`; CI `dev` có run nền mới (ghi id + danh sách đỏ theo tên test); seed đợt 8 chạy được.

## 1. Luật chung cho mọi agent của Prompt 4+6 (dán nguyên vào brief)

1. **Chỉ đọc ở phần A và B.** Không sửa, không commit; không chạy cả bộ test cục bộ (CI chạy trên GitHub).
2. **Đường kích hoạt bắt buộc.** Mỗi phát hiện Critical/Required ghi:
   - đường đi từ API (route, vai, dữ liệu vào) tới dòng code lỗi;
   - **code sinh ra điều kiện** của lỗi (hàm/policy tạo dữ liệu đó), đọc code thật — **không tin comment, tên biến hay test cũ**;
   - nhãn **`HIỆN TẠI`** (luồng hiện hành sinh ra được) / **`DỮ LIỆU CŨ`** (chỉ bản ghi cũ hoặc seed) / **`LÝ THUYẾT`** (không đường nào sinh ra).
   - Mức nặng theo nhãn: `LÝ THUYẾT` tối đa Nit (hoặc chuyển sang phần B nếu là code chết); `DỮ LIỆU CŨ` tối đa Required kèm số bản ghi thật trên DB seed/demo.
3. **Phản ví dụ phải cụ thể:** dữ liệu vào, kết quả code trả ra, kết quả đúng theo nguồn (trích BRD/QĐ/SPEC mục nào).
4. **Không suy luật mới.** Chỗ SPEC im lặng ⟹ ghi câu hỏi Owner (có khuyến nghị), không tự chọn.
5. **Prompt trung tính** (bài học handoff 30/11 §6): mô tả "dự án quản lý bản quyền phần mềm", tránh từ dễ bị bộ lọc hiểu sai.
6. Báo cáo tiếng Việt, định danh code giữ tiếng Anh, mỗi phát hiện có `file:line`.

**Điều phối kiểm lại** từng phát hiện Critical/Required (đọc code sinh điều kiện) **trước khi** đưa Owner; ghi kết quả kiểm vào cột "Điều phối".

## 2. Phần A — review sâu toàn hệ thống (4a, chỉ đọc)

Chia agent theo **luồng** (A1) và theo **chiều** (A2–A5); hai cách chia bắt chéo nhau để một lỗi có hai cơ hội bị bắt. Mỗi agent một phạm vi, ra một
file `REVIEW-<mã>.md` trong `docs/reviews/prompt-4-6/`.

| Mã                       | Phạm vi                                                                                   | Logic kiểm (làm theo thứ tự)                                                                                                                                                                                                                                                                       | Đầu ra                                               |
| ------------------------ | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **A1-MF1…MF5** (5 agent) | mỗi main flow một agent                                                                   | (1) liệt kê bước nghiệp vụ từ BRD/QĐ/SPEC; (2) với mỗi bước tìm route + service + policy + bảng; (3) đi đầu → cuối gồm nhánh trả về, rút, hết hạn, làm thay, nộp lại, nhóm; (4) bước không có code / code không có bước nào trong nguồn ⟹ ghi; (5) trạng thái và audit mỗi bước khớp State Machine | bảng _bước → code → kết quả_ + phát hiện             |
| **A1-SBF** (1–2 agent)   | flow phụ đợt 7 + SBF quan trọng                                                           | như trên, ưu tiên flow có seed                                                                                                                                                                                                                                                                     | như trên                                             |
| **A2 Quyền**             | mọi route                                                                                 | vai (`@RequireRoles`), phạm vi phụ trách (`QĐ-118` — IT phụ trách phòng/thuê bao), IDOR (đọc/sửa id của phòng/người khác), Super Admin không gửi Request, một tài khoản một vai                                                                                                                    | ma trận route × vai × phạm vi, ca 403/404 thiếu test |
| **A3 Tiền**              | giá theo dòng, seat-tháng, cam kết năm, ngân sách + phiên bản, hóa đơn, quy đổi, làm tròn | công thức trong code so nguồn; đơn vị (minor/VND); làm tròn một chỗ; khóa và giao dịch khi trừ/giữ tiền; số âm; tháng lẻ; năm nhuận; ngày nghiệp vụ theo giờ tổ chức                                                                                                                               | phản ví dụ bằng số                                   |
| **A4 Contract + lỗi**    | `openapi.json` + controller                                                               | một mã một status; tên `DOMAIN.REASON`; DTO `strictObject`; mã khai mà không bao giờ ném / ném mà không khai; phân trang; `messageText` vi/en; ví dụ khớp runtime                                                                                                                                  | danh sách lệch, gom theo module                      |
| **A5 Đối kháng**         | toàn `src` + `test`                                                                       | test giả (assert trên mock, vế phải tính từ chính kết quả code), fallback im lặng, nuốt lỗi, giá trị cứng (múi giờ, ngưỡng, id), `Math.max(0,…)` che lỗi, TODO, nhánh chỉ cho test                                                                                                                 | phát hiện + đề xuất test thật                        |
| **A6 Kiến trúc**         | module graph                                                                              | ADR-0019, không query bảng module khác, public API, trần file/thư mục, thứ tự khóa, giao dịch dài, extension point, listener trong tx                                                                                                                                                              | phát hiện                                            |
| **A7 Chạy thật**         | CI đầy đủ + seed + kịch bản demo                                                          | `gh workflow run ci.yml --ref dev`, so nền theo tên test + 4 dòng thông điệp; seed sạch; gọi API theo kịch bản demo 5 MF, so kết quả với mong đợi                                                                                                                                                  | bảng kịch bản → kết quả                              |

**Gộp A:** điều phối gộp `REVIEW-*.md` ⟹ `FINDINGS.md` (bỏ trùng, kiểm lại theo §1, gắn nhãn), xếp **Critical / Required / Nit**, câu hỏi Owner gom
một lượt (AskUserQuestion, có khuyến nghị).

## 3. Phần B — dọn code thừa và luồng ma (6, chỉ đọc rồi Owner duyệt)

| Mã                   | Việc                                                                                                 | Logic                                                                                                                                                                                                                                                                                                                                                                                  | Đầu ra                                                                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **B1 Code chết**     | export/hàm/file không ai gọi                                                                         | `knip`, `ts-prune`, grep tham chiếu, `arch:capabilities`, đồ thị module; đối chiếu danh mục đã biết (handoff 28/11 §7.B: R5, R20, budgets, pricing, R13, recurring, nit)                                                                                                                                                                                                               | danh sách _file:symbol → bằng chứng không ai gọi_                                                              |
| **B2 Luồng ma**      | code/comment mô tả luồng mà luật hiện tại **không còn sinh ra**                                      | với mỗi vòng lặp/nhánh xử lý "nhiều X", "trường hợp Y": tìm code **tạo** X/Y; không có ⟹ luồng ma. Đếm bản ghi dạng cũ trên DB seed/demo (SQL). Ví dụ đã biết: vòng thêm bước NEED 2..n ở `group-request-writer.service.ts` + comment "trưởng phòng có bước riêng" ở `group-need-routing.policy.ts` (hàm `planNeedSteps` chỉ trả một bước); `stepsStillWaiting` nhiều bước khi nộp lại | danh sách _nhánh → vì sao không tới được → số bản ghi cũ → đề xuất (xóa / giữ cho dữ liệu cũ / migration dọn)_ |
| **B3 Logic nửa vời** | tính năng có route nhưng thiếu bước, cờ không ai bật, cột không ai ghi (vd `closedReason = REMOVED`) | đối chiếu B1 + A1                                                                                                                                                                                                                                                                                                                                                                      | danh sách                                                                                                      |
| **B4 Bảng/cột thừa** | bảng, cột, enum không còn dùng                                                                       | grep Prisma model ↔ repo; migration drop cần Owner                                                                                                                                                                                                                                                                                                                                     | danh sách + migration đề xuất                                                                                  |

**Owner duyệt** từng dòng B (xóa / giữ / để sau) **trước khi xóa**.

## 4. Phần C — sửa (4b)

1. Từ `FINDINGS.md` (A) + danh sách B đã duyệt, chia gói sửa **không chung file**; mỗi gói có SPEC ngắn (mục lỗi, nguồn, test trước).
2. Code: Sonnet/Codex theo khuôn code prompt (luật bảo vệ: không đổi nghiệp vụ ngoài SPEC, refactor giữ kiểm, spec cạnh file + assert mã lỗi).
3. Mỗi gói: TDD đỏ → xanh, bộ kiểm nhanh, commit + push; **Opus review từng vòng** (vòng 2 bắt buộc) theo luật §1.
4. CI đầy đủ trên nhánh gộp: đỏ = nền − nợ đã sửa, **0 đỏ mới**. PR vào `dev`, Owner squash.

## 5. Phần D — API description cuối

Theo `Figma UI-UX/API-Integration/changes/maintenance.md` (handoff 30/11 §4): clone đúng sha `dev` sau C, sinh lại, `--check` exit 0, review Opus đối
chiếu code, commit Docs `main` (Owner push). Ghi mọi đổi contract của C cho FE/Mobile.

## 6. Thứ tự và cổng

```text
[dev đủ đợt 5,6,8,7 + CI nền] ─► A1…A7 song song ─► gộp FINDINGS + kiểm lại ─► Owner trả lời câu hỏi
                               └► B1…B4 song song ─► Owner duyệt danh sách xóa
─► C (gói sửa song song, review vòng 1+2) ─► CI đầy đủ, 0 đỏ mới ─► PR dev ─► D ─► lượt tài liệu cuối
```

| Cổng   | Điều kiện qua                                                                |
| ------ | ---------------------------------------------------------------------------- |
| A xong | mọi Critical/Required có đường kích hoạt + nhãn + đã được điều phối kiểm lại |
| B xong | Owner đã duyệt từng dòng                                                     |
| C xong | mọi gói review 2 vòng sạch; CI 0 đỏ mới; Critical = 0                        |
| D xong | `--check` exit 0, review đối chiếu sạch                                      |
