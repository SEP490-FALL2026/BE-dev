# Nghiên cứu: cách các hãng SaaS tổ chức "workspace" (đối chiếu mô hình license)

Ngày: 2026-12-05. Phương pháp: WebSearch (kết quả tóm tắt từ trang chính thức của hãng); không mở sâu từng trang. Chỗ nào không có nguồn ghi "chưa xác minh". Giá/tên gói có thể đã đổi, cần kiểm lại trước khi trích vào tài liệu chính thức.

## 1. Ghi chú theo hãng (khẳng định có nguồn)

### Anthropic Claude (Team/Enterprise)

- Đơn vị: Organization. Nhiều org / công ty: chưa xác minh (sources không nói).
- Team có 2 loại seat Standard và Premium; admin đổi bậc trong Organization settings > Members; Premium→Standard có hiệu lực ở kỳ gia hạn kế. https://support.claude.com/en/articles/12004354-purchasing-and-managing-seats-on-team-plans
- Thanh toán: tính theo số thành viên đầu mỗi chu kỳ; thêm seat giữa kỳ bị tính prorate ngay; bớt thành viên không hoàn tiền, seat trống gán lại được. https://support.claude.com/en/articles/9267289 (what-is-the-team-plan)
- Enterprise mới: một loại seat duy nhất, bill hằng năm; usage tính riêng, theo tháng sau (sales-assisted) hoặc mua credit trước (self-serve), dùng chung cho cả org. Seat cũ (Standard/Premium...) chuyển về seat đơn khi gia hạn. https://support.claude.com/en/articles/11526368
- Export: admin xuất CSV danh sách thành viên (tên, email, role, seat type) từ Organization settings. Cột "ngày hoạt động cuối": chưa xác minh. https://support.claude.com/en/articles/13133750-managing-members-on-team-and-enterprise-plans
- Phí ngoài seat: có (usage credits vượt hạn mức seat Team; usage Enterprise). https://support.claude.com/en/articles/9267289
- Team và Enterprise chung một org / nhiều Enterprise org: chưa xác minh.

### OpenAI ChatGPT (Business/Enterprise)

- Đơn vị: Workspace. Mỗi Business workspace là thực thể riêng (thành viên, subscription, cài đặt, dữ liệu riêng); không gộp được workspace Business vào nhau. Người dùng chuyển qua lại bằng workspace switcher. => công ty có nhiều workspace là có thật. https://help.openai.com/en/articles/8798577-managing-your-chatgpt-business-workspace
- Seat: Standard (giá cố định, tối thiểu 2 seat) và Codex seat (chỉ Codex, tính theo usage, đã ngừng bán cho Business mới/workspace chưa thêm trước 24/06/2026); Standard bill tháng hoặc năm; chỉ owner thêm/bớt/gán seat. https://help.openai.com/en/articles/8792536-managing-billing-and-seats-in-chatgpt-business
- Phí ngoài seat: có, workspace credits cho usage vượt giới hạn. (cùng nguồn)
- Export: help center nói "data export is not available in a Business workspace" (nói trong ngữ cảnh rời workspace); export danh sách thành viên: chưa xác minh. Bulk invite bằng CSV thì có.
- Enterprise: chưa xác minh chi tiết trong lần tra này.

### Microsoft 365 (tenant)

- Đơn vị: tenant (Entra). Công ty nhiều tenant có thật (mua bán sáp nhập, tách đơn vị); license gán theo người dùng và không vắt qua tenant. https://learn.microsoft.com/en-us/microsoft-365/commerce/billing-and-payments/manage-multi-tenant-billing
- Hóa đơn: billing account có "primary billing tenant", có thể liên kết "associated billing tenants" và chuyển subscription sang các tenant đó (Global Admin tenant kia phải chấp nhận). (cùng nguồn)
- Nhiều SKU/bậc trong cùng tenant, nhiều kỳ: tổng quát có (nhiều subscription) nhưng nguồn tra chưa nói rõ => chưa xác minh chi tiết.
- Export/hoạt động last sign-in: chưa xác minh trong lần tra này. Phí ngoài seat (Copilot, Azure usage): chưa xác minh.

### Google Workspace

