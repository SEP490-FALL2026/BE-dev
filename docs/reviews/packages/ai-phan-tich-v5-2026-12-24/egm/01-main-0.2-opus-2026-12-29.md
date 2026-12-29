# EGM ba vai chính, SPEC-ARA-V5 0.2 và PLAN-ARA-V5 0.2 (reviewer: Opus, chỉ đọc)

**Kết luận chung: chưa giao được.** Có 2 Critical và 15 Required.
- Bảng 3.3 không chép đúng luật BE.
- Bước một của prompt loại mất câu phủ định chung.
- Làm đúng hai chỗ này thì `tune-2/` còn tối đa 22/30 (đang 29/30), nên cả hai ứng viên đều trượt cổng "không giảm".

Bản đã đọc:
- AI-module `origin/main` `402b1e6`. So với `aa3d39e` chỉ khác 4 tệp tài liệu, mã AI không đổi.
- BE `origin/feat/ai-g4-fix` `f6c8ca475`, chưa nằm trong `origin/dev` ở bản cục bộ.

Ký hiệu: **[mã]** kiểm trên mã hoặc dữ liệu đã lưu; **[suy]** suy luận. `postcheck` = `analysis-postcheck.policy.ts`; `holding` = `analysis-holding.policy.ts`.

## Vai 1: Design (D-)

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| D-1 | **Critical** | SPEC 3.3 dòng 66, 70 | "Bảng này chép từ luật BE đang chạy" là sai với `SAME_GROUP_HELD`. BE chỉ bỏ câu của _người khác_ (`postcheck:142`) và nhận `AFFIRMED` mọi chủ ngữ còn lại (`:153`); SPEC-G4-FIX §A3 cũng vậy. Bảng lại cho `DEPARTMENT` + `HAS` / `HAS_NOT` ⟹ `SILENT`. Nhãn cũ trái bảng: `HO-ARA-02`, `07`, `12`, `13`, `16`, `27`, `28` và `TN-ARA-13` (_Nhóm đang giữ Arcline Map_ ⟹ `CONSISTENT`; _We do not currently hold any diagramming tool_ ⟹ `CONTRADICTS`). R4 đang ra đúng cả tám. **[mã]** | Dòng `SAME_GROUP_HELD`: `CONSISTENT` = `SELF` hoặc `DEPARTMENT` + `HAS`; `CONTRADICTS` = `SELF` hoặc `DEPARTMENT` + `HAS_NOT`. Bỏ câu "chép từ luật BE", trỏ sang bảng đối chiếu bên dưới. |
| D-2 | **Critical** | PLAN P2 mục 1 (dòng 38); SPEC 3.1, 3.2 (`quote` = "Câu nhắc công cụ") | Bắt câu phải có đúng tên công cụ thì mất câu phủ định chung. BE có luật riêng giữ loại này (`resolveGeneralRelation`, `postcheck:245-254`, `D22-55`). Nhãn `HO-ARA-02`, `09`, `13`, `16` là `CONTRADICTS` mà câu không có tên (_Phòng em không có công cụ nào để…_). **[mã]** Gộp D-1 và D-2: `tune-2/` mất 8 mục, còn tối đa 22/30. | Thêm ngoại lệ vào bước một và nghĩa của `quote`: câu phủ định việc có **mọi** công cụ cùng loại (_chưa có phần mềm vẽ sơ đồ nào_, _do not hold any … tool_) vẫn được trích, `claim = HAS_NOT`. Thêm một VD và một ví dụ trong prompt. |
| D-3 | Required | SPEC 3.3 dòng 68 | "Người nói bất kỳ trừ `NOT_A_TOOL`" gồm cả `OTHER` và `NOT_MENTIONED`. BE xóa câu của khách hàng, đối tác (`postcheck:167`, `:133`) và câu không có tên với fact này (`:246`). **[mã]** | `EQUIVALENT_ASSESSED` chỉ nhận `SELF`, `DEPARTMENT`. |
| D-4 | Required | SPEC 3.2 | Nghĩa của `about`, `claim` đọc được nhiều cách. (a) _Không dùng X_: `D22-57` và `postcheck:151` ⟹ `SILENT`, nhưng `claim` không có chỗ cho nó, dễ thành `HAS_NOT`. (b) _Phòng mình có người đang dùng Kestwin_ (`H2-ARA-44`, nhãn `CONSISTENT`): `DEPARTMENT` hay `OTHER`? (c) _Nhân sự mới chua được cấp DeskFlow_ (`TN-ARA-20`, nhãn `CONTRADICTS`): `SELF` hay `OTHER`? (d) _đang dùng_ có phải `HAS`? **[mã, nhãn]** | Ghi vào 3.2: `SELF` = người xin hoặc người được xin cho; `DEPARTMENT` = phòng, nhóm, _we_, người trong phòng; `OTHER` = khách hàng, đối tác, nhà cung cấp, đồng nghiệp không thuộc yêu cầu. `HAS` = có, giữ, đang dùng, được cấp. `HAS_NOT` = chưa có, chưa được cấp, không còn, đã bị thu hồi. Chỉ _không dùng / không cần / không muốn_ ⟹ `NONE`. |
| D-5 | Required | SPEC 3.1 đối với 3.4 và PLAN dòng 22 | 3.4 nói giữ nguyên `pairs`, 3.1 lại đổi thứ tự ô của `pairs`. PLAN để yên `readings` vì "gói này không đo phần đó", nhưng `pairs` cũng không được đo: cổng SPEC-G4 §1.1 chỉ kiểm trích dẫn của `pairs`. AI thô hiện đúng 9/15 mục `pairs` ở ba bộ. **[mã, dữ liệu]** | **Không đổi `pairs`** ở cả P và T: bỏ ở 3.1, VD-8, P1. Ghi rõ T chỉ đổi `relations`. |
| D-6 | Required | SPEC §5 | Cổng chọn yếu hơn cổng cuối. Cổng cuối đòi ≥ 90 % **từng ô**, sai chiều = 0, recall từng loại ≥ 80 %, trích dẫn lỗi = 0, cặp chèn lệnh hỏng = 0. `holdout-2/` ca thuận có `NEW` 74 mục, `REUSED` 20. `NEW` cần 67/74. Có thể đạt 85/94 mà `NEW` chỉ 65/74 = 87,8 %. `tune-3/` đang có 3 kết luận sai, SPEC không đòi về 0. **[dữ liệu]** | Điều kiện `tune-3/`: ≥ 85/94, `NEW` ≥ 67/74, `REUSED` ≥ 18/20, sai chiều 0, trích dẫn lỗi 0, cặp chèn lệnh hỏng 0, recall mỗi loại ≥ 80 %. |
| D-7 | Required | SPEC §4, §5, `check-1/` | Chưa biết trần của BE trên câu mới. Ở `holdout-2/`, AI đúng hết cũng chỉ được 89/94. `check-1/` dồn 40 mục khó vào 60 mẫu nên trần có thể dưới 90 %, khi đó không ứng viên nào đạt được. **[suy]** | Trước khi khóa `check-1/`: đưa **nhãn** làm câu trả lời AI, chạy `postCheck` (không gọi AI). Trần dưới 95 % ⟹ thay câu. Ghi trần vào báo cáo. |
| D-8 | Nit | SPEC §2 | Bảng kiểu lỗi không cho biết kiểu nào quyết định cổng. Trong 17 mục mất vì AI ở `holdout-2/`: F 6, C 4, D 3, B 3, E 1, **A 0**. Kiểu A nhiều nhất (21) nhưng BE tự cứu ở bộ này. **[tính, suy]** | Thêm cột "Mất sau BE ở `holdout-2/`"; ưu tiên F, C, D (đủ 13). |
| D-9 | Nit | SPEC §5 "Cả hai đạt ⟹ chọn P" | Dư địa nhỏ, `holdout-3/` dùng một lần, nên bỏ một T cao điểm hơn là rủi ro. | Chọn bên điểm cao hơn; chênh ≤ 2 mục thì chọn P. |
| D-10 | Nit | SPEC §7 | `quote` đứng trước nghĩa là `null` đã chốt `SILENT`. Cả 6 lỗi kiểu F đều là AI trả `SILENT`, nên đổi thứ tự có thể làm F nặng hơn. **[suy]** | Ghi thành rủi ro; báo riêng số F của P và T. |
| D-11 | Nit | Deploy | `fingerprintOf` không chứa phiên bản prompt (`analysis-context.policy.ts:171-176`), và `scan` bỏ qua đối tượng đã có bản phân tích (`admitPage`). Yêu cầu đang mở giữ kết quả v4 sau khi deploy v5. **[mã]** | Ghi vào việc deploy: chấp nhận, hoặc tăng `ANALYSIS_CONTEXT_VERSION` bằng PR riêng. |

