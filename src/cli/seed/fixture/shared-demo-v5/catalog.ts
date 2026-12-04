import type { DemoApplication, DemoFixture, DemoLot, DemoPlan, DemoSubscription } from '../demo-fixture.types';
import { k2, k4, monthly, withReferencePrices } from './catalog-kit';

/*
 * Danh mục đợt 8 (SEED-TABLE §2): 10 ứng dụng SaaS bên ngoài, 13 gói (P01…P13), 10 thuê bao K2, 2 lô K4 (không seed phần mềm nội bộ, Owner 02/12). Thêm một ứng dụng đã
 * ngừng dùng ngoài 11 (§3.12, Skype for Business: một gói, không thuê bao, không ghế) để màn "ứng dụng đã ngừng" có dữ liệu.
 * Mã trong ngoặc là mã gói P0x của SEED-TABLE, để đối chiếu với Request ở §3. Giá là giá mô phỏng VND/ghế/tháng (làm tròn, không phải báo giá).
 * Nhóm chức năng: tên đúng một trong 7 nhóm chuẩn (`functional-group-standard.policy.ts`); bảng nhóm của v4 không dùng lại để tránh phụ thuộc chéo.
 */

const app = (
  key: string,
  name: string,
  vendorName: string,
  functionalGroup: string,
  plans: DemoPlan[],
  dataSensitivity: DemoApplication['dataSensitivity'] = 'MEDIUM',
): DemoApplication => ({ key, name, kind: 'SAAS', vendorName, dataSensitivity, functionalGroup, plans });

const APPLICATIONS: DemoApplication[] = [
  app('m365', 'Microsoft 365', 'Microsoft', 'Văn phòng & cộng tác', [
    k2('m365-business-standard', 'Business Standard'), // P01
    k4('m365-office-2024', 'Office Home & Business 2024', { keyBinding: 'DEVICE_KEY', referencePrice: '3500000' }), // P02
    k4('m365-visio-2024', 'Visio Standard 2024', { keyBinding: 'ACCOUNT', referencePrice: '2900000' }), // P03
  ]),
  app('google-workspace', 'Google Workspace', 'Google', 'Văn phòng & cộng tác', [
    k2('gws-business-standard', 'Business Standard'),
  ]), // P04
  app('slack', 'Slack', 'Slack Technologies', 'Liên lạc (email, chat, họp)', [k2('slack-pro', 'Pro')]), // P05
  app('zoom', 'Zoom', 'Zoom', 'Liên lạc (email, chat, họp)', [
    k2('zoom-workplace-pro', 'Workplace Pro', { withoutOwnerAccountEmail: true }),
  ]), // P06
  app('figma', 'Figma', 'Figma', 'Thiết kế & sáng tạo', [
    k2('figma-professional', 'Professional', {
      dataLossOnRemoval: true,
      revocationNote: 'Chuyển quyền sở hữu các tệp thiết kế cá nhân sang thư mục của phòng trước khi gỡ.',
    }),
  ]), // P07
  app('canva', 'Canva', 'Canva', 'Thiết kế & sáng tạo', [k2('canva-teams', 'Teams')]), // P08
  app('github', 'GitHub', 'GitHub', 'Lập trình & kỹ thuật', [k2('github-team', 'Team')], 'HIGH'), // P09
  app('adobe', 'Adobe', 'Adobe', 'Thiết kế & sáng tạo', [
    k2('adobe-cc-all-apps', 'Creative Cloud for teams (All Apps)'),
  ]), // P10
  app('jira', 'Jira', 'Atlassian', 'Lập trình & kỹ thuật', [k2('jira-standard', 'Standard')]), // P11
  app('antigravity', 'Google Antigravity', 'Google', 'Trợ lý AI', [
    {
      key: 'antigravity-ai-pro',
      name: 'Google AI Pro',
      provisioningType: 'K1',
      controlLevel: 'PARTIAL',
      dataLossOnRemoval: false,
      sharingPolicy: 'NOT_ALLOWED',
    },
  ]),
  app('claude', 'Claude', 'Anthropic', 'Trợ lý AI', [
    {
      key: 'claude-code',
      name: 'Claude Code',
      provisioningType: 'K1',
      controlLevel: 'PARTIAL',
      dataLossOnRemoval: false,
      sharingPolicy: 'NOT_ALLOWED',
    },
  ]),
  app(
    'chatgpt',
    'ChatGPT',
    'OpenAI',
    'Trợ lý AI',
    [
      k2('chatgpt-team', 'Team'), // P12
      {
        key: 'chatgpt-plus',
        name: 'Plus',
        provisioningType: 'K1',
        controlLevel: 'PARTIAL',
        dataLossOnRemoval: false,
        sharingPolicy: 'NOT_ALLOWED',
        referencePrice: '500000',
        referenceCommitmentMonths: 1,
      }, // P13
    ],
    'HIGH',
  ),
  // Outside the 10 of SEED-TABLE §2 (§3.12): a plan with no subscription and no seat, which IT retires (`catalog.retirement`).
  app(
    'skype',
    'Skype for Business',
    'Microsoft',
    'Liên lạc (email, chat, họp)',
    [k2('skype-business', 'Online Plan 2')],
    'LOW',
  ),
];

