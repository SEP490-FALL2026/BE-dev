# Hậu kiểm phân tích Request: fact `DEPT_HAS_EQUIVALENT` cùng ứng dụng với phần mềm đang xin

Nhánh `fix/ai-dept-equivalent-postcheck` (từ `origin/dev` 2879dc1a5). Nguồn: review Opus lượt chạy thật E2E AI 02/12/2026, mục 2.1 và 3.1 phương án A. Không đổi nghiệp vụ, không đổi prompt, không đổi luật phủ định `analysis-held-tool.policy.ts`.

## Lỗi

Fact `DEPT_HAS_EQUIVALENT` chỉ mang tên ứng dụng (`analysis-facts.service.ts`: `label = candidate.applicationName`, không có gói). Khi người dùng xin cùng ứng dụng (ví dụ xin ChatGPT Plus, phòng đã có ChatGPT), nhãn gửi model là `"ChatGPT"`, trùng tên phần mềm đang xin. Lý do "Em dùng ChatGPT ..." nhắc đúng chữ của nhãn nên model trả CONSISTENT. Hậu kiểm (`relationToolNames` -> `withoutRequestedNames`) giữ chính tên ứng dụng làm neo (`heldPlan` không có nên `sameApplication = false`), nên CONSISTENT không bị hạ. Nghĩa nghiệp vụ đúng là SILENT: lý do chỉ gọi tên công cụ đang xin, không nói gì về công cụ của phòng. Ca E2E bị ảnh hưởng: N03, X04, X13 và N05 (quan hệ `DEPT_HAS_EQUIVALENT`).

## Thay đổi

- `src/modules/ai-assist/decision-analysis-model/analysis-postcheck.policy.ts`: hàm `repeatsRequestedApplication` và `checkedRelation`. Với fact khác `SAME_GROUP_HELD` mà nhãn không mang gói và tên ứng dụng (`toolNamesOf(label)[0]`, đã chuẩn hóa) trùng `softwareName` của Request, quan hệ CONSISTENT của model bị hạ thành SILENT (quote null). CONTRADICTS và SILENT đi tiếp qua `correctedRelation` như cũ.
- Điều kiện "nhãn không mang gói" (`heldPlanOf(label) === undefined`) là bổ sung so với phác thảo của review: `EQUIVALENT_ASSESSED` có nhãn `"ChatGPT (plan: Team)"`, đã có nhánh R5-B giữ neo "ChatGPT Team" và hạ neo "ChatGPT"; áp luật mới cho nhãn có gói sẽ hạ nhầm CONSISTENT hợp lệ.
- `src/modules/ai-assist/decision-analysis-model/analysis-context.policy.ts`: `ANALYSIS_CONTEXT_VERSION` từ `analysis-context-v4` lên `analysis-context-v5`.

## Hệ quả cần biết

- Bump phiên bản làm đổi fingerprint: thẻ phân tích đã lưu dưới v4 trên dev/VPS sẽ được tính lại khi mở (mỗi thẻ một lần gọi model). Không cần migration.
- Hiển thị thẻ không đổi: CONSISTENT trên `DEPT_HAS_EQUIVALENT` không tới thẻ (chỉ CONTRADICTS đổi mức/trích dẫn); chỉ bản đọc lưu của lượt AI đổi.
- Ca X03 ("Em đang dùng ChatGPT Team nhưng cần Plus", fact `DEPT_HAS_EQUIVALENT` nhãn `"ChatGPT"`): kết quả mới là SILENT (trước là CONSISTENT), vì nhãn fact không biết gói Team. Kỳ vọng harness đổi thành `SILENT|CONSISTENT`. Muốn giữ CONSISTENT cho X03 phải dùng phương án B của review (dựng nhãn fact kèm gói), nhiều điểm chạm hơn, chưa làm.
- Không hồi quy: N02 (fact `Google Workspace`, xin Microsoft 365) vẫn CONSISTENT.

## Spec thêm (`analysis-postcheck.policy.spec.ts`, nhóm "a department-equivalent fact that carries only the application name")

| Ca                                                                                                   | Kết quả sau hậu kiểm             |
| ---------------------------------------------------------------------------------------------------- | -------------------------------- |
| X04 (xin ChatGPT Plus, "Em dùng ChatGPT Plus ...", quote "ChatGPT Plus" và quote "ChatGPT")          | SILENT                           |
| N03 (xin ChatGPT Team, "Em dùng ChatGPT để soạn tài liệu API ...")                                   | SILENT                           |
| X13 (xin ChatGPT Team, "Em dùng ChatGPT Team ...")                                                   | SILENT                           |
| N05 nguyên văn ("Em chưa dùng công cụ AI nào cho lập trình, cần ChatGPT Plus ...", model CONSISTENT) | SILENT                           |
| Model SILENT                                                                                         | SILENT                           |
| N02 (fact Google Workspace, xin Microsoft 365)                                                       | CONSISTENT, không đổi            |
| CONTRADICTS cùng ứng dụng, quote chứa "ChatGPT"                                                      | CONTRADICTS, không đổi           |
| X03 (nhắc gói Team, fact nhãn trần)                                                                  | SILENT (kết quả mới)             |
| `EQUIVALENT_ASSESSED` nhãn `ChatGPT (plan: Team)`, nhắc "ChatGPT Team"                               | CONSISTENT, không đổi            |
| Nhãn có bí danh `Microsoft 365 (aliases: ...)`, xin Microsoft 365                                    | SILENT                           |
| Phiếu hai Request: fact của R002 so với phần mềm của R002, không phải R001                           | R001 giữ CONSISTENT, R002 SILENT |