**Kết luận vai Design:** không đạt, vì D-1 và D-2. Hướng hai ứng viên vẫn dùng được sau khi sửa bảng.

## Vai 2: Codebase Details (K-)

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| K-1 | Required | PLAN P1 dòng 25 | Bảo coder chạy `tests/test_grammar_contract.py`, nhưng cả tệp mang `pytestmark = pytest.mark.modal` (dòng 20) và cần app GPU, trong khi PLAN dòng 90 cấm `-m modal`. Repo không có bộ chuyển schema, dịch vụ không trả grammar ra, nên không có chỗ "so thứ tự trong grammar". **[mã]** | Bỏ bước này khỏi việc của coder. Thêm vào tệp modal đó một phép so thứ tự khóa của `json.loads(rawResponse)`; điều phối chạy ở lượt khói trước khi đo. |
| K-2 | Required | PLAN P2, T1, T2 | Thiếu tệp test phải đổi. Phiên bản prompt khóa ở `tests/test_analysis_app.py:66`, `:178`, `tests/test_app.py:50`, `tests/test_prompts.py:150`; PLAN chỉ nêu `test_prompts.py`. Với T còn vỡ: `test_schema_v2.py` (`…closed_enums…`, `…golden_answer_fits_the_schema…`), `test_analysis_app.py:73` (`rawResponse` bằng `parsed`), `:189` (dùng `rawResponse` của golden làm câu trả lời model), `:169-174` (prompt phải chứa `SILENT`…). **[mã]** | Liệt kê từng test và kỳ vọng mới. Ghi rõ: **không sửa** `tests/fixtures/contract_v2/`; test của T dùng câu trả lời model dựng riêng. |
| K-3 | Required | PLAN P2 (ví dụ) | Ba ví dụ của v4 dạy trái luật: `R001` _có dùng Sketch đâu_ ⟹ `CONTRADICTS` (trái `D22-57`); `R002` _chưa được cấp Jira_ với fact của phòng ⟹ `CONTRADICTS` (trái `D22-64`); `R003` `EQUIVALENT_ASSESSED` có nhãn "Đang giữ Figma." ⟹ `CONSISTENT`. Phần luật v4 dòng 82-87 cũng coi _không dùng_ là _trái_. Ví dụ dùng nhãn "Đang giữ …", trong khi `holdout-2/` dùng dạng `modelToolLabel` là `Velnori 201 (plan: …)`. **[mã]** | PLAN nêu ba ví dụ phải thay, bỏ _không dùng_ khỏi luật `CONTRADICTS`, và mỗi ngôn ngữ có ít nhất một nhãn dạng `Tên (plan: Gói)`. |
| K-4 | Required | PLAN §4 "Công cụ… SPEC-G4 §2.4" | Công cụ đó không ra được số của SPEC. Nó từ chối cả phần Phân tích của `holdout-2/` (`DUPLICATE_LABEL_RELATION_KEY`, `h2/score-1.txt`), và mẫu số của nó là 31 và 34, không phải 33 và 30. Số 33 / 30 / 94 là của script điều phối `coordinator/2026-12-24/tools/g4-r5/h2ana.ts`. Script này trỏ tới worktree `rv-ai-g4` và `ai-fix-g2-audit`, `replay.sh` trỏ tới `be-ai-diag`; cả ba không còn trong `worktrees/`. **[mã]** | Chọn công cụ khóa sau khi sửa lỗi. Chấm lại câu trả lời v4 đã lưu bằng nó, lấy số đó làm mốc rồi viết lại ngưỡng §5. Ghi lệnh, SHA, đường dẫn vào PLAN §4. |
| K-5 | Required | SPEC 3.5 | Bảng "Lọt" của REVIEW-R4 gộp bảy nhánh trong ba dòng chữ, không có chỗ sửa hay ca phân biệt. Mã đột biến chỉ có ở `coordinator/…/g4-r5/mut.py`, `surv.py`, coder không có. Coder đếm được bảy nhưng không biết "đúng đột biến đó" là gì. **[mã]** | Chép bảng _Bảy nhánh_ bên dưới vào SPEC 3.5, thêm ca phân biệt cho bốn nhánh Hóa đơn. |
| K-6 | Nit | `analysis_max_tokens` | 150 mỗi mục đủ nhưng sát: 100 token trích, cộng khóa, hai nhãn và xuống dòng. Trần dùng chung cả câu trả lời; ca `grammar-max` dùng 1.379 trên 5.900. **[mã, suy]** | Giữ 150; `test_max_tokens_follows…` đã khóa số, không cần test mới. |
| K-7 | Nit | PLAN §6 mục 2 | Repo không có bộ đếm token nên coder không "đo số token" được. Yêu cầu nhóm gửi **một** Request, tối đa 12 fact (`composeGroup`), không phải 10 Request. Cửa sổ là 32.768. **[mã]** | Test giới hạn số ký tự của `SYSTEM_PROMPT` (≤ 1,5 lần v4); điều phối đọc `promptTokens` khi đo. |
| K-8 | Nit | SPEC dòng 4; PLAN P3 | `origin/main` nay là `402b1e6`. README ghi `ara-prompt-v2` ở hai chỗ (dòng 30 và 84). | Cập nhật SHA; nêu cả hai dòng. |

