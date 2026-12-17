import { Injectable } from '@nestjs/common';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicensingApi } from '../../licensing/public/licensing.api';
import type { PlanSwitchBrief } from './plan-switch-brief.dto';

@Injectable()
export class PlanSwitchBriefsService {
  constructor(
    private readonly licensing: LicensingApi,
    private readonly catalog: CatalogApi,
  ) {}

  async briefsOf(
    switches: readonly { requestId: string; fromAssignmentId: string | null }[],
  ): Promise<Map<string, PlanSwitchBrief>> {
    const references = switches.filter(
      (entry): entry is { requestId: string; fromAssignmentId: string } => entry.fromAssignmentId !== null,
    );
    if (references.length === 0) return new Map();

    const seats = await this.licensing.findAssignmentsByIds([
      ...new Set(references.map((entry) => entry.fromAssignmentId)),
    ]);
    const seatById = new Map(seats.map((seat) => [seat.id, seat]));
    if (seats.length === 0) return new Map();

    const targets = await this.catalog.findPlanSeatTargets([...new Set(seats.map((seat) => seat.planId))]);
    const targetById = new Map(targets.map((target) => [target.planId, target]));
    const result = new Map<string, PlanSwitchBrief>();
    for (const { requestId, fromAssignmentId } of references) {
      const seat = seatById.get(fromAssignmentId);
      const target = seat ? targetById.get(seat.planId) : undefined;
      if (target) result.set(requestId, { fromAssignmentId, fromPlan: { id: target.planId, name: target.planName } });
    }
    return result;
  }
}
