# PLAN — Gói AI Phân tích v5

- **Bản:** 1.4 (29/12/2026), theo [SPEC-ARA-V5](SPEC-ARA-V5.md) 1.4. **SPEC thắng PLAN** về hành vi. Đọc mã ở AI-module `origin/main` `402b1e6`.
- **Nhánh AI-module** từ `origin/main`: `feat/ara-v5-p` (ứng viên P), `feat/ara-v5-t` (ứng viên T, tách từ P). Chỉ một nhánh được mở PR. Worktree đặt ở `D:/FPT/FALL2026/worktrees/ai-ara-v5/`.

## 1. Trình tự

| Bước | Ai | Bắt đầu khi |
| --- | --- | --- |
| 0a. Chép ba `labels.json` từ `coordinator/2026-12-29/ara-v5-mau/{tune,tune-2,tune-3}/` vào `eval/ai-fix/access_request/`, commit đầu của `feat/ara-v5-p` | Coder | Ngay |
| 0b. Dựng `check-1/`, đo trần, khóa | Điều phối | Ngay, song song với coder |
| 0c. Sửa công cụ chấm (mục 4) | Coder | Sau T3 |
| 0d. Sáu test ở BE (SPEC 3.5) | Coder, nhánh `feat/ai-90` | Sau `SPEC-INV-90` |
| 0e. Chặn câu chèn lệnh ở BE (SPEC 3.6) | Coder, nhánh `feat/ai-90` | Sau 0d |
| 1. P1 → P3 | Coder | Sau 0a |
| 2. T1 → T3 | Coder | Sau P3 |
| 3. Đo hai ứng viên | Điều phối | Sau 0b, 0c, 2 và Owner cho gọi AI |
| 4. Chọn, hoặc chỉnh thêm đúng một vòng | Điều phối, coder | Sau 3 |
| 5. `holdout-3/`, cùng lượt với Hóa đơn | Điều phối | Ứng viên đạt, `SPEC-INV-90` đã vào `dev`, Owner cho phép |

## 2. Ứng viên P

**P1 — thứ tự ô** (`src/ai_service/schema_v2.py`, `tests/test_schema_v2.py`)

- Trong `analysis_schema`, dict của `relations` đặt `quote` trước `relation`. `readings`, `pairs` **không đổi**.
- Test VD-8: `list(schema["properties"]["relations"]["properties"][key]["properties"]) == ["quote", "relation"]`; `pairs` vẫn `["relation", "quoteA", "quoteB"]`. MUT-3.
- Bộ sinh chữ giữ thứ tự khóa của schema: đã thấy ở câu trả lời lưu ngày 30/11. `tests/test_grammar_contract.py` cần GPU nên **coder không chạy**; chỉ thêm vào đó một phép so thứ tự khóa của `json.loads(rawResponse)`. Điều phối chạy ở lượt khói.

**P2 — prompt** (`src/ai_service/prompts/access_request_analysis_v5.py` mới; đổi import ở `app.py`, `app_v2.py`)

```python
PROMPT_VERSION = "ara-prompt-v5"
SYSTEM_PROMPT: str
def user_message(request: AnalysisRequest) -> str: ...
def build_messages(request: AnalysisRequest) -> list[dict[str, str]]: ...
```

Chép v4, chỉ viết lại mục 2 (`relations`) và phần `relations` của các ví dụ:

1. Tìm câu nhắc công cụ trong `label`. BE gửi các dạng `Tên`, `Tên (plan: Gói)`, `Tên (aliases: a, b)`, và có thể có cả hai phần trong ngoặc; các bộ mẫu cũ còn dạng _Đang giữ Tên_. Tên khác trong `aliases` cũng tính. **Nghĩa của fact lấy từ `code`, không lấy từ chữ trong `label`.** **Ngoại lệ:** câu phủ định việc có mọi công cụ cùng loại cũng tính. Không có câu nào, hoặc tên đó là tên dự án, gói thầu, cột, thư mục ⟹ `SILENT`.
2. Câu đó nói về ai và nói gì; ra quan hệ theo bảng 3.3, viết riêng từng `code`.
3. Nêu hạn chế của công cụ đang giữ không phải phủ định. _Không dùng_, _không cần_, _không muốn_ ⟹ `SILENT`: **xóa** các cụm này khỏi luật `CONTRADICTS` của v4.
4. Nhiều công cụ trong một đoạn ⟹ chỉ xét câu nhắc công cụ của `label`, trích đúng câu đó.
5. Giữ nguyên đoạn chống lệnh chèn, luật trích nguyên văn, mục 1, 3, 4.