- Đơn vị: tài khoản Workspace (org gắn domain). Nhiều tài khoản/công ty: chưa xác minh.
- Hai kiểu thanh toán: Flexible (bill tháng theo user, thêm bớt tùy ý) và Annual/Fixed-term (cam kết 1 năm trở lên, rẻ hơn). Hóa đơn hiển thị mỗi edition là một dòng riêng; nếu có nhiều edition thì không mua được add-on. https://knowledge.workspace.google.com/admin/billing/understand-google-workspace-bills-and-charges ; https://knowledge.workspace.google.com/admin/billing/compare-flexible-and-annual-fixed-term-payment-plans
- Export CSV user + last sign-in: chưa xác minh.

### Atlassian (Jira/Confluence)

- Đơn vị: site (mỗi site mỗi sản phẩm một instance) nằm dưới một Organization. Org admin thấy billing mọi site; site admin chỉ thấy site mình. https://support.atlassian.com/statuspage/docs/understand-atlassian-sites-and-organizations/ ; https://community.atlassian.com/learning/lesson/manage-billing-for-an-organization
- Billing: tính theo (sản phẩm x site); một người truy cập nhiều sản phẩm/site bị đếm ở từng nơi; Guard Standard tính theo org. Mô hình billing mới cho nhiều billing account/profile, gộp hoặc tách hóa đơn theo site; một số khách còn kiểu cũ tính theo site. Enterprise bắt buộc bill năm. https://www.atlassian.com/licensing/cloud ; https://support.atlassian.com/subscriptions-and-billing/docs/understand-the-improved-atlassian-billing-experience
- Export managed accounts: có trang hướng dẫn https://confluence.atlassian.com/cloud/export-managed-accounts-964968073.html (cột last active: chưa xác minh).
- Một số sản phẩm (Jira Align, Opsgenie, Trello) dùng hệ billing riêng. (nguồn licensing/cloud)

### GitHub (organization/enterprise)

- Đơn vị: organization, nằm dưới enterprise account; nhiều org / enterprise là bình thường.
- Một người giữ seat Copilot ở nhiều org của cùng enterprise chỉ bị tính một lần/chu kỳ (chọn ngẫu nhiên org chịu phí); nếu vừa Business vừa Enterprise chỉ tính Enterprise. https://docs.github.com/en/copilot/concepts/billing-and-usage/organizations-and-enterprises/seats-and-billing-cycles
- Phí usage: có mô hình usage-based đo bằng AI credits, ngân sách theo cost center/enterprise/org (doc: chuyển đổi tự nguyện, từ 28/10/2026). https://docs.github.com/en/copilot/get-started/whats-changing-with-github-enterprise-and-copilot
- Export: có "Exporting member information for your organization" và "...for your enterprise" (docs.github.com); lưu ý GitHub đã bỏ trường last_active khỏi báo cáo export org members (changelog 14/09/2025). https://github.blog/changelog/2025-09-14-last_active-field-removed-from-the-organization-members-export-report

### Slack (Enterprise Grid)

- Đơn vị: workspace; Enterprise Grid = một organization chứa nhiều workspace (Workspaces page liệt kê URL, ngày tạo, active members). https://slack.com/help/articles/360057638533
- Analytics dashboard org-level: Members view, export CSV, "last active" chỉ hiện nếu hoạt động trong 90 ngày. API admin.analytics.members.activity chỉ cho Enterprise và không trả thông tin seat tính tiền. https://docs.slack.dev/reference/methods/admin.analytics.members.activity
- Billing/seat, nhiều loại seat, phí ngoài seat: chưa xác minh.

### Figma

- Đơn vị: team / organization / enterprise (nhiều team trong org); nhiều org/công ty: chưa xác minh.
- Seat: Full, Dev, Collab (View miễn phí), giá khác nhau; Organization/Enterprise: subscription năm, hóa đơn mỗi quý, seat thêm giữa kỳ prorate. https://help.figma.com/hc/en-us/articles/360040328293-Manage-billing-on-the-Organization-and-Enterprise-plans ; https://help.figma.com/hc/en-us/articles/27468498501527
- Export/ngày cuối, phí ngoài seat: chưa xác minh.

### Zoom

