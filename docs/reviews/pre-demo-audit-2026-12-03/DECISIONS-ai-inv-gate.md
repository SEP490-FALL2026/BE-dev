# Decisions — invoice BE gate (03/12/2026)

## D-1 — Owner-approved EV-11 answer correction

Theo prompt Owner duyệt 03/12 và `AI-INV-PATH.md` §2.3: `Currency CAD $ 50.00` chỉ rõ `CAD`.
Sửa `parsed.header.currency.text`, `expected.currency`, description và layouts D1+D8 ở hai fixture; warnings vẫn rỗng theo layout policy.
SPEC và test D8 được đồng bộ. Giữ nguyên test `$` mơ hồ; không đổi parser tiền tệ.

## D-2 — D2 must preserve any source unit price needing review

Khi các PLAN cùng giá được gộp, `needsCheck` là OR của mọi dòng, không chỉ dòng đầu.
Nếu không, một đơn giá bị R1 hạ trên dòng sau vẫn có thể thành prefill `OK`.
Đây là truyền cờ nội bộ trong phạm vi prefill đã duyệt; không đổi API.

## D-3 — Parallel scope and publication

Ba agent làm các file độc lập: span guards, scorer và AI. Root giữ service/prefill/HTTP/fixtures, tích hợp, kiểm tra cuối và publication.
Chỉ agent span commit BE trong lúc triển khai từng luật; các commit BE còn lại do root thực hiện sau đó, không publish đồng thời.
Không mở PR hay merge; điều phối review/PR theo prompt.

## D-4 — Existing AI workspace artifacts

Các tracked `.pytest_temp` deletions có trước lượt làm việc được giữ nguyên và không stage.
Không khôi phục hoặc xóa artifacts của lượt khác. Báo cáo hash fixture tính từ git blob sau commit để tránh CRLF.
