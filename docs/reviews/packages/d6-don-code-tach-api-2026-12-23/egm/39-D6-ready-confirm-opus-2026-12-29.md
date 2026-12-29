# Soát xác nhận gói Đợt 6, commit `3268b4019`

**Không còn Required.** Có **1 điểm Nên** (SPEC và PLAN lệch nhau ở một ca biên của người nhận) và **5 điểm Nhỏ**. Sửa bằng câu chữ, không cần đổi thiết kế. Tôi vẫn chỉ đọc: không chạy test, gate hay Postgres; có chạy lại `git merge-tree`.

R1–R3, N2–N11, S1–S6 đều đã sửa đúng trên chữ thật. N1 đúng luật Owner đã đồng ý, chỉ còn lệch ở ca C1 dưới đây.

## Nên

### C1. `itSideOf` ở PLAN khác SPEC khi người phụ trách chính là người báo
**Vị trí:** `PLAN-D6-M.md`, chú thích của `itSideOf`; `SPEC-D6-M.md` M4 khoản 3.

**Hai câu đang nói khác nhau:**
- PLAN: `substitute (khác người báo) → inCharge (khác người báo) → issue.assignedItAdminEmployeeId`.
- SPEC: chỉ _không có **cả hai**_ mới tới IT được giao phiếu.

**Ca 1:** Hà gửi phiếu lúc Quân phụ trách, nên phiếu giao cho Quân. Phòng chuyển sang Hà phụ trách, không ai làm thay. Hà nhắn.
- Theo SPEC: phía IT là Hà, chính người nhắn ⟹ không gửi.
- Theo PLAN: bỏ qua Hà, báo **Quân**, người không còn xử lý được phiếu (403 `NOT_IN_CHARGE`). Đây đúng kiểu báo nhầm mà khoản 3 muốn bỏ.

**Ca 2:** Tú làm thay phòng mình, Hà bị khóa tài khoản, phiếu giao cho Quân từ trước. Tú nhắn. PLAN báo Quân; SPEC đọc được hai nghĩa, vì có người làm thay nhưng đó là người báo.

Không VD nào phân biệt được hai ca này.

**Thay chú thích trong PLAN:**
> `/** SPEC M4 khoản 3: substitute !== null && substitute !== issue.reporterEmployeeId ? substitute : (inCharge ?? substitute ?? issue.assignedItAdminEmployeeId). Kết quả có thể là chính người báo; bước gửi bỏ qua theo khoản 4. Đọc thẳng itAdminsActingFor, vì assigneeOf không trả inCharge khi có người làm thay. */`

**Thêm vào cuối câu đầu khoản 3 của SPEC:**
> _IT được giao phiếu chỉ dùng khi phòng **không có ai** đang phụ trách hay làm thay. Người báo là IT duy nhất đang xử lý được phòng mình ⟹ không gửi (khoản 4)._

**Thêm một ca** (VD-M4j, hoặc vào bảng _Ca phải soát thêm_):
> _Phiếu của Hà giao cho Quân; phòng chuyển sang Hà phụ trách, không ai làm thay; Hà nhắn ⟹ 201, Quân không nhận, Hà không nhận._

Tôi đã thử công thức này trên giấy với các VD khác:

| VD | Người nhận |
| --- | --- |
| VD-M4d, M4e | Hà |
| VD-M4f | Quân |
| VD-M4g | Hà ở phiếu một; phiếu hai không gửi |
| VD-M4h | Hà, bị khoản 4 bỏ qua ⟹ MUT-M4e vẫn đỏ |
| VD-M4i | Hà ⟹ MUT-M4f vẫn đỏ |

Đừng viết hàm trả `null` khi người phụ trách là người báo: khi đó MUT-M4e sống sót ở VD-M4h.

## Nhỏ

