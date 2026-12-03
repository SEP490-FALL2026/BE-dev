import { Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess } from '../../public/catalog.extension-points';
import type { EvidenceOwner } from '../../public/catalog.types';
import { EvidenceFileNotFoundError } from '../contract.errors';
import { EvidenceDocumentService } from '../contract-evidence.service';

@Injectable()
export class EvidenceFileQueryService {
  constructor(
    private readonly files: EvidenceDocumentService,
    private readonly access: EvidenceReadAccess,
  ) {}

  private async requireVisibleOwner(actor: AuthenticatedPrincipal, owner: EvidenceOwner): Promise<void> {
    const reader = this.access.all().find((entry) => entry.kind === owner.kind);
    if (!reader || !(await reader.canRead(actor, owner.id))) throw new EvidenceFileNotFoundError();
  }

  async list(actor: AuthenticatedPrincipal, owner: EvidenceOwner, page: { page: number; pageSize: number }) {
    await this.requireVisibleOwner(actor, owner);
    return this.files.page(owner, page);
  }

  async link(actor: AuthenticatedPrincipal, owner: EvidenceOwner, documentId: string) {
    await this.requireVisibleOwner(actor, owner);
    const link = await this.files.issueLink(actor, { owner, documentId });
    if (!link) throw new EvidenceFileNotFoundError();
    return link;
  }
}
