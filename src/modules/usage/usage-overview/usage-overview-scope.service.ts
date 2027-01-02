import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { DevicesApi } from '../../devices/public/devices.api';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { leaverCutoff } from '../public/usage-retention.policy';

/** A person of the scope of an IT Admin, and the department they are read under. */
export interface ScopedPerson {
  employeeId: string;
  departmentId: string;
}

/** One person asked for by id, and whether their usage is the IT Admin's to read. */
export interface ScopedEmployee extends ScopedPerson {
  employeeCode: string;
}

/**
 * Whose usage an IT Admin reads (`QĐ-111ax`, R-20, D8): the people of the departments that name them and, while a department has no usable IT
 * Admin, of that one too (`getItAdminScope`) — never a department the caller sends. A filter outside that reach finds nobody, an id outside
 * it finds nothing (the caller answers 404): a department or a person outside the scope is not told apart from one that does not exist.
 * Writing keeps `IT Admin khác xử lý thay`; only reading usage is bound here.
 */
@Injectable()
export class UsageOverviewScopeService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
    private readonly devices: DevicesApi,
  ) {}

  /** The departments the IT Admin reads. */
  scopeOf(actor: AuthenticatedPrincipal): Promise<string[]> {
    return this.organizationReads.getItAdminScope(actor.employeeId, (ids) =>
      this.identity.findUsableItAdminEmployeeIds(ids),
    );
  }

  /** The departments where the IT Admin may write (in charge or active substitute; never the unassigned fallback queue). */
  actingScopeOf(actor: AuthenticatedPrincipal, tx?: DbTx): Promise<string[]> {
    return this.organizationReads.getItAdminActingScope(
      actor.employeeId,
      (ids) => this.identity.findUsableItAdminEmployeeIds(ids, tx),
      tx,
    );
  }

  /**
   * The people a list reads: those placed today in the department asked for, or in any department of the scope when none is asked for, or
   * the one person asked for. A department or a person outside the scope gives nobody (a filter outside the scope is an empty answer, D8).
   */
  async peopleOf(
    actor: AuthenticatedPrincipal,
    filter: { departmentId?: string | undefined; employeeId?: string | undefined },
    today: BusinessDate,
  ): Promise<ScopedPerson[]> {
    const scope = await this.scopeOf(actor);
    if (filter.departmentId !== undefined && !scope.includes(filter.departmentId)) return [];
    const departmentIds = filter.departmentId === undefined ? scope : [filter.departmentId];
    if (departmentIds.length === 0) return [];
    if (filter.employeeId !== undefined) {
      const one = await this.employeeIn(filter.employeeId, departmentIds, today);

      return one ? [{ employeeId: one.employeeId, departmentId: one.departmentId }] : [];
    }
    const memberIds = await this.organizationReads.getMemberIdsOfDepartments(departmentIds, today);
    const units = await this.organizationReads.getOwningUnits(memberIds, today);

    return memberIds.flatMap((employeeId) => {
      const unit = units.get(employeeId);

      return unit && departmentIds.includes(unit.departmentId) ? [{ employeeId, departmentId: unit.departmentId }] : [];
    });
  }

  /** The person asked for by id when their department (the last one they were placed in, if they left) is in the scope; null otherwise. */
  async employeeInScope(
    actor: AuthenticatedPrincipal,
    employeeId: string,
    today: BusinessDate,
  ): Promise<ScopedEmployee | null> {
    return this.employeeIn(employeeId, await this.scopeOf(actor), today);
  }

  /** True when `employeeId` is a terminated leaver whose retention window has expired on `today` (`N1`). */
  isPurgedLeaver(employeeId: string, today: BusinessDate, tx?: DbTx): Promise<boolean> {
    return this.organizationReads.isLeaverBy(employeeId, leaverCutoff(today), tx);
  }

  /**
   * The registrations of a machine, ended ones too, held by a person the IT Admin reads: the days a collector counted on a machine are the usage
   * of whoever held it that day, so a machine that changed hands shows each IT Admin only the registrations of the people of their departments.
   * Empty when none is (the caller answers an empty page, D8).
   */
  async registrationIdsOfDevice(actor: AuthenticatedPrincipal, deviceId: string): Promise<string[]> {
    const regs = await this.registrationsInDepartments(deviceId, await this.scopeOf(actor));

    return regs.map(({ id }) => id);
  }

  /**
   * Registrations of a machine held by people in departments where `actor` holds write authority (in charge or active substitute,
   * never unassigned fallback queue).
   */
  actingRegistrationsOfDevice(
    actor: AuthenticatedPrincipal,
    deviceId: string,
    tx?: DbTx,
  ): Promise<ReadonlyArray<{ id: string; holderEmployeeId: string }>> {
    return this.actingScopeOf(actor, tx).then((scope) => this.registrationsInDepartments(deviceId, scope, tx));
  }

  private async registrationsInDepartments(
    deviceId: string,
    departmentIds: readonly string[],
    tx?: DbTx,
  ): Promise<ReadonlyArray<{ id: string; holderEmployeeId: string }>> {
    if (departmentIds.length === 0) return [];
    const registrations = await this.devices.registrationsOfDevice(deviceId, tx);
    if (registrations.length === 0) return [];
    const today = await this.organizationReads.businessToday(new Date(), tx);
    const allowed = new Map<string, boolean>();
    for (const { holderEmployeeId } of registrations) {
      if (!allowed.has(holderEmployeeId)) {
        allowed.set(holderEmployeeId, (await this.employeeIn(holderEmployeeId, departmentIds, today, tx)) !== null);
      }
    }

    return registrations.filter(({ holderEmployeeId }) => allowed.get(holderEmployeeId));
  }

  private async employeeIn(
    employeeId: string,
    departmentIds: readonly string[],
    today: BusinessDate,
    tx?: DbTx,
  ): Promise<ScopedEmployee | null> {
    if (departmentIds.length === 0) return null;
    const placement = await this.organizationReads.getLastPlacement(employeeId, today, tx);
    if (!placement || !departmentIds.includes(placement.departmentId)) return null;
    const employee = await this.organizationReads.getEmployee(employeeId, tx);

    return employee ? { employeeId, departmentId: placement.departmentId, employeeCode: employee.employeeCode } : null;
  }
}