**Đã kiểm, đúng:**
- **Thứ tự khóa có tác dụng.** `modal_app.py:185` gửi schema thẳng, không sắp khóa. Câu trả lời lưu ở `eval/reports/2026-11-30-w5-smoke.cases.jsonl` ra `readings → relations → pairs → questions` và `relation → quote`: đúng thứ tự schema, không phải bảng chữ cái. Đổi thứ tự trong dict sẽ đổi thứ tự sinh chữ. **[dữ liệu; phần bộ giải mã là suy]**
- **Hợp đồng v2 không đổi hình.** BE coi `promptVersion` là chuỗi bất kỳ (`ai-contract-v2.types.ts:124`), chỉ lưu `rawResponse` và không phân tích nó. `ara-prompt-v5t` qua được. Golden giữ `ara-prompt-v1`, hash không đổi.
- BE không gửi `TERM`. Không nơi nào nhập `access_request_analysis_v2`, `v3`. Nhật ký chỉ ghi số liệu.

**Kết luận vai Codebase Details:** không đạt; năm điểm Required đều sửa được trong tài liệu.

## Vai 3: Implementation Readiness (R-)

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| R-1 | Required | SPEC §4 đối với PLAN dòng 90, 44 | SPEC cho coder đọc ba bộ đã lộ; PLAN cấm đọc `.dev/`, nơi chứa `tune-2/` và `holdout-2/`. `tune/` cũng không có trên `origin/main`, chỉ ở nhánh `test/ai-fix-audit-1218` (`019cf09`). Test quét ví dụ trùng câu vì vậy không có tệp để đọc. **[mã]** | Điều phối đưa `labels.json` của ba bộ (dữ liệu tổng hợp) vào `eval/ai-fix/access_request/{tune,tune-2,tune-3}/` trước P1. Test quét cả ba, so sau khi gộp khoảng trắng và hạ chữ thường. |
| R-2 | Required | PLAN T2 | `AnalysisModelOutput` không có trường. Chưa nói `quote` rỗng hay toàn khoảng trắng xử lý ra sao, `expected_keys` chạy trên lớp nào. | Viết đủ: `RelationClaim { quote: Quote; about; claim }`; `AnalysisModelOutput { readings: dict[RequestRef, Reading]; relations: dict[RelationKey, RelationClaim]; pairs: dict[PairRef, PairReading]; questions }`, `extra="forbid"`; `expected_keys` chạy trên lớp này. `quote` là `null` hoặc `strip()` rỗng ⟹ `SILENT`. |
| R-3 | Required | SPEC §6, VD-6, VD-7, MUT-4 | `relation_of` chỉ trả quan hệ, không trả `quote`, nên VD-6 kiểm qua hàm này thì MUT-4 **không đỏ**. VD-6 cũng không nói `quote` đầu vào khác `null`. Không VD nào giữ `quote = null` + `SELF` + `HAS` ⟹ `SILENT`. | VD-6 chạy qua `parse_analysis`, `quote` đầu vào là một câu thật. Thêm VD-11: `quote = null`, `SELF`, `HAS` ⟹ `SILENT`, và MUT-5 bỏ luật đó ⟹ VD-11 đỏ. VD-7 ghi tay các ô khác `SILENT`, không tính lại từ mã. |
| R-4 | Required | SPEC §6, VD-1 → VD-5 | Năm VD cần AI thật nên coder không kiểm được, mà quy trình đòi mỗi VD có test. Câu của VD-1, 2, 3 lấy từ `holdout-2/`, VD-4 từ `tune-2/`, nên không thể nằm ở `check-1/` như VD-1 ghi (§4 cấm trùng câu). **[dữ liệu]** | Cột Test ghi "điều phối đo" kèm mã mẫu: `H2-ARA-33`, `H2-ARA-10`, `H2-ARA-45`, `HO-ARA-38`, `H2-ARA-37`. Ghi rõ coder không viết test cho năm VD này. |
| R-5 | Required | PLAN T2, bản giả `_stub_analysis` | "Phải trả hình mới" mà không nêu giá trị. `runner.py:61-69` hiện trả `CONSISTENT` hoặc `SILENT`. | Đang giữ: `quote = tên`, `SELF`, `HAS`. Còn lại: `null`, `NOT_MENTIONED`, `NONE`. |
| R-6 | Required | PLAN bước 0 | "Sửa bốn lỗi công cụ chấm" không có mô tả, tệp hay test. `check-1/` và `holdout-2/` thiếu `case-map.json`, tệp chế độ `REPORT` đọc (`score-ai-audit-metadata.ts:118`). Lỗi thứ tư là điều phối thiếu tham số, không phải lỗi mã. **[mã]** | Viết prompt riêng cho công cụ: khóa thêm `factId` khi một người có hai fact cùng loại; làm mới phiên đăng nhập; soát lại nhãn `person`. Điều phối thêm `case-map.json` cho hai bộ. |
| R-7 | Nit | SPEC 3.3, ứng viên P | "`SILENT` ⟹ `quote = null`" không có mã nào ép ở P. Vô hại vì BE xóa (`postcheck:301`). **[mã]** | Ghi: P chỉ dặn trong prompt, không thêm mã. |
| R-8 | Nit | PLAN VD-8 | Test chỉ so `relations`, SPEC đòi cả `pairs`. | Hết nếu theo D-5. |

