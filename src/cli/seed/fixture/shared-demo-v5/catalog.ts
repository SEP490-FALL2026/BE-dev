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
    k2('m365-business-standard', 'Business Standard', { tier: 'Business Standard' }), // P01
    k4('m365-office-2024', 'Office Home & Business 2024', { keyBinding: 'DEVICE_KEY', referencePrice: '6250000' }), // P02 ($249.99)
    k4('m365-visio-2024', 'Visio Standard 2024', { keyBinding: 'ACCOUNT', referencePrice: '7750000' }), // P03 ($309.99, US store)
  ]),
  app('google-workspace', 'Google Workspace', 'Google', 'Văn phòng & cộng tác', [
    k2('gws-business-standard', 'Business Standard', { tier: 'Business Standard' }),
  ]), // P04
  app('figma', 'Figma', 'Figma', 'Thiết kế & sáng tạo', [
    k2('figma-professional', 'Professional (Full seat)', {
      tier: 'Professional',
      revocationNote: 'Chuyển quyền sở hữu các tệp thiết kế cá nhân sang thư mục của phòng trước khi gỡ.',
    }),
    k2('figma-professional-dev', 'Professional (Dev seat)', { tier: 'Professional' }),
  ]), // P05
  app('canva', 'Canva', 'Canva', 'Thiết kế & sáng tạo', [
    k2('canva-teams', 'Business', { tier: 'Business' }),
    k2('canva-business-annual', 'Business (annual)', { tier: 'Business' }),
  ]), // P06
  app('github', 'GitHub', 'GitHub', 'Lập trình & kỹ thuật', [k2('github-team', 'Team')], 'HIGH'), // P07
  app('jira', 'Jira', 'Atlassian', 'Lập trình & kỹ thuật', [k2('jira-standard', 'Standard', { tier: 'Standard' })]), // P08
  app('antigravity', 'Google Antigravity', 'Google', 'Trợ lý AI', [
    {
      key: 'antigravity-ai-pro',
      name: 'Google AI Pro',
      provisioningType: 'K1',
      controlLevel: 'PARTIAL',
      sharingPolicy: 'NOT_ALLOWED',
      referencePrice: '500000',
      referenceCommitmentMonths: 1,
    },
  ]),
  app(
    'claude',
    'Claude',
    'Anthropic',
    'Trợ lý AI',
    [
      k2('claude-team-standard', 'Team (Standard)'),
      k2('claude-team-premium', 'Team (Premium)'),
      {
        key: 'claude-code',
        name: 'Pro',
        provisioningType: 'K1',
        controlLevel: 'PARTIAL',
        sharingPolicy: 'NOT_ALLOWED',
        referencePrice: '500000',
        referenceCommitmentMonths: 1,
      },
    ],
    'HIGH',
  ),
  app(
    'chatgpt',
    'ChatGPT',
    'OpenAI',
    'Trợ lý AI',
    [
      k2('chatgpt-team', 'Business (Standard seat)', { tier: 'Business' }), // P09
      k2('chatgpt-team-premium', 'Business (Premium seat)', {
        tier: 'Business',
        referencePrice: '2595000',
        referenceCommitmentMonths: 1,
      }),
      {
        key: 'chatgpt-plus',
        name: 'Plus',
        provisioningType: 'K1',
        controlLevel: 'PARTIAL',
        sharingPolicy: 'NOT_ALLOWED',
        referencePrice: '500000',
        referenceCommitmentMonths: 1,
      }, // P10
    ],
    'HIGH',
  ),
  // Retired application with no subscription and no seat (`catalog.retirement`).
  app(
    'skype',
    'Skype for Business',
    'Microsoft',
    'Liên lạc (email, chat, họp)',
    [k2('skype-business', 'Online Plan 2', { tier: 'Online Plan 2' })],
    'LOW',
  ),
];

/** The applications IT stopped using: nothing is bought for them and nobody holds a seat. */
export const RETIRED_APPLICATIONS_V5: readonly string[] = ['skype'];

const SUBSCRIPTIONS: DemoSubscription[] = [
  { ...monthly('m365', 'm365-business-standard', '313000', 'NV-ITA1', 3), renewalInDays: 20 },
  { ...monthly('google-workspace', 'gws-business-standard', '420000', 'NV-ITA3', 7), renewalInDays: 20 },
  {
    key: 'figma',
    lines: [
      { plan: 'figma-professional', monthlyUnitPrice: { amount: '500000', currency: 'VND' }, quantity: 8 },
      { plan: 'figma-professional-dev', monthlyUnitPrice: { amount: '375000', currency: 'VND' }, quantity: 1 },
    ],
    kind: 'TERM',
    billingCycle: 'MONTHLY',
    termMonths: 1,
    responsible: 'NV-ITA2',
    freeAfterBaseline: 0,
    renewalInDays: 20,
    seatCounting: 'MEMBERS',
    invoicedLater: true,
  },
  { ...monthly('canva', 'canva-teams', '625000', 'NV-ITA2', 3), renewalInDays: 5 },
  {
    key: 'canva-annual',
    plan: 'canva-business-annual',
    kind: 'TERM',
    billingCycle: 'ANNUAL',
    termMonths: 12,
    quantity: 1,
    freeAfterBaseline: 0,
    unitPrice: { amount: '7500000', currency: 'VND' },
    renewalInDays: 365,
    responsible: 'NV-ITA2',
    autoRenew: false,
  },
  {
    ...monthly('github', 'github-team', '100000', 'NV-ITA1', 2),
    startMonthsAgo: 3,
    originalPrice: { amount: '4.00', currency: 'USD' },
    renewalInDays: 5,
  },
  { ...monthly('jira', 'jira-standard', '212000', 'NV-ITA1', 3), renewalInDays: 20, startMonthsAgo: 3 },
  { ...monthly('chatgpt', 'chatgpt-team', '649000', 'NV-ITA1', 2), renewalInDays: 20 },
  {
    key: 'claude',
    lines: [
      { plan: 'claude-team-standard', monthlyUnitPrice: { amount: '625000', currency: 'VND' }, quantity: 4 },
      { plan: 'claude-team-premium', monthlyUnitPrice: { amount: '3125000', currency: 'VND' }, quantity: 2 },
    ],
    kind: 'TERM',
    billingCycle: 'MONTHLY',
    termMonths: 1,
    responsible: 'NV-ITA1',
    freeAfterBaseline: 0,
    renewalInDays: 20,
  },
];

const LOTS: DemoLot[] = [
  {
    key: 'm365-office-stock',
    plan: 'm365-office-2024',
    licenseCount: 8,
    unitPrice: { amount: '6250000', currency: 'VND' },
    purpose: 'STOCK',
    purchasedDaysAgo: 40,
    responsible: 'NV-ITA1',
  },
  {
    key: 'm365-visio-stock',
    plan: 'm365-visio-2024',
    licenseCount: 3,
    unitPrice: { amount: '7750000', currency: 'VND' },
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
