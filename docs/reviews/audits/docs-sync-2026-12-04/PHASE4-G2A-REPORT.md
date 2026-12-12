# PHASE4-G2A — 5 main flow UML activity + L0 (04/12/2026)

Nhóm G2a. Không commit/push. Không sửa `specs/catalog.json`, `Diagrams/index.md`, SBF.

## File đã sửa (nguồn) và sinh lại
- Spec: `Docs/Diagrams/specs/MF-1.json` (v14.0), `MF-1-L0.json` (v1.6), `MF-2.json` (v12.0), `MF-2-L0.json` (v2.4), `MF-3.json` (v12.0), `MF-3-L0.json` (v2.4), `MF-4.json` (v6.0), `MF-4-L0.json` (v2.4), `MF-5.json` (v6.0), `MF-5-L0.json` (v1.6).
- Sinh bằng `flowkit.py build --png`: `.drawio/.png/.md` của MF-1…MF-5 và `L0/` (MF-2 L1 và MF-1-L0, MF-2-L0, MF-5-L0 chỉ đổi `.md` vì hình không đổi topology/nhãn).
- Sửa tay (không sinh): `main-workflows-activity-diagram/index.md` (mục 6.12 + dòng tóm tắt MF-1/2/4/5).

## Từng sơ đồ
| Sơ đồ | Luật áp | Thay đổi trên hình |
| --- | --- | --- |
| MF-1 L1 | QĐ-127a/b/c/d/h/j (GH-4, đổi gói *thay cho*), QĐ-123b/c/d (trần 20 %), QĐ-121b/f/g, QĐ-132a, QĐ-115ae→al (AI), QĐ-134b | Thêm rẽ nhánh `Request Valid?` (GH-1/2/4) + kết thúc; `Run Budget Check, 20% Cap`, guard `blocked or over cap`; nhánh `Plan Switch Request?` → `Reclaim Replaced Plan` (SBF-18, +2 ngày làm việc); label `Submit Request, Plan Switch or Multi-Item Form`. AI, SLA cấp, tệp bằng chứng, quyền theo vai (sau demo) ghi ở `vi` + mục tình huống (hình đã đầy, ô dài làm vỡ bố cục). Bỏ `QĐ-104g/108c` và chữ Shadow IT. |
| MF-1 L0 | như trên | Topology không đổi; chữ GH-4, trần 20 %, đổi gói, tệp, bảng `l1_map`/W10 |
| MF-2 L1/L0 | QĐ-132a, QĐ-131d | Topology không đổi; thay "tệp tùy chọn" bằng tệp bắt buộc (thu hồi, khóa tài khoản, nhận máy) |
| MF-3 L1/L0 | QĐ-121a, 121b, 121e, 132a | Thêm nhánh song song `Collect PC Machine (Post-Demo)` (IT phụ trách phòng cũ, hạn 1 ngày) kết thúc riêng; bỏ `QĐ-106f`; nhắc quá hạn thu hồi *(sau demo)* |
| MF-4 L1/L0 | QĐ-122a→122h, QĐ-123a/b | Thêm ô Finance `Sign Issuance with Email Code` sau Duyệt (guard `approve: pending issuance`); dự phòng nhập số tự do (bỏ 10 %); bỏ duyệt điều chỉnh của Người duyệt chi, `SBF-11` chỉ quý + *Chuyển*; sửa các ca còn nhắc Bổ sung/Giảm Trần/Trả lại |
| MF-5 L1 | QĐ-130c/d/f, QĐ-131a→f/k, QĐ-132a, QĐ-134b | Thêm fork + `Workspace Member Control` (SBF-08, NO_ASSIGNMENT); rẽ `Holder on Long Leave or Grace?` → `Pause Recommendation`; nhập tệp vendor bởi IT phụ trách ứng dụng/thuê bao, ChatGPT Members + Leaderboard; hạn thu hồi từ ngày IT được làm + nhắc; bỏ Shadow IT |
| MF-5 L0 | như trên | Topology không đổi; nhãn `Load Vendor Files; Match Identities`; chữ + l1_map |

## Cách đánh dấu *(sau demo)*
Quy ước bộ sinh cấm note/sticky trên hình. Chỉ phần có ô vẽ riêng (việc thu máy `PC` ở MF-3) được đánh dấu trên hình bằng hậu tố nhãn `(Post-Demo)`; mọi phần sau demo khác (quyền theo vai thu gọn, lời mời chưa nhận 3/14 ngày, nhắc quá hạn thu hồi) ghi *(sau demo)* ở `vi`/`doc` của file `.md` (không có ô riêng trên hình).

## PNG đã mở xem
`main-workflows-activity-diagram/MF-1-…png`, `MF-3-…png`, `MF-4-…png`, `MF-5-…png`; `L0/MF-1-L0-…png`, `L0/MF-3-L0-…png`, `L0/MF-4-L0-…png`. (MF-2 L1/L0, MF-5-L0 không đổi hình; MF-2 và MF-5-L0 không mở lại.)

## Tự kiểm 6 điểm luật vẽ
1 dây rõ / 2 khối không chồng / 3 chữ ngắn không cắt / 4 không ký tự lạ / 5 chuẩn UML activity (swimlane, start/end, guard, flow final) / 6 đã mở PNG: đạt cho MF-1, 3, 4, 5 và L0 đã xem. Còn kém: MF-1 L1 rộng 2688 px, chữ in A3 ≈ 5,0 pt (flowkit chỉ chặn in cho SBF, không chặn MF); MF-4-L0 và MF-1-L0 có dây dài (nhánh *return*/*returned*) như bản cũ; MF-4 L1 mốc chữ 5,9 pt.

## Checker thật
`python -X utf8 -B tools/flowkit.py check "specs/MF-*.json"` → `summary: 10 ok / 0 fail` (MF-1 crossings 0, MF-5 crossings 0…).
`tools/build_index.py --check` KHÔNG chạy được: `KeyError: 'model'` ở `erd_state()` (manifest Logical ERD của nhóm ERD đang sửa dở) — ngoài phạm vi G2a.

## Còn mở / cần ghi nhận
- `catalog.json`: không cần đổi mã; nếu G2b/Owner muốn đổi mô tả MF trong catalog/index chung thì sửa ở đó (version MF-1…5 mới như bảng trên).
- Chữ MF-1 trong `mainflows.md` đầu mục nêu "L1 v13.3 / L0 v1.4", MF-4 "v5.5", MF-5 "v5.4", MF-2/3 "v11.2" — lệch bản spec thật (13.6→14.0 …); BRD/mainflows nên cập nhật số bản (không sửa ở đây).
- `rules` của MF-1/MF-4/MF-5 còn nhiều mã cũ khác chưa rà hết toàn mục 5 sổ QĐ (chỉ quét `104g/106f/117a/108c`).
- AI analysis chỉ nêu ở `vi`/reading (ô quyết giữ nhãn gốc) vì nhãn dài làm vỡ bố cục MF-1.