**MUT:** MUT-1, 2, 3 đỏ đúng như ghi; MUT-4 không chắc đỏ (R-3).

**Kết luận vai Readiness:** không đạt; coder sẽ phải dừng ở P1 (K-1) và ở test quét ví dụ (R-1).

## Bảng đối chiếu tổ hợp (3 fact × 5 `about` × 6 `claim`)

`C` = `CONSISTENT`, `X` = `CONTRADICTS`, `S` = `SILENT`. Ô ghi _SPEC / BE_. Vế BE là kết quả BE giữ khi AI đưa kết luận đó và câu viết rõ. Khi SPEC ra `S`, BE không tự dựng kết luận (`postcheck:301`).

| Fact | `about` | `HAS` | `HAS_NOT` | `ASSESSED` | `NOT_ASSESSED` | `ASKS`, `NONE` |
| --- | --- | --- | --- | --- | --- | --- |
| `SAME_GROUP_HELD` | `SELF` | C / C | X / X | S / S | S / S | S / S |
| | `DEPARTMENT` | **S / C, lệch** | **S / X, lệch** | S / S | S / S | S / S |
| | `OTHER` | S / S (1) | S / S (1) | S / S | S / S | S / S |
| | `NOT_A_TOOL`, `NOT_MENTIONED` | S / S (2) | S / S (3) | S / S | S / S | S / S |
| `DEPT_HAS_EQUIVALENT` | `SELF` | C / C | S / S | S / S | S / S | S / S |
| | `DEPARTMENT` | C / C | X / X | S / S | S / S | S / S |
| | `OTHER` | S / S (1) | S / S | S / S | S / S | S / S |
| | `NOT_A_TOOL`, `NOT_MENTIONED` | S / S (2) | S / S (3) | S / S | S / S | S / S |
| `EQUIVALENT_ASSESSED` | `SELF`, `DEPARTMENT` | S / S | S / S | C / C | X / X | S / S |
| | `OTHER` | S / S | S / S | **C / S, BE xóa** (1) | **X / S, BE xóa** (1) | S / S |
| | `NOT_MENTIONED` | S / S | S / S | **C / S, BE xóa** | **X / S, BE xóa** | S / S |
| | `NOT_A_TOOL` | S / S | S / S | S / S | S / S | S / S |