/** The applications IT stopped using: nothing is bought for them and nobody holds a seat. */
export const RETIRED_APPLICATIONS_V5: readonly string[] = ['skype'];

const SUBSCRIPTIONS: DemoSubscription[] = [
  { ...monthly('m365', 'm365-business-standard', '320000', 'NV-ITA1', 3), renewalInDays: 20 },
  { ...monthly('google-workspace', 'gws-business-standard', '360000', 'NV-ITA3', 5), renewalInDays: 20 },
  { ...monthly('slack', 'slack-pro', '220000', 'NV-ITA1', 5), renewalInDays: 20 },
  { ...monthly('zoom', 'zoom-workplace-pro', '400000', 'NV-ITA2', 0), renewalInDays: 5 },
  {
    ...monthly('figma', 'figma-professional', '375000', 'NV-ITA2', 2),
    renewalInDays: 20,
    seatCounting: 'MEMBERS',
    invoicedLater: true,
  },
  { ...monthly('canva', 'canva-teams', '250000', 'NV-ITA2', 3), renewalInDays: 20 },
  {
    ...monthly('github', 'github-team', '100000', 'NV-ITA1', 4),
    originalPrice: { amount: '3.75', currency: 'USD' },
    renewalInDays: 20,
  },
  { ...monthly('adobe', 'adobe-cc-all-apps', '1500000', 'NV-ITA2', 2), renewalInDays: 20 },
  { ...monthly('jira', 'jira-standard', '190000', 'NV-ITA1', 3), renewalInDays: 20 },
  { ...monthly('chatgpt', 'chatgpt-team', '625000', 'NV-ITA1', 2), renewalInDays: 20 },
];

const LOTS: DemoLot[] = [
  {
    key: 'm365-office-stock',
    plan: 'm365-office-2024',
    licenseCount: 8,
    unitPrice: { amount: '3500000', currency: 'VND' },
    purpose: 'STOCK',
    purchasedDaysAgo: 40,
    responsible: 'NV-ITA1',
  },
  {
    key: 'm365-visio-stock',
    plan: 'm365-visio-2024',
    licenseCount: 3,
    unitPrice: { amount: '2900000', currency: 'VND' },
    purpose: 'STOCK',
    purchasedDaysAgo: 40,
    responsible: 'NV-ITA1',
  },
];

export const SHARED_DEMO_V5_CATALOG: Pick<DemoFixture, 'applications' | 'subscriptions' | 'lots'> = {
  applications: withReferencePrices(APPLICATIONS, SUBSCRIPTIONS, LOTS),
  subscriptions: SUBSCRIPTIONS,
  lots: LOTS,
};
