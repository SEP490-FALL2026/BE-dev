import { Injectable, OnModuleInit } from '@nestjs/common';
import { distinctUuids } from '../../../core/uuid';
import {
  NotificationNameContributions,
  type NameKind,
  type NotificationNameSource,
} from '../../notifications/public/notifications.extension-points';
import { EmployeeDirectoryRepo } from './employee-directory.repo';

/**
 * Supplies employee display names to the notification inbox: `EMPLOYEE` returns full name only, while
 * `EMPLOYEE_DETAIL` returns `Full Name (employeeCode)` for IT-facing notices. Registers itself at module start so
 * `notifications` never imports `organization`: one read per kind per page; missing or non-uuid ids are simply absent.
 */
@Injectable()
export class EmployeeNotificationNamesListener implements NotificationNameSource, OnModuleInit {
  /** The extension points this class registers with (gate extension-wiring, R1). */
  static readonly binds = [NotificationNameContributions] as const;

  readonly kinds: readonly NameKind[] = ['EMPLOYEE', 'EMPLOYEE_DETAIL'];

  constructor(
    private readonly repo: EmployeeDirectoryRepo,
    private readonly nameSources: NotificationNameContributions,
  ) {}

  onModuleInit(): void {
    this.nameSources.add('organization.employee-names', this);
  }

  async names(kind: NameKind, ids: readonly string[]): Promise<ReadonlyMap<string, string>> {
    const wanted = distinctUuids(ids);
    if (wanted.length === 0) return new Map();
    if (kind === 'EMPLOYEE') return this.repo.namesOf(wanted);
    if (kind === 'EMPLOYEE_DETAIL') return this.repo.labelsOf(wanted);

    return new Map();
  }
}