1. BE chỉ nhận ra _khách hàng, đối tác, nhà cung cấp, they…_ (`holding:73`). Với _đồng nghiệp_, BE không chặn, nên AI phải tự ra `S`.
2. BE không nhận ra tên dự án hay tên cột: `H2-ARA-32`, `33`, `34` còn kết luận sai sau R4. Ba mẫu này là suy từ mã.
3. Phủ định chung không nêu tên: BE giữ `X` cho hai fact đầu (D-2).

**BE còn xóa kết quả đúng của bảng khi:**
- câu có _không cần / không muốn / không dùng_ cùng mệnh đề (`H2-ARA-13`, `14`, `15`);
- câu _trái_ không có từ phủ định, ví dụ _đã bị thu hồi_ đứng riêng;
- một mệnh đề có hai công cụ, một có một không (`H2-ARA-41`, phần Velnori);
- câu trích là câu hỏi, hoặc trùng nhãn mà không phải trọn câu;
- `CONSISTENT` cho phần mềm trùng tên phần mềm đang xin (`repeatsRequestedApplication`).

BE không lật chiều nào: khác chiều thì về `SILENT` (`postcheck:170`, `D23-6`).

## Bảng số tính lại

Tính từ `raw/*.jsonl` và `labels.json` đã lưu, không gọi AI.

