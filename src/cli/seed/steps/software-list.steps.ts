import { searchKey } from '../../../core/search-key';
import { as, listAll, summarize, tag } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoDepartment, DemoDepartmentSoftware, DemoSoftwareProposal } from '../fixture/demo-fixture.types';

type Result = { status: StepOutcome['status']; label: string };

interface ProposalRow {
  proposalId: string;
  kind: 'CATALOG' | 'NEW_APPLICATION';
  reason: string;
  intake: { softwareName: string } | null;
  state: 'PENDING' | 'ACCEPTED' | 'REJECTED';
}

function departmentOf(ctx: DemoRunContext, code: string): DemoDepartment {
  const found = ctx.fixture.departments.find((candidate) => candidate.code === code);
  if (!found) throw new Error(`The software list names a department the fixture does not declare: ${code}`);

  return found;
}

/** The IT Admin in charge of the department: the one person who writes its list and decides the proposals of its head (P16, P18). */
function itAdminOf(ctx: DemoRunContext, code: string): string {
  const admin = departmentOf(ctx, code).itAdmin;
  if (!admin) throw new Error(`The department ${code} has no IT Admin to write its software list`);

  return admin;
}

/**
 * The list of a department is the dataset's once it holds any entry: entries the IT Admin added or took out since are theirs, and a rerun
 * never puts back what they removed. An empty list gets every place of the fixture in one call.
 */
async function oneList(ctx: DemoRunContext, list: DemoDepartmentSoftware): Promise<Result> {
  const label = `${list.department}: ${list.items.length} mục`;
  const departmentId = ctx.ids.departments.get(list.department);
  if (!departmentId) return { status: 'conflict', label: `${list.department}: phòng chưa có` };
  const admin = await as(ctx, itAdminOf(ctx, list.department));
  const existing = await listAll<{ entryId: string }>(ctx, admin, `/departments/${departmentId}/software-list`);
  if (existing.length > 0) return { status: 'present', label: `${list.department}: ${existing.length} mục` };
  if (ctx.mode === 'plan') return { status: 'planned', label };
  await ctx.api.call(admin, 'POST', `/departments/${departmentId}/software-list/changes`, {
    add: list.items.map((item) => ({
      applicationId: ctx.ids.applications.get(item.application),
      ...(item.plan ? { planId: ctx.ids.plans.get(item.plan) } : {}),
      ...(item.note ? { note: item.note } : {}),
    })),
  });

  return { status: 'done', label };
}

async function lists(ctx: DemoRunContext): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const list of ctx.fixture.departmentSoftware) results.push(await oneList(ctx, list));

  return summarize(results);
}

async function ensureAcceptedApplication(
  ctx: DemoRunContext,
  admin: string,
  proposal: Extract<DemoSoftwareProposal, { kind: 'NEW_APPLICATION' }>,
): Promise<{ applicationId: string; planId: string }> {
  const spec = proposal.acceptApplication!;
  const targetKey = searchKey(proposal.softwareName);
  const existingApps = await listAll<{ id: string; name: string }>(
    ctx,
    admin,
    `/applications?search=${encodeURIComponent(proposal.softwareName)}`,
  );
  let applicationId = existingApps.find((app) => searchKey(app.name) === targetKey)?.id;
  if (!applicationId) {
    const groups = await listAll<{ id: string; name: string }>(ctx, admin, '/functional-groups');
    const functionalGroupId = groups.find((group) => group.name === spec.functionalGroup)?.id;
    if (!functionalGroupId) {
      throw new Error(
        `Missing functional group ${spec.functionalGroup} for seeded NEW_APPLICATION ${proposal.softwareName}`,
      );
    }
    const created = await ctx.api.call<{ id: string }>(admin, 'POST', '/applications', {
      name: proposal.softwareName,
      functionalGroupId,
      dataSensitivity: spec.dataSensitivity,
      plan: {
        name: spec.planName,
        provisioningType: proposal.internalSoftware ? 'K5' : 'K2',
        controlLevel: spec.review.controlLevel,
      },
    });
    applicationId = created.id;
  }
  const plans = await listAll<{ id: string; name: string }>(ctx, admin, `/plans?applicationId=${applicationId}`);
  const planId = plans.find((plan) => plan.name === spec.planName)?.id ?? plans[0]?.id;
  if (!planId) throw new Error(`Missing plan for seeded NEW_APPLICATION ${proposal.softwareName}`);

  return { applicationId, planId };
}

function findMatchingProposal(rows: ProposalRow[], proposal: DemoSoftwareProposal, marker: string) {
  if (proposal.kind === 'NEW_APPLICATION') {
    const key = searchKey(proposal.softwareName);

    return rows.find((row) => row.kind === 'NEW_APPLICATION' && searchKey(row.intake?.softwareName ?? '') === key);
  }

  return rows.find((row) => row.reason.startsWith(marker));
}

