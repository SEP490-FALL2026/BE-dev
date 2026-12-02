import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class LocalDemoOutboxRepo {
  constructor(private readonly prisma: PrismaService) {}

  findSealedPayload(
    outboxId: string,
  ): Promise<{ id: string; payloadKeyId: string | null; payloadCiphertext: Uint8Array | null } | null> {
    return this.prisma.emailOutbox.findUnique({
      where: { id: outboxId },
      select: { id: true, payloadKeyId: true, payloadCiphertext: true },
    });
  }
}