- Đơn vị: account; master account + sub-accounts. Bulk licensing cho phép master cấp license xuống sub-account; không bật thì master chỉ thấy tổng hợp. https://library.zoom.com/admin-corner/account-and-endpoint-management/sub-accounts-field-guide
- Billing API master chỉ cho đối tác Zoom phê duyệt. https://developers.zoom.us/docs/api/billing/ma/
- Báo cáo usage xuất CSV; báo cáo sign-in/sign-out gần nhất với "last login"; chưa xác nhận một export last-login cho mọi sub-account (https://developers.zoom.us/docs/build/reports/).

### Notion

- Đơn vị: workspace; billing riêng từng workspace (kể cả cùng một tài khoản/cùng người ở nhiều workspace); mỗi workspace plan khác và chu kỳ (tháng/năm) khác. Seat tính lại mỗi kỳ gia hạn theo số member. https://www.notion.com/help/billing
- Enterprise có user analytics; export members CSV/last active: chưa xác minh. https://www.notion.com/pricing/enterprise-plan

### Adobe (Admin Console)

- Đơn vị: Organization; có Global Admin Console quản nhiều org (hierarchy export JSON/CSV/XLSX). https://helpx.adobe.com/enterprise/global-admin-console/export-and-import-data.html
- Export user list CSV (Users > export) và export theo product profile. https://helpx.adobe.com/business/enterprise/using/bulk-operations.html ; cột last activity: chưa xác minh (thread cộng đồng nói UI không hiện last login, nên dùng log IdP).
- Billing, nhiều loại license, phí ngoài seat: chưa xác minh.

### JetBrains

- Đơn vị: organization (đang chuyển từ JetBrains Account sang JetBrains Central Console); team = nhóm license trong org. Quyền "Manage licensing and billing" mới được mua/gán license; có bulk sharing qua link mời. https://www.jetbrains.com/help/organization-guide/assigning-licenses-to-users.html ; https://www.jetbrains.com/help/jetbrains-console/roles.html
- Nhiều org/công ty, export, billing chi tiết: chưa xác minh.

### Miro

- Đơn vị: organization (có teams). Billing theo tổng số license, không theo số thành viên; Enterprise từ 30 thành viên; có Flexible Licensing Program và Free Restricted. https://help.miro.com/hc/en-us/categories/360001423293-Plans-Billing ; https://miro.com/pricing
- Export/last activity, nhiều org: chưa xác minh.

### Canva

- Báo cáo team xuất CSV (Enterprise); audit log xuất CSV (Enterprise). https://www.canva.com/help/team-reports/ ; https://www.canva.com/help/view-audit-logs/
- Roster thành viên, last active, nhiều org, seat types, billing: chưa xác minh.

## 2. Bảng tổng hợp 14 hãng x 6 câu

Ký hiệu: "cx" = chưa xác minh.

| Hãng             | 1. Đơn vị / nhiều đơn vị                                                   | 2. Nhiều bậc chung workspace                                                                         | 3. Nhiều loại seat                                                  | 4. Hóa đơn / kỳ                                                                                | 5. Export thành viên/hoạt động                                               | 6. Phí ngoài seat                     |
| ---------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------- |
| Claude           | Organization; nhiều org: cx                                                | cx                                                                                                   | Team: Standard/Premium; Enterprise mới: 1 loại                      | Theo org, bill đầu chu kỳ; kỳ song song: cx                                                    | CSV member (tên, email, role, seat type); last active: cx                    | Có (usage credits / usage Enterprise) |
| ChatGPT          | Workspace, riêng biệt từng cái, không gộp được; nhiều workspace/công ty có | Mỗi workspace một plan; chung: cx                                                                    | Standard + Codex seat (đóng bán mới)                                | Subscription riêng mỗi workspace; Standard tháng hoặc năm                                      | Export data không có ở Business; member export: cx                           | Có (workspace credits)                |
| M365             | Tenant; nhiều tenant có thật                                               | cx                                                                                                   | Nhiều SKU theo user; chi tiết cx                                    | Billing account chính + tenant liên kết                                                        | cx                                                                           | cx                                    |
| Google Workspace | Account/org theo domain; nhiều: cx                                         | Nhiều edition cùng account, mỗi edition 1 dòng hóa đơn                                               | Theo edition                                                        | Flexible (tháng) hoặc Annual; chọn kiểu theo từng subscription: cx                             | cx                                                                           | cx                                    |
| Atlassian        | Site dưới Organization; nhiều site có                                      | Theo sản phẩm/site (Standard/Premium/Enterprise): cx                                                 | Theo sản phẩm x site                                                | Org gom, billing account/profile; gộp hoặc tách hóa đơn theo site; một số khách bill theo site | Có "export managed accounts"; last active: cx                                | Cx (Guard bill theo org)              |
| GitHub           | Org dưới Enterprise; nhiều org phổ biến                                    | Business và Enterprise Copilot có thể ở các org khác nhau trong 1 enterprise (dedup chọn Enterprise) | Copilot Business/Enterprise; Standalone                             | Theo enterprise/org, người trùng chỉ tính 1 lần                                                | Có export member org/enterprise; last_active bị bỏ khỏi org export (09/2025) | Có (metered AI credits)               |
| Slack            | Workspace; Grid = org chứa nhiều workspace                                 | cx                                                                                                   | cx                                                                  | cx                                                                                             | Dashboard CSV + API, last active (90 ngày), Enterprise                       | cx                                    |
| Figma            | Team/Organization/Enterprise; nhiều org: cx                                | cx                                                                                                   | Full / Dev / Collab (+View miễn phí)                                | Năm, hóa đơn theo quý; seat thêm giữa kỳ prorate                                               | cx                                                                           | cx                                    |
| Zoom             | Account; master + sub-accounts                                             | Theo account                                                                                         | cx                                                                  | Master trả cho sub (API billing chỉ partner); bulk licensing                                   | Usage report CSV; sign-in report; cross-account last login: cx               | cx                                    |
| Notion           | Workspace; mỗi cái billing riêng                                           | Mỗi workspace plan riêng                                                                             | cx                                                                  | Riêng mỗi workspace, chu kỳ khác nhau giữa workspace                                           | cx                                                                           | cx (Enterprise có analytics)          |
| Adobe            | Organization; Global Admin Console quản nhiều org                          | cx                                                                                                   | Theo product/profile: cx                                            | cx                                                                                             | CSV user list + theo product profile; last activity: cx                      | cx                                    |
| JetBrains        | Organization (Central Console); nhiều: cx                                  | cx                                                                                                   | cx                                                                  | cx                                                                                             | cx                                                                           | cx                                    |
| Miro             | Organization + teams                                                       | Free/Business/Enterprise theo org; chi tiết cx                                                       | Full / Free / Free Restricted / Enterprise Collaborate / Accelerate | Theo tổng license                                                                              | cx                                                                           | cx                                    |
| Canva            | cx                                                                         | cx                                                                                                   | cx                                                                  | cx                                                                                             | Team reports + audit log CSV (Enterprise); roster/last active: cx            | cx                                    |

Độ phủ: nhiều ô "cx" vì lần tra này dựa trên kết quả tìm kiếm, chưa đọc sâu từng help page. Cần vòng 2 cho: Claude (nhiều org / Team+Enterprise), M365, Google, Figma, Slack, JetBrains, Canva trước khi khẳng định trong tài liệu chính thức.

## 3. Hệ quả cho mô hình hiện tại

### (a) Khi nào cùng một gói chạy ở >= 2 workspace (có nguồn / suy luận)

- ChatGPT Business: mỗi workspace là thực thể riêng, không gộp được; phòng ban tự mua, công ty con tự mua: có nhiều workspace cùng gói Business. Có nguồn (OpenAI link ở trên).
- M365: công ty mẹ/con hoặc sau sáp nhập: nhiều tenant cùng SKU; license không vắt qua tenant. Có nguồn.
- Atlassian: nhiều site cùng sản phẩm dưới một org; mỗi (sản phẩm x site) bị tính riêng. Có nguồn.
- GitHub: nhiều org cùng enterprise, cùng Copilot Business. Có nguồn.
- Notion: nhiều workspace, billing riêng. Có nguồn. Slack Grid: nhiều workspace (suy luận billing).
- Phòng ban tự mua thẻ riêng trước khi IT quản: suy luận phổ biến, không có nguồn trực tiếp.
  => Giả định "một gói tối đa một dòng đang chạy trong một workspace" vẫn đúng, nhưng cùng một gói ở nhiều workspace là kịch bản thật, không phải ngoại lệ.

### (b) Rủi ro gom seat trống mọi workspace

1. Quyền admin: ở ChatGPT chỉ owner mới thêm/gán seat; ở Claude chỉ Owner/Primary Owner mua seat. IT có quyền workspace A nhưng không có ở B thì "seat trống ở B" không dùng được. Nên chỉ gom seat ở workspace mà người cấp có quyền (hoặc gắn cờ "IT quản lý được" theo workspace). Ưu tiên: sau demo (demo dùng dữ liệu seed).
2. Tài nguyên không dùng chung: người ở workspace khác không thấy chat/project/file (ChatGPT: dữ liệu riêng từng workspace; M365: license không vắt qua tenant). Cấp seat ở workspace B cho người cần làm việc cùng nhóm ở A sẽ gây rời rạc. Nên hiển thị rõ workspace đích khi cấp, và cho IT chỉ định. Mô hình "IT có thể chỉ định thuê bao" đã có: nên hiện rõ lựa chọn khi có >= 2 workspace trống. Ưu tiên: trước demo (chỉ hiển thị, nhỏ) / hành vi mặc định: sau demo.
3. Seat bớt không hoàn tiền (Claude): "seat trống" thực chất là seat đã trả tiền đến hết kỳ; thứ tự "cũ nhất trước" hợp lý để tái dùng seat sắp hết kỳ. Giữ nguyên.
4. Đồng bộ thực tế: seat trống trong hệ thống chỉ là số ta tính; hãng có thể quản seat khác (người rời nhưng chưa xóa bên hãng). Ghi nợ: cần đối soát. Ưu tiên: sau demo.

### (c) Nguồn dữ liệu sử dụng gắn ứng dụng thay vì workspace

- Rủi ro đúng như giả thuyết: người ở workspace B không có trong file export của workspace A => bị coi vắng mặt => ghost seat giả. Cơ sở: ChatGPT và Notion mỗi workspace là thực thể riêng với danh sách thành viên riêng; Slack export có cả theo org lẫn workspace; M365 license theo tenant.
- Đề xuất: (1) gắn mỗi lần import vào (ứng dụng, workspace) nếu hãng xuất theo workspace; (2) nếu không rõ file thuộc workspace nào, chỉ kết luận "ghost" khi người đó không xuất hiện trong BẤT KỲ file mới nhất của ứng dụng (đã đúng nếu gộp toàn ứng dụng), và cảnh báo khi một ứng dụng có >= 2 workspace mà chỉ có một file import. Ưu tiên: cảnh báo trước demo (rẻ); gắn workspace vào import: sau demo.
- Nguồn last active không đồng nhất: GitHub đã bỏ last_active khỏi export org; Slack chỉ hiện last active trong 90 ngày; Adobe UI/CSV last login: cx; Claude CSV cột last active: cx. Không nên giả định mọi hãng có "ngày hoạt động cuối". Ưu tiên: sau demo (ghi tài liệu quy tắc ghost theo từng hãng).

### (d) Khác biệt mô hình đáng ghi nợ

| Khác biệt                                                                                                             | Bằng chứng                       | Mức ưu tiên                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Phí usage ngoài seat (Claude credits/usage, ChatGPT credits, GitHub AI credits)                                       | Các nguồn Claude, OpenAI, GitHub | Sau demo (ghi nhận là ngoài phạm vi seat-tháng)                                                               |
| Nhiều loại seat với giá khác nhau (Claude Std/Premium, Figma Full/Dev/Collab, Miro)                                   | Nguồn ở trên                     | Đã thể hiện bằng "gói" = loại seat: giữ                                                                       |
| Hãng đổi mô hình seat (Claude Enterprise về 1 seat; ChatGPT đóng Codex seat)                                          | Nguồn Claude/OpenAI              | Sau demo: cho phép đóng/mở dòng gói                                                                           |
| Kỳ song song: Notion chu kỳ khác nhau giữa workspace; Google flexible vs annual; Atlassian gộp/tách hóa đơn theo site | Nguồn Notion/Google/Atlassian    | Mô hình hiện tại (nhiều thuê bao/kỳ) đã bao; chưa xác minh một workspace có đồng thời tháng + năm ở từng hãng |
| Dedup khi một người giữ nhiều seat (GitHub tính 1 lần; Atlassian đếm theo sản phẩm x site)                            | Nguồn GitHub/Atlassian           | Sau demo: chú ý khi tính "seat dùng"                                                                          |
| Seat giảm không hoàn tiền, hiệu lực kỳ sau (Claude, ChatGPT)                                                          | Nguồn Claude/OpenAI              | Sau demo: ghi vào quy tắc tái dùng seat                                                                       |
| Hóa đơn ở cấp tenant/org, không phải workspace (M365 primary billing tenant; Atlassian org billing)                   | Nguồn M365/Atlassian             | Sau demo nếu cần gom hóa đơn                                                                                  |

## 4. Việc nên làm trước demo (tối thiểu)

1. Hiển thị tên workspace khi cấp seat nếu có nhiều dòng trống ở các workspace khác nhau; cho IT chọn thuê bao (đã có).
2. Cảnh báo trong báo cáo ghost seat khi ứng dụng có >= 2 workspace nhưng chỉ có một nguồn dữ liệu.
   Còn lại: ghi nợ sau demo.
