import { Injectable, OnModuleInit } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { DepartureReminderHook, type DepartureReminder } from '../../licensing/public/licensing.extension-points';
import { RevocationOverdueService } from './revocation-overdue.service';

@Injectable()
export class DepartureReminderListener implements DepartureReminder, OnModuleInit {
  static readonly binds = [DepartureReminderHook] as const;

  constructor(
    private readonly hook: DepartureReminderHook,
    private readonly overdue: RevocationOverdueService,
  ) {}

  onModuleInit(): void {
    this.hook.bind(this);
  }

  async remindedByCase(employeeIds: readonly string[], today: BusinessDate): Promise<ReadonlySet<string>> {
    const candidates = new Set(employeeIds);
    const overdue = await this.overdue.overdueCases(today);
    return new Set(overdue.map((row) => row.employeeId).filter((id) => candidates.has(id)));
  }
}
