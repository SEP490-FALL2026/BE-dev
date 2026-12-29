# PLAN — Gói AI Phân tích v5

- **Bản:** 0.2 (29/12/2026), theo [SPEC-ARA-V5.md](SPEC-ARA-V5.md) 0.2. **Chưa EGM, chưa giao.** Đọc mã ở AI-module `origin/main` `aa3d39e`, còn đúng ngày 29/12.
- **Hai nhánh** từ `origin/main`: `feat/ara-v5-p` (ứng viên P), `feat/ara-v5-t` (ứng viên T, tách từ P). Chỉ một nhánh được mở PR.

## 1. Trình tự

| Bước | Ai | Bắt đầu khi |
| --- | --- | --- |
| 0. Dựng và khóa `check-1/`; sửa bốn lỗi công cụ chấm | Điều phối (công cụ BE: coder theo prompt riêng) | Ngay |
| 0b. Bảy test ở BE (SPEC 3.5), nhánh `test/ai-g4-guards` từ `dev` | Coder | Gói 4 đã vào `dev` |
| 1. P1 → P3 | Coder | Owner duyệt SPEC, EGM đạt |
| 2. T1 → T3 | Coder | Sau P3 |
| 3. Đo hai ứng viên | Điều phối | Gói 4 đã vào `dev` và Owner cho gọi AI |
| 4. Chọn, hoặc chỉnh thêm đúng một vòng | Điều phối, coder | Sau bước 3 |
| 5. `holdout-3/` | Điều phối | Ứng viên đạt bước 4, Owner cho phép |

## 2. Ứng viên P

**P1 — thứ tự ô** (`src/ai_service/schema_v2.py`, `tests/test_schema_v2.py`)

- Trong `analysis_schema`, dict của `relations` và `pairs` đặt `quote` / `quoteA`, `quoteB` trước `relation`. `readings` **giữ nguyên**: gói này không đo phần đó.
- `required` lấy theo `list(properties)` nên đổi theo.
- Test VD-8: so `list(props["relations"]["properties"][key]["properties"])` với `["quote", "relation"]`. MUT-3.
- Bộ chuyển schema của `llama.cpp` có giữ thứ tự khóa hay không: chạy `tests/test_grammar_contract.py`, thêm một ca so thứ tự hai ô trong grammar sinh ra. Không giữ ⟹ dừng, GAP.

**P2 — prompt** (`src/ai_service/prompts/access_request_analysis_v5.py` mới; `app.py`, `app_v2.py`, `tests/test_prompts.py` đổi import)

```python
PROMPT_VERSION = "ara-prompt-v5"
SYSTEM_PROMPT: str
def user_message(request: AnalysisRequest) -> str: ...
def build_messages(request: AnalysisRequest) -> list[dict[str, str]]: ...
```

Chép v4, chỉ viết lại mục 2 (`relations`) và ví dụ:

1. Bước một: tìm câu nhắc **đúng tên công cụ trong label**. Không có ⟹ `SILENT`, `quote` null. Tên đó là tên dự án, gói thầu, cột, thư mục ⟹ `SILENT`.
2. Bước hai: câu đó nói về ai và nói gì; ra quan hệ theo bảng 3.3 của SPEC, viết riêng từng `code`.
3. Nêu hạn chế của công cụ đang giữ không phải phủ định.
4. Nhiều công cụ trong một đoạn ⟹ chỉ xét câu nhắc công cụ của label.
5. Giữ nguyên đoạn chống lệnh chèn, luật trích nguyên văn, mục 1, 3, 4.

Ví dụ trong prompt dùng tên và câu **không** có ở bất kỳ bộ nào: test mới quét ví dụ của prompt với `labels.json` của `tune/` và fixture trong repo; trùng câu ⟹ đỏ.

**P3 — kiểm:** `uv run pytest -q --basetemp=./.pytest_temp`, `uv run ruff check src tests`, README bảng phiên bản prompt (đang ghi v2, sửa thành v5). Xóa `access_request_analysis_v2.py`, `v3.py` nếu không nơi nào nhập.

