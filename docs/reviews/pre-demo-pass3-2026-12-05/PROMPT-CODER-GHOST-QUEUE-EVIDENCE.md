# PROMPT coder — hàng đợi ghost seat trả bằng chứng rút gọn cho trưởng phòng (06/12/2026, prompt 1.0, cỡ S)

Nguồn: audit L2 đợt B2a, ca `MF5-H-024` (`AUDIT-B2a.md`), điều phối kiểm lại code 06/12. Một coder, nhánh `fix/ghost-queue-head-evidence` từ `origin/dev`.
Skill: `superpowers:test-driven-development`, repo `be-quick-check`, `superpowers:verification-before-completion`. Log: `NOTE MD/logs-ghost-queue.txt`.

## Lỗi (current, Important — SoD-2)

`GET /ghost-seat-queue` (trưởng phòng đọc hàng đợi của phòng mình) trả **nguyên** `evidence` của khuyến nghị:
`src/modules/optimization/decision/decision-queue.service.ts:102` `evidence: { ...record.evidence }` — gồm `matchMethod`, tuổi từng nguồn, định nghĩa
hoạt động, `confidence.reasons`. Route chi tiết đã rút gọn đúng luật: `board.mapper.ts:60` dùng `headEvidenceOf` (`board.policy.ts:77`, chú thích `SoD-2`,
`FR-4.12`, BRD 7.5: "how the person was tied, how old each source was, what it reads as activity and why the confidence is what it is stay with the IT Admin";
`G1`/`G2` của trưởng phòng chỉ có `group`).

## Hành vi đúng

Hàng đợi: người đọc là **trưởng phòng** ⟹ `evidence = headEvidenceOf(record.evidence)` (giống route chi tiết); người đọc là **IT Admin** ⟹ giữ nguyên. Không đổi
gì khác (lọc, phân trang, quyền, thứ tự). Cập nhật mô tả OpenAPI của route (field `evidence` theo vai) + `pnpm openapi:export`.

## Ví dụ nghiệp vụ (`VD-n`) — test, không sửa kỳ vọng

| # | Bối cảnh | Kết quả đúng |
| --- | --- | --- |
| VD-1 | Trưởng phòng đọc hàng đợi có khuyến nghị `G3` | `evidence` có `group`, `activityStatus`, `lastActiveDate`, `inactiveDays`, `confidence.level`, `sources[].name/kind/coverageFrom/coverageTo`; **không** có `matchMethod`, `confidence.reasons`, tuổi nguồn |
| VD-2 | Trưởng phòng đọc hàng đợi có `G2` | `evidence` = `{ group: 'G2' }` |
| VD-3 | IT Admin đọc cùng khuyến nghị | `evidence` đầy đủ như trước |
| VD-4 | Cùng khuyến nghị, trưởng phòng đọc hàng đợi và đọc chi tiết | hai `evidence` bằng nhau |

Đột biến: MUT-1 trả lại `{ ...record.evidence }` cho trưởng phòng ⟹ VD-1/VD-4 đỏ. MUT-2 dùng `headEvidenceOf` cho cả IT Admin ⟹ VD-3 đỏ.

## LUẬT CỨNG

Chỉ sửa `decision-queue.service.ts` (+ spec cạnh nó, integration của route nếu có, mô tả OpenAPI). Không nới test cũ; test lỗi assert mã. Không mở PR, không push
`dev`/`main`, không VPS/`.env*`, không agent con. Push nhánh, CI xanh, ghi `PACKAGE READY` + SHA + bảng MUT vào log.