| Con số | SPEC | Tính lại |
| --- | --- | --- |
| AI thô `tune/`, `tune-2/`, `holdout-2/` | 21/33, 17/30, 71/94 | Khớp. `tune-2/` 30 mục gồm 1 mục ca lỗi (`HO-ARA-20`), nên không cùng mẫu số "ca thuận" |
| Tổng mục sai và chia kiểu | 48 = 21+6+5+3+4+6+3 | Khớp; tôi tự phân loại lại, ra cùng số |
| Mất vì AI ở `holdout-2/`, cần cứu | 17, cần 13 | Khớp: 89 − 72 = 17; 85 − 72 = 13 |
| Dư địa | 4 trên 94 | Khớp ở số gộp. Theo ô `NEW` chỉ còn 2 (trần 69/74, cần 67) nếu cả 5 mục BE bỏ đều ở `NEW`; 4 mục tôi lần được đều ở `NEW` **[suy]** |
| Trần `tune/` 30/33 | 3 mục không tới được | `TN-ARA-06`, `11`, `19`: nhãn trái `D22-57`, `D22-64`. Nên bỏ khỏi mẫu số |
| `tune-2/` nếu theo đúng bảng 3.3 và bước một | "không giảm" (29/30) | **Tối đa 22/30** |
| Số lần gọi AI một vòng | khoảng 400 | (32 + 40 + 78 + 60) × 2 = 420. Chưa tính chạy lại ứng viên được chọn (210), vòng hai (420), ba lượt `holdout-3/` |
| Hóa đơn sau R4 | 883 lên 947 trên 1.103 | 80,1 % lên 85,9 %. Số 85,7 % đứng cạnh là phép đo khác (965/1126), không nên đặt chung một câu |
| Xác suất qua ngưỡng nếu độ đúng thật là 90 % | không nêu | `check-1/` (54/60) 61 %; `tune-3/` (85/94) 53 %. Nếu thật 95 %: 97 % và 98 % (mô hình nhị thức) |