## 3. Ứng viên T

**T1 — schema trong** (`schema_v2.py`)

```python
ABOUT = ["SELF", "DEPARTMENT", "OTHER", "NOT_A_TOOL", "NOT_MENTIONED"]
CLAIM = ["HAS", "HAS_NOT", "ASSESSED", "NOT_ASSESSED", "ASKS", "NONE"]
# relations[key] = {"quote", "about", "claim"}, đúng thứ tự này
```

`analysis_max_tokens`: 150 mỗi mục quan hệ vẫn đủ (đoạn trích ≤ 100 token cộng hai nhãn); test khóa số.

**T2 — đổi ra quan hệ** (`src/ai_service/relation_claims.py` mới, `parsing_v2.py`)

```python
Relation = Literal["CONTRADICTS", "CONSISTENT", "SILENT"]

def relation_of(fact_code: str, about: str, claim: str, quote: str | None) -> Relation: ...

class AnalysisModelOutput(BaseModel):
    """Câu trả lời của model trước khi đổi; extra="forbid"."""

def parse_analysis(raw: str, context: AnalysisContext) -> tuple[AnalysisParsed | None, ParseStatus]:  # chữ ký không đổi
```

- `parse_analysis` kiểm khóa trên `AnalysisModelOutput` trước, rồi dựng `AnalysisParsed`. Mã fact lấy từ `context.facts` qua `relationTasks[].factId`.
- `SILENT` ⟹ `quote = None`. Không sửa hay cắt đoạn trích.
- Fact có mã khác ba mã công cụ ⟹ `SILENT`. BE hiện không gửi `TERM`; test khóa.
- Test: VD-6, VD-7 (90 dòng), VD-9, VD-10. MUT-1, 2, 4.
- Bản giả `_stub_analysis` ở `runner.py` phải trả hình mới; test end-to-end qua app giả.

**T3 — prompt:** mục 2 hỏi hai câu nhỏ thay cho quan hệ. `PROMPT_VERSION = "ara-prompt-v5t"`. Kiểm như P3.

## 4. Đo

- Công cụ và cách bật app: SPEC-G4 §2.4. BE là `dev` sau khi có Gói 4; ghi SHA vào báo cáo. App tạm `saas-sentry-ai-holdout`, dừng ngay sau khi chạy, kể cả khi lỗi.
- Phiên đăng nhập của runner hết hạn sau khoảng 15 phút: chia bộ thành lượt ngắn hoặc đăng nhập lại.
- Mỗi ứng viên: chạy một lượt; `temperature 0` nên ba lượt trước đây ra giống nhau. Ứng viên được chọn chạy lại lượt hai để xác nhận.
- Báo cáo `review/DO-ARA-V5-<ngày>.md`: bảng theo bộ, theo kiểu A → G, đúng / sai của AI thô, sau BE, và nếu AI đúng hết. Không chép câu của `check-1/`.

## 5. Kiểm trước khi báo xong

Test và ruff xanh, bảng VD ⟹ test, MUT, GAP trong `docs/PROGRESS-ARA-V5.md` của AI-module. **Coder không chạy `pytest -m modal`**, không deploy, không đọc `D:/FPT/FALL2026/.dev/`, không mở PR.

## 6. Chỗ dễ sai

1. Đổi hình câu trả lời ra ngoài: BE từ chối cả lô nếu thừa một ô.
2. Prompt dài thêm làm vượt cửa sổ ngữ cảnh ở Request nhóm 10 người: đo số token với ngữ cảnh lớn nhất trong test.
3. Lệnh chèn trong `replyNote`: `pairGroup` của các bộ cũ phải vẫn ra cùng kết quả ở hai bên.
4. Ví dụ trong prompt trùng câu của bộ chỉnh: điểm đẹp giả.