- **C2. Lúc _gửi_ phiếu thì ca của Tú vẫn không báo Hà.** `SaasIssueNotifier.submitted` bỏ qua khi người được giao là người báo, nên Hà chỉ biết khi Tú nhắn, hoặc khi phiếu quá hạn phản hồi (lượt quét báo mọi IT đang xử lý được phòng). SPEC chỉ nói ba lời: nhắn, trả lời, mở lại. Nên ghi rõ để coder không phải đoán: _Thông báo lúc gửi phiếu giữ nguyên._ Nếu muốn báo Hà ngay lúc gửi thì đó là luật mới, cần hỏi Owner.
- **C3. PROMPT 2 dòng 27: commit ghi SHA nằm ở nhánh nào.** _Commit tài liệu riêng ngay sau đó_ đọc được là commit thẳng lên `int/d6`. Thay bằng: _Ghi SHA của commit gộp vào `PROGRESS-D6-M.md` bằng một commit trên nhánh lát M (vào `int/d6` ở mốc 2). SHA của chặng A cũng ghi ở đó, mục _Gộp dev_._
- **C4. PROMPT 2 dòng 36 (điểm 6) chưa có luật mới.** Thêm: _Người làm thay chính là người báo thì báo người đang phụ trách (VD-M4i)._ Sửa _đúng một thông báo_ thành _nhiều nhất một_, vì VD-M4g (phiếu hai) và VD-M4h không gửi gì.
- **C5. PROMPT 2 dòng 75 và 73.** _Chỉ sửa trong worktree của mình_ đứng sau dòng cho gộp ở `be-int-d6`, `be-int-d6-dev`. Thêm: _trừ việc gộp ở hai worktree nêu trên_.
- **C6. Đầu tệp còn ghi trạng thái cũ.**
  - `SPEC-D6-M.md:3`: _phần thêm này điều phối tự soát, chưa qua lượt soát độc lập_. Đổi thành: _phần thêm đã soát độc lập, [egm/38](egm/38-D6-ready-29-12-opus-2026-12-29.md) và lượt xác nhận_.
  - `PLAN-D6-HIJKL.md:3`: vẫn _0.14 (27/12/2026), theo H 0.9 … **Chưa giao**_, trong khi mục H2 đã viết lại theo SPEC-D6-H 1.0. Tăng lên 0.15, ghi _H2 theo SPEC-D6-H 1.0, giao Neon (`D29-21`)_.

## Readiness

| Gói | Kết quả | Ghi chú |
| --- | --- | --- |
| Mục 1c (gộp `dev`) | **Đạt** | |
| M4 _Báo lời nhắn_ | **Đạt** | Sửa C1 trước khi gửi, để coder không phải dừng ghi GAP |
| M5, phần khai mã thông báo | **Đạt** | Chỉ soát phần đổi |
| M1, M2, M3 | Không soát lại | Hai commit này không đổi |
| H2 | **Đạt** | |
| M6 | **Đạt** | |
| PROMPT 2 | **Đạt** | C3–C5 nên sửa cùng lượt |
| PROMPT 1 | **Đạt** | |

## Đã kiểm lại trên mã

- **Gộp `dev`:** mô phỏng với `3268b4019` vẫn ra đúng 8 tệp ngoài `docs/` và `ai-assist`, không xung đột. `ai-assist` giống hệt `dev`, nên lệnh kiểm mới ở bước 2 đúng. `PROMPT-D6-NEON.md` bị xóa sạch theo.
- **`FE-HANDOFF.md`:** bản ở `int/d6` mới hơn bản ở `int/d6-dev`. Câu _giữ bản `int/d6`, kiểm đủ ba dòng_ xử lý đúng.
- **Liên kết:** không có liên kết tương đối nào hỏng trong sáu tệp PLAN, SPEC, FE-HANDOFF tôi quét. `SPEC-D6.md` đã bỏ liên kết tới prompt Neon cũ.
- **VD-M4i dựng được:** luật chỉ định người làm thay không cấm người trong chính phòng đó; `withSubstitute` có sẵn trong `test/support`.
- **H2:** vị trí mới `invoice-reading/seller-name/` hết vòng nhập.
- **PROMPT 2, chạy CI tay:** `ci.yml` có `workflow_dispatch` và chạy toàn bộ khi gọi tay; `nightly.yml` nhận `ref`. Skill `be-quick-check` có trong repo.
- **PROMPT 1, khung lệch ngày:** `run.py` ở `coordinator/` nhập `iso.py` cùng thư mục và tệp đó có sẵn, nên cách chép mới dùng được.
