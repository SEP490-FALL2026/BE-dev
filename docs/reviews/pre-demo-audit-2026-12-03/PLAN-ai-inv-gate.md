# Invoice BE gate implementation plan

Goal: chấm `inv-prompt-v4` bằng chính luật BE, giữ nguyên schema v2 và API FE.

Spec: [AI-INV-PATH.md](AI-INV-PATH.md) §2; [PROMPT-ai-inv-gate.md](PROMPT-ai-inv-gate.md).
Owner đã duyệt năm điểm §5 trong prompt ngày 03/12/2026.

## Tasks và quyền sở hữu

- [x] R1, R2, R4, R5, R6, R7: `invoice-span.policy.ts` và spec cạnh file; mỗi luật một commit, test đỏ trước sửa và test xanh sau sửa. Agent `span_guards` sở hữu hai file.
- [x] Prefill: giữ cờ nội bộ `needsCheck` qua chọn/gộp PLAN, PRORATION; `unitPriceOriginal.review = CHECK`. Root sở hữu layout/prefill và specs.
- [x] Service: bỏ gợi ý thuê bao khi mô tả `AMBIGUOUS`; export `invoiceLocale` không đổi hành vi. Root sở hữu service/spec và HTTP regression (chỉ chạy CI).
- [x] D-1: EV-11 `CAD`, D1+D8, warnings từ mapper/layout; đồng bộ fixture AI byte-for-byte, SPEC và layout spec. Root sở hữu bản BE; agent AI sao nguyên bytes.
- [x] Scorer: `scripts/dev/score-invoice-eval.ts`, subprocess tests và một dòng README. Agent `be_scorer` sở hữu, root review/commit sau khi guard xong.
- [x] AI: giữ prompt ở nội dung `210071e`; nhãn smoke từ response; README chỉ rõ cổng BE. Agent `ai_changes` sở hữu, root commit/push.
- [ ] Root tích hợp, quick checks đúng thứ tự, `test:scripts`, self-score và ba cases cũ trên SHA BE đã commit; push nhánh, dispatch CI, ghi từng job.
- [ ] Chỉ khi CI BE xanh: eval dev tối đa ba lượt, ngân sách $2, cần hai lượt liên tiếp cùng commit AI; dừng app dev sau mỗi lượt. Không PR, merge, push dev/main hay deploy demo.
- [ ] Ghi đè báo cáo `NOTE MD/logs-ai-inv-gate.txt`; kết quả gate cuối chỉ sau chấm lại trên SHA dev đã merge bởi điều phối.

## Review focus

- Token số lặp ở header, amount và nhiều đơn giá: không hạ ô có lần in riêng.
- OCR và mô tả cắt: `AMBIGUOUS` phải được giữ để chặn gợi ý thuê bao.
- D2: ô cần kiểm ở bất kỳ dòng nào không được mất khi gộp giá.
- Nhãn thuế có số cuối không phải rate; dòng thuế thật không bị bỏ nếu không bằng tổng.
- Scorer phải xử lý ô thừa/thiếu, locale drop, malformed input và exit code thất bại.

## Verification

BE: `prisma:generate`, unit theo file; `typecheck`, `lint`, `arch:check`, `rules:check`, `test:gates`, `openapi:export` không drift; `test:scripts`, format các file sửa, CI đầy đủ sau commit cuối.
Không chạy `pnpm check`, HTTP hay integration local theo prompt.
AI: `pytest -q`, `ruff check .`, `ruff format --check` (ghi rõ equivalent nếu shell không có `uv`).