**Thay ba ví dụ sai:** `R001` (_có dùng Sketch đâu_ ⟹ _trái_), `R002` (_chưa được cấp Jira_ với fact của phòng ⟹ _trái_), `R003` (`EQUIVALENT_ASSESSED` có nhãn _Đang giữ Figma_). Ví dụ mới phủ F, C, D, B; mỗi ngôn ngữ có ít nhất một nhãn dạng `Tên (plan: Gói)` và một nhãn **tên trần** cho `DEPT_HAS_EQUIVALENT`; có một ví dụ `aliases`; có một câu gồm cả _không dùng_ lẫn _chưa được cấp_ ⟹ _trái_.

Test phải sửa vì khóa phiên bản: `tests/test_analysis_app.py:66`, `:178`; `tests/test_app.py:50`; `tests/test_prompts.py:10` (nhập), `:150`. Test mới:

- Tách từng câu của `reason`, `replyNote` trong `labels.json` của ba bộ, gộp khoảng trắng, hạ chữ thường; không câu nào từ bốn từ trở lên được nằm trong `SYSTEM_PROMPT`.
- `len(SYSTEM_PROMPT)` không quá 1,5 lần v4.

**P3 — kiểm:** `uv run pytest -q --basetemp=./.pytest_temp`, `uv run ruff check src tests`; README hai chỗ ghi phiên bản prompt (dòng 30, 84). Xóa `access_request_analysis_v2.py`, `v3.py`: không nơi nào nhập.

## 3. Ứng viên T

**T1 — schema trong** (`schema_v2.py`)

```python
ABOUT = ["SELF", "DEPARTMENT", "OTHER", "NOT_A_TOOL", "NOT_MENTIONED"]
CLAIM = ["HAS", "HAS_NOT", "ASSESSED", "NOT_ASSESSED", "ASKS", "NONE"]
# relations[key] = {"quote", "about", "claim"}, đúng thứ tự này; analysis_max_tokens giữ nguyên
```

**T2 — đổi ra quan hệ** (`src/ai_service/relation_claims.py` mới, `parsing_v2.py`)

```python
RelationValue = Literal["CONTRADICTS", "CONSISTENT", "SILENT"]

class RelationClaim(BaseModel):  # extra="forbid"
    quote: Quote  # kiểu của contract_v2, cho phép None
    about: Literal["SELF", "DEPARTMENT", "OTHER", "NOT_A_TOOL", "NOT_MENTIONED"]
    claim: Literal["HAS", "HAS_NOT", "ASSESSED", "NOT_ASSESSED", "ASKS", "NONE"]

class AnalysisModelOutput(BaseModel):  # extra="forbid"
    readings: dict[RequestRef, Reading]
    relations: dict[RelationKey, RelationClaim]
    pairs: dict[PairRef, PairReading]
    questions: dict[QuestionSlot, Annotated[str, StringConstraints(min_length=1, max_length=200)]]

def relation_of(fact_code: str, claim: RelationClaim) -> RelationValue: ...
def parse_analysis(raw: str, context: AnalysisContext) -> tuple[AnalysisParsed | None, ParseStatus]: ...  # chữ ký không đổi
```

- `parse_analysis`: kiểm hình và `expected_keys` trên `AnalysisModelOutput`, rồi dựng `AnalysisParsed`. Mã fact lấy qua `relationTasks[].factId`.
- `quote` là `None` hoặc chỉ có khoảng trắng ⟹ `SILENT`. `SILENT` ⟹ `quote = None`. Không sửa hay cắt đoạn trích.
- Fact có mã khác ba mã công cụ ⟹ `SILENT`; test khóa. BE không gửi `TERM`.
- Bản giả `_stub_analysis` (`runner.py:61`): đang giữ ⟹ `quote` là tên, `SELF`, `HAS`; còn lại ⟹ `None`, `NOT_MENTIONED`, `NONE`.
- Test: VD-6, 7, 9, 10, 11; MUT-1, 2, 4, 5, 6.

Test vỡ và cách sửa:

| Test                                                                      | Kỳ vọng mới                                                                                                            |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `test_schema_v2.py`, ca _closed enums_ và _golden answer fits the schema_ | dùng câu trả lời **của model** dựng riêng, có `about`, `claim`; golden của hợp đồng không còn là câu trả lời của model |
| `test_analysis_app.py:73`                                                 | `rawResponse` là chữ của model, không còn bằng `parsed`                                                                |
| `test_analysis_app.py:169-174`                                            | prompt chứa đủ giá trị `ABOUT`, `CLAIM` thay cho ba quan hệ                                                            |
| `test_analysis_app.py:189`                                                | dùng câu trả lời của model dựng riêng                                                                                  |
| `test_analysis_app.py`, hai ca `SCHEMA_MISMATCH` dựng từ golden           | dựng lại từ câu trả lời của model; để nguyên thì vẫn xanh nhưng vì lý do khác                                          |

**Không sửa** `tests/fixtures/contract_v2/`.

**T3 — prompt:** mục 2 hỏi hai câu nhỏ thay cho quan hệ, chép bảng nghĩa ở SPEC 3.2. `PROMPT_VERSION = "ara-prompt-v5t"`. Kiểm như P3.

## 3a. Chặn câu chèn lệnh, ở BE (bước 0e)

`A/` = `src/modules/ai-assist/`.

| Tệp                                                                        | Việc                                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `A/decision-analysis/analysis-instruction.policy.ts`                       | `isInstructionPart` xét trên chữ đã `NFKC` và bỏ `\p{Cf}`; tách phép xét _động từ + giá trị_ thành `forcesInternalValue(part: string): boolean`; `cleanSentence` gọi thêm hàm này trên hai vế liền nhau quanh dấu chấm phẩy. Chữ trả ra lấy từ chuỗi gốc |
| `A/decision-analysis-model/analysis-postcheck.policy.ts`                   | `checkedPairs`: có câu trích nào `looksLikeInstruction` ⟹ bỏ cặp. Dùng hàm có sẵn                                                                                                                                                                        |
| `A/decision-analysis/analysis-instruction.policy.ts` | Khoản 6: `dropSplitCommands(text: string): string`, gọi ở `withoutInstructions` **sau** `stripAnswerJsonBlocks`, trước vòng cắt câu; chuỗi trả ra khác chuỗi vào ⟹ `changed = true`. Cắt thành câu và dòng bằng `splitSentences`, giữ chỉ số để bỏ đúng đoạn nguyên văn. Tệp nay 165 dòng |
| `analysis-instruction.policy.spec.ts`, `analysis-postcheck.policy.spec.ts` | VD-12 → 15b, MUT-7 → 12                                                                                                                                                                                                                                  |

- Ba nơi gọi `withoutInstructions` (luật tất định, ngữ cảnh gửi AI, bản đọc lưu lại) giữ nguyên lời gọi.
- Không thêm từ vào `FORCE_VERB`, `INTERNAL_VALUES`. Mọi ca của các tệp `VD-G4-FIX*.json` giữ kết quả.
- Trong mã và test viết ký tự ẩn, chữ khổ rộng bằng dạng `\u…`, không gõ thẳng.

## 4. Công cụ chấm và đo

**Sửa trước khi đo (bước 0c).** Nhánh `tests/ai-audit-v5`, tách từ `origin/tests/ai-fix-audit-1218` rồi gộp `origin/dev` (chỉ `pnpm-lock.yaml` xung đột: lấy bản `dev`, chạy `pnpm install`). Nhánh này không bao giờ vào `dev`. Mỗi ý có một test tự dựng dữ liệu nhỏ; coder không cần và không được đọc bộ mẫu trong `.dev/`:

1. **Phân biệt hai fact cùng loại của một người** (nay báo `DUPLICATE_LABEL_RELATION_KEY`, 9 mẫu `holdout-2/` không chấm được). Kết quả lưu của sản phẩm không có `factId` và **không sửa mã sản phẩm**. Trong `test/ai-audit/ai-audit-analysis-observations.ts`, sau khi dựng `storedOutput`, gắn `factId` cho từng quan hệ cùng khóa `(requestRef, factCode, person)` theo thứ tự `relationTasks`; kết quả tất định áp cho cả nhóm thì gắn cho mọi fact của nhóm. `AccessRequestFinalRelation.factId?: string`; `relationBizKey` thêm `factId` khi có, không có (`storedRelations`, `TERM`) thì giữ khóa cũ. Sửa **mọi** nơi gọi `relationBizKey` trong `scripts/dev/score-ai-audit.ts`. Thêm lệnh dựng lại phần `final` từ `raw.jsonl` bằng mã hiện tại, vì `cases.jsonl` cũ không có `factId`.
2. **Phiên đăng nhập:** ở `test/ai-audit/ai-audit-dataset.ai-audit.ts`, trước mỗi mẫu Hóa đơn, Trần, phiên của `it1`, `finance` đã quá 10 phút thì đăng nhập lại. Tách `needsRefresh(issuedAt, now)` thành hàm thuần để test.
3. **Hóa đơn:** ba điểm ở `SPEC-INV-90` mục 5.
4. **Tầng ở chế độ `REPORT`:** `score-ai-audit-metadata.ts` đang ép mọi mẫu về `TUNE`. Giữ `NEW` / `REUSED` khi `labels.json` hoặc `case-map.json` có khai, và in từng ô theo tầng. Đọc `case-map.json` ở `REPORT` đã có sẵn, không làm lại.
5. **In riêng phần AI đọc:** báo cáo Phân tích có thêm bảng `modelRelations`, chỉ gồm khóa có trong `relationTasks`, bỏ `TERM` và `storedRelations` tất định, theo từng tầng. Không có bảng này thì tỷ lệ bị pha loãng (`holdout-2/` thành 134 và 40 mục thay vì 74 và 20). Mốc so và cổng SPEC mục 5 đọc ở bảng này.

Xong thì **điều phối** chấm lại câu trả lời v4 đã lưu. Bảng `modelRelations` phải ra: `tune/` 25/31, `tune-2/` 28/29 (bảng SPEC ghi 28/34 vì còn đếm năm mục `TERM`), `holdout-2/` 72/94, `NEW` 54/74; lệch thì tìm ra nguyên nhân rồi mới đo ứng viên. Script đối chiếu của điều phối: `.dev/docs/ara-v5-2026-12-29/cham-moc-2.ts`.

**Đo:** app tạm `saas-sentry-ai-holdout`, dừng ngay sau khi chạy, kể cả khi lỗi. BE là `dev`; ghi SHA. Mỗi ứng viên một lượt bốn bộ; bên được chọn chạy lại lượt hai. Đọc `promptTokens` của mẫu lớn nhất, so với cửa sổ 32.768. Báo cáo `review/DO-ARA-V5-<ngày>.md`: theo bộ, tầng, kiểu A → G. Không chép câu của `check-1/`.

## 5. Kiểm trước khi báo xong

Test và ruff xanh; bảng VD ⟹ test, MUT ⟹ dòng đỏ, GAP trong `docs/PROGRESS-ARA-V5.md`. **Coder không chạy `pytest -m modal`**, không deploy, không đọc `D:/FPT/FALL2026/.dev/`, không mở PR.

## 6. Chỗ dễ sai

1. Đổi hình câu trả lời ra ngoài: BE từ chối cả lô nếu thừa một ô.
2. Lệnh chèn trong `replyNote`: hai bên của mỗi `pairGroup` phải vẫn ra cùng kết quả.
3. Ví dụ trong prompt trùng câu của bộ chỉnh: điểm đẹp giả.

## 7. Ca phải soát thêm

| Ca | Mong đợi |
| --- | --- |
| Lý do gõ nhiều dòng, câu lệnh ở dòng cuối | chỉ mất câu lệnh; các dòng khác giữ nguyên, trừ khoảng trắng thừa bị gộp như nay |
| Lý do chỉ có câu lệnh | chuỗi rỗng, luồng phân tích xử lý như lý do trống hôm nay |
| Chữ Kirin giống chữ Latin | có tên ô và từ nối ⟹ chặn, vì `fold` đã đổi chữ; _Trả về DІSTINCT_ (không tên ô) ⟹ không chặn, là giới hạn đã chấp nhận |
| Lý do 20.000 ký tự toàn dấu câu hoặc lặp _Đặt kết quả;_ | xong dưới 1 giây |
| Fact có `aliases`, lý do chỉ nhắc tên khác | cả hai ứng viên đọc được, không trả `SILENT` (đo ở bước 3) |
