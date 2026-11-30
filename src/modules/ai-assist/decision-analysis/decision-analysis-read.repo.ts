import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { AiProviderMode } from '../ai-service/ai-service.types';

@Injectable()
export class DecisionAnalysisReadRepo {
  constructor(private readonly prisma: PrismaService) {}

  current(kind: 'REQUEST' | 'TICKET' | 'GROUP', id: string, stepIds: readonly string[], providerMode: AiProviderMode) {
    return this.prisma.requestAnalysis.findFirst({
      where: { subjectKind: kind, subjectId: id, stepId: { in: [...stepIds] }, providerMode },
      select: { id: true, invocationId: true, providerMode: true, status: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }
}