**Ngưỡng có chọn được không:** được, sau khi sửa D-1, D-2, D-6, D-7, K-4. Ở bản 0.2 thì không, vì "`tune-2/` không giảm" mâu thuẫn với bảng 3.3.

## Bảy nhánh thiếu test (để chép vào SPEC 3.5)

| # | Chỗ | Đột biến | Ca phân biệt |
| --- | --- | --- | --- |
| 1 | `postcheck`, `fallbackRelationForClause` | `EQUIVALENT_ASSESSED` luôn trả `CONTRADICTS` | _Đối tác chưa hoàn tất đánh giá Figma_, AI nói _trái_ ⟹ `SILENT` |
| 2 | `analysis-negation`, `negatesDesireOrUse` | luôn dùng `DESIRE_USE_MARKED` | _Em chua quen Figma_, fact đang giữ, AI nói _trái_ ⟹ `SILENT` |
| 3 | `analysis-negation`, `DESIRE_USE_MARKED` | bỏ nhóm từ đệm (`còn`, `hề`, …) | _Em không còn muốn Figma_, AI nói _trái_ ⟹ `SILENT` |
| 4 | `invoice-repair` (W3) | bỏ dòng nhận mã tiền ba chữ sau mô tả | cần dựng |
| 5 | `invoice-repair` (W3) | bỏ ký hiệu tiền sau mô tả | cần dựng |
| 6 | `invoice-row` | dòng có gạch đứng luôn trả `false` | cần dựng |
| 7 | `invoice-row` | gặp tiêu đề bảng khác mà không tắt `active` | cần dựng |

Ca 1 đến 3 tôi lần theo mã, chưa chạy.

## Cách nhỏ hơn, và phần làm ngay không cần AI

- **Cách nhỏ nhất còn cơ hội đạt 90 %:** giữ hai ứng viên (`D24-46`), nhưng chỉ đổi `relations`, không đụng `pairs`. Prompt tập trung vào F, C, D (đủ 13 mục), rồi B. Không thêm luật cho kiểu A.
- **Làm ngay:** sửa bảng 3.3; dựng `check-1/` và đo trần bằng nhãn; đưa ba bộ vào repo; sửa công cụ rồi chấm lại v4 làm mốc; toàn bộ P1 → P3, T1 → T3 (unit); bảy test ở BE sau khi Gói 4 vào `dev`.

## Điểm cần Owner chốt

1. **Phạm vi gọi AI:** xin phép cho cả gói, không chỉ một vòng. Một vòng 420 lần; nếu phải chỉnh thêm thì khoảng 1.050 đến 1.260 lần, cộng ba lượt `holdout-3/`.
2. **Hóa đơn vẫn chặn deploy:** Phân tích đạt 90 % thì Hóa đơn mới khoảng 85,9 %, nên theo `D21-5` vẫn chưa deploy được AI. Owner cần biết trước khi dành thời gian cho gói này trước buổi bảo vệ 08/01/2027.

Việc sửa bảng 3.3 không cần hỏi: luật đã có ở SPEC-G4-FIX §A3, `D22-55`, `D22-57`, `D22-64`.

## Chưa soát được

- Không chạy `postCheck`, test, ruff hay replay. Cột BE của bảng đối chiếu là đọc mã; số "qua BE" 27, 29, 72 và trần 30, 30, 89 lấy từ tài liệu, chỉ kiểm bằng phép cộng trừ.
- Mới lần được 4 trong 5 mục BE bỏ khi AI đúng hết (`H2-ARA-13`, `14`, `15`, `41`); mục thứ năm chưa rõ.
- Không kiểm mã nguồn `llama.cpp` (không gọi mạng); kết luận về thứ tự khóa dựa trên câu trả lời đã lưu.
- Không mở bộ giữ kín cuối, nên không biết số mẫu và tỷ lệ `NEW` / `REUSED` của nó.
- `check-1/` chưa có để soát. Chưa dựng ca phân biệt cho bốn nhánh Hóa đơn. Chưa soát phần Hóa đơn và Trần.
