import { assembleTicketView, type TicketViewReaders } from './request-ticket-detail-view.service';
import type { RequestTicketRawView } from './request-ticket.types';

const TS = new Date('2026-06-01T08:00:00.000Z');
const REPLY_TS = new Date('2026-06-02T09:00:00.000Z');

const rawTicket = (overrides: Partial<RequestTicketRawView> = {}): RequestTicketRawView => ({
  id: 'ticket-1',
  requesterEmployeeId: 'emp-req',
  departmentId: 'dept-1',
  submittedAt: TS,
  items: [
    {
      position: 1,
      requestId: 'req-1',
      planId: 'plan-1',
      state: 'PENDING',
      termMonths: 4,
      routingMode: 'VIA_HEAD',
      latestReply: null,
    },
    {
      position: 2,
      requestId: 'req-2',
      planId: 'plan-2',
      state: 'AWAITING_SPEND_DECISION',
      termMonths: null,
      routingMode: 'ONE_STEP',
      latestReply: {
        kind: 'HEAD_RESUBMISSION',
        note: 'Adjusted after budget check',
        authorEmployeeId: 'emp-head',
        createdAt: REPLY_TS,
      },
    },
  ],
  ...overrides,
});

function buildReaders() {
  const getEmployees = jest.fn().mockResolvedValue([
    { id: 'emp-req', employeeCode: 'E-01', fullName: 'Requester One' },
    { id: 'emp-head', employeeCode: 'E-02', fullName: 'Head Two' },
  ]);
  const getDepartmentBrief = jest.fn().mockResolvedValue({ id: 'dept-1', code: 'D-ENG', name: 'Engineering' });
  const getPlanSummaries = jest.fn().mockResolvedValue([
    { planId: 'plan-1', planName: 'Figma Org' },
    { planId: 'plan-2', planName: 'Miro Business' },
  ]);

  const readers = {
    organizationReads: { getEmployees, getDepartmentBrief },
    catalog: { getPlanSummaries },
  } as unknown as TicketViewReaders;

  return { readers, getEmployees, getDepartmentBrief, getPlanSummaries };
}

describe('assembleTicketView', () => {
  it('assembles requester, department, plans, and distinct reply authors across items', async () => {
    const { readers, getEmployees, getDepartmentBrief, getPlanSummaries } = buildReaders();

    const view = await assembleTicketView(rawTicket(), readers);

    expect(getEmployees).toHaveBeenCalledWith(['emp-req', 'emp-head']);
    expect(getDepartmentBrief).toHaveBeenCalledWith('dept-1');
    expect(getPlanSummaries).toHaveBeenCalledWith(['plan-1', 'plan-2']);
    expect(view).toEqual({
      id: 'ticket-1',
      requester: { employeeId: 'emp-req', employeeCode: 'E-01', fullName: 'Requester One' },
      department: { id: 'dept-1', code: 'D-ENG', name: 'Engineering' },
      submittedAt: TS,
      items: [
        {
          position: 1,
          requestId: 'req-1',
          plan: { id: 'plan-1', name: 'Figma Org' },
          state: 'PENDING',
          termMonths: 4,
          routingMode: 'VIA_HEAD',
          latestReply: null,
        },
        {
          position: 2,
          requestId: 'req-2',
          plan: { id: 'plan-2', name: 'Miro Business' },
          state: 'AWAITING_SPEND_DECISION',
          termMonths: null,
          routingMode: 'ONE_STEP',
          latestReply: {
            kind: 'HEAD_RESUBMISSION',
            note: 'Adjusted after budget check',
            author: { id: 'emp-head', name: 'Head Two' },
            createdAt: REPLY_TS,
          },
        },
      ],
    });
  });

  it('skips catalog lookup when the ticket has no items', async () => {
    const { readers, getEmployees, getPlanSummaries } = buildReaders();

    const view = await assembleTicketView(rawTicket({ items: [] }), readers);

    expect(getEmployees).toHaveBeenCalledWith(['emp-req']);
    expect(getPlanSummaries).not.toHaveBeenCalled();
    expect(view.items).toEqual([]);
  });

  it('throws when the requester or department is missing', async () => {
    const { readers, getEmployees, getDepartmentBrief } = buildReaders();
    getEmployees.mockResolvedValueOnce([]);

    await expect(assembleTicketView(rawTicket(), readers)).rejects.toThrow(
      'The ticket ticket-1 points at a missing requester or department.',
    );

    getDepartmentBrief.mockResolvedValueOnce(null);
    await expect(assembleTicketView(rawTicket(), readers)).rejects.toThrow(
      'The ticket ticket-1 points at a missing requester or department.',
    );
  });

  it('throws when an item plan or reply author is missing', async () => {
    const { readers, getPlanSummaries, getEmployees } = buildReaders();
    getPlanSummaries.mockResolvedValueOnce([{ planId: 'plan-1', planName: 'Figma Org' }]);

    await expect(assembleTicketView(rawTicket(), readers)).rejects.toThrow(
      'The plan plan-2 of ticket item req-2 does not exist.',
    );

    getEmployees.mockResolvedValueOnce([{ id: 'emp-req', employeeCode: 'E-01', fullName: 'Requester One' }]);
    await expect(assembleTicketView(rawTicket(), readers)).rejects.toThrow(
      'The reply author emp-head of req-2 does not exist.',
    );
  });
});