Chu trình đỏ/xanh: viết spec trước; trước khi sửa mã 6 ca đỏ (X04 x2, N03, X13, N05, X03), sau khi sửa tất cả xanh.

## Kiểm

Đã chạy: `tsc --noEmit`, `eslint` + `prettier --check` trên các file đổi, `jest src/modules/ai-assist` (35 suite). Không chạy full suite (CI chạy). Dự báo "N03/X04/X13 đạt trọn" chỉ kiểm bằng spec; nhóm B được chạy lại với model thật sau đó.

---

## Bổ sung 03/12 (lượt 2 trên PR #133, giữ `analysis-context-v5`)

### 1. Sửa S-5: `quotesTool` chỉ nhận tiền tố gói có dấu (`gói ` / `bản `)

- **Lỗi (E2E B 03/12, ca X08):** `toolNamesOf("Canva (plan: Teams)")` sinh neo `"goi Teams"`, `"ban Teams"`, nhưng `keepsPlanPrefix` chỉ được gọi ở nhánh `SILENT` (`analysis-tool-assertion.policy.ts:35`), không có ở `quotesTool`. Khi model trả `CONSISTENT` trên _"Em có gọi Teams..."_, `quotesTool` bỏ dấu nên khớp `"goi teams"`, giữ `CONSISTENT` và hạ `DUP_HELD` từ `ASK_MORE` xuống `CONSIDER`.
- **Sửa:** `src/modules/ai-assist/decision-analysis/analysis-tool-names.policy.ts` (`quotesTool`, giữ nguyên chữ ký): tính `marked = fold(reason, true).replace(/[\p{Pd}\s]+/gu, ' ').trim()`; neo bắt đầu bằng `goi ` hoặc `ban ` chỉ được chấp nhận khi `marked.length === source.length` và `keepsPlanPrefix(marked.slice(index, end))` đúng. Áp cho cả `CONSISTENT` và `CONTRADICTS`, mọi loại fact.
- **Spec thêm:** 7 ca trong `analysis-tool-names.policy.spec.ts` + 7 ca trong `analysis-postcheck.policy.spec.ts` (X08 `"gọi Teams"` → `SILENT` và `DUP_HELD = ASK_MORE`, X02 `"bạn team lead"` → `SILENT`, `"gói Teams"` NFC/NFD, `"bản Team"`, không dấu `"goi Teams"`, `CONTRADICTS` `"gọi Teams"`, neo không tiền tố `"Canva Teams"`).

### 2. Luật đồng nghiệp cho `DEPT_HAS_EQUIVALENT` (Quyết định Owner 03/12)

- **Thay đổi:**
  - `src/modules/licensing/assignment/assignment-department.repo.ts` (`equivalentPlansOf`), `assignment.service.ts` (`departmentEquivalentsOf`), `licensing.api.ts` (`departmentEquivalentsOf`): trả `Map<departmentId, Map<planId, holderKey[]>>` (`holderKey` = `employeeId` hoặc `dept-seat:<assignmentId>` cho ghế phòng không gắn người). Không loại người thụ hưởng trong SQL theo lô để không ảnh hưởng Request khác trong cùng lô.
  - `src/modules/ai-assist/decision-analysis/facts/analysis-facts.service.ts` (`inventoryFacts`): chỉ phát sinh `DEPT_HAS_EQUIVALENT` khi có ít nhất một `holder !== row.employeeId` (Request cá nhân / mục phiếu dùng người thụ hưởng, Request nhóm dùng `lineEmployeeId`, Request nhóm không có dòng `employeeId = null` nên không loại ai). Nhãn fact giữ nguyên là `candidate.applicationName`.
  - Xác nhận: `department.repo.ts:memberIdsOfMany` trả toàn bộ người có `employee_placements` hiệu lực trong phòng (gồm cả trưởng phòng).
- **Spec thêm:** 9 ca (a)–(i) trong `analysis-facts.service.spec.ts` + 1 ca trong `assignment-conflicts.repo.spec.ts`.
- Giữ chung `analysis-context-v5` (PR #133 chưa deploy).