function buildProposalBody(ctx: DemoRunContext, proposal: DemoSoftwareProposal, marker: string): object {
  if (proposal.kind !== 'NEW_APPLICATION') {
    return {
      applicationId: ctx.ids.applications.get(proposal.application),
      ...(proposal.plan ? { planId: ctx.ids.plans.get(proposal.plan) } : {}),
      reason: `${marker} ${proposal.reason}`,
    };
  }

  return {
    kind: 'NEW_APPLICATION',
    softwareName: proposal.softwareName,
    homepageUrl: proposal.homepageUrl,
    vendorName: proposal.vendorName,
    purpose: proposal.purpose,
    expectedUsers: proposal.expectedUsers,
    dataClass: proposal.dataClass,
    needsSso: proposal.needsSso,
    ...(proposal.integrationNote !== undefined ? { integrationNote: proposal.integrationNote } : {}),
    alternativesConsidered: proposal.alternativesConsidered,
    internalSoftware: proposal.internalSoftware,
    ...(proposal.expectedPlanNote !== undefined ? { expectedPlanNote: proposal.expectedPlanNote } : {}),
    ...(proposal.referenceUrl !== undefined ? { referenceUrl: proposal.referenceUrl } : {}),
    reason: `${marker} ${proposal.reason}`,
  };
}

async function catalogHasSoftware(ctx: DemoRunContext, admin: string, softwareName: string): Promise<boolean> {
  const existingApps = await listAll<{ id: string; name: string }>(
    ctx,
    admin,
    `/applications?search=${encodeURIComponent(softwareName)}`,
  );

  return existingApps.some((app) => searchKey(app.name) === searchKey(softwareName));
}

/**
 * A proposal of the head, identified by tag (CATALOG) or `(department, normalized_software_name)` (NEW_APPLICATION, SPEC §11.2.6),
 * then brought to the fixture's outcome.
 */
async function oneProposal(ctx: DemoRunContext, proposal: DemoSoftwareProposal): Promise<Result> {
  const label = `${proposal.key} ${proposal.department} → ${proposal.outcome}`;
  const department = departmentOf(ctx, proposal.department);
  const departmentId = ctx.ids.departments.get(proposal.department);
  if (!departmentId || !department.head) return { status: 'conflict', label: `${label}: phòng chưa có trưởng phòng` };
  const admin = await as(ctx, itAdminOf(ctx, proposal.department));
  const marker = tag(ctx, proposal.key);
  const rows = await listAll<ProposalRow>(ctx, admin, `/department-software-proposals?departmentId=${departmentId}`);
  let found = findMatchingProposal(rows, proposal, marker);
  let moved = false;
  if (!found) {
    if (ctx.mode === 'plan') return { status: 'planned', label };
    if (proposal.kind === 'NEW_APPLICATION' && (await catalogHasSoftware(ctx, admin, proposal.softwareName))) {
      return { status: 'present', label };
    }
    const head = await as(ctx, department.head);
    const body = buildProposalBody(ctx, proposal, marker);
    found = (await ctx.api.call<{ proposal: ProposalRow }>(head, 'POST', '/department-software-proposals', body))
      .proposal;
    moved = true;
  }
  if (found.state === proposal.outcome) return { status: moved ? 'done' : 'present', label };

  return decide(ctx, { admin, found, proposal, marker, label });
}

/** The IT Admin in charge accepts a waiting proposal, or rejects it with a reason; one that is already decided another way is reported. */
async function decide(
  ctx: DemoRunContext,
  at: { admin: string; found: ProposalRow; proposal: DemoSoftwareProposal; marker: string; label: string },
): Promise<Result> {
  const { admin, found, proposal, marker, label } = at;
  const route = proposal.outcome === 'ACCEPTED' ? 'acceptance' : proposal.outcome === 'REJECTED' ? 'rejection' : null;
  if (found.state !== 'PENDING' || route === null || (route === 'rejection' && !proposal.rejectionReason))
    return { status: 'conflict', label: `${label}: đang ${found.state}` };
  if (ctx.mode === 'plan') return { status: 'planned', label };
  let body: object | undefined;
  if (route === 'rejection') {
    body = { reason: `${marker} ${proposal.rejectionReason}` };
  } else if (proposal.kind === 'NEW_APPLICATION' && proposal.acceptApplication) {
    const { applicationId, planId } = await ensureAcceptedApplication(ctx, admin, proposal);
    body = { applicationId, planId, review: proposal.acceptApplication.review };
  }
  await ctx.api.call(admin, 'POST', `/department-software-proposals/${found.proposalId}/${route}`, body);

  return { status: 'done', label };
}

async function proposals(ctx: DemoRunContext): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const proposal of ctx.fixture.softwareProposals) results.push(await oneProposal(ctx, proposal));

  return summarize(results);
}

export const SOFTWARE_LIST_STEPS: readonly DemoStep[] = [
  {
    key: 'software.lists',
    title: 'Danh sách phần mềm của phòng (IT Admin phụ trách phòng)',
    needs: ['catalog.plans', 'org.it-admins'],
    run: lists,
  },
  {
    key: 'software.proposals',
    title: 'Đề xuất thêm vào danh sách: một chờ, một bị từ chối có lý do (trưởng phòng, IT Admin)',
    needs: ['software.lists', 'org.heads'],
    run: proposals,
  },
];
