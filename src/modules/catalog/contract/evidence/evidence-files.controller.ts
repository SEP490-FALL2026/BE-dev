import { Controller, Get, Header, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiErrorResponses,
  FORBIDDEN_EXAMPLE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  UNAUTHENTICATED_RESPONSE,
  VALIDATION_EXAMPLE,
} from '../../../../infrastructure/http/decorators/api-error-responses.decorator';
import { ApiSuccessResponse } from '../../../../infrastructure/http/decorators/api-success-response.decorator';
import { RequireRoles } from '../../../../infrastructure/security/decorators/access.decorators';
import { CurrentPrincipal } from '../../../../infrastructure/security/models/current-principal';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { DocumentLinkResponseDto, EvidenceFilePageResponseDto } from '../../public/evidence-files.dto';
import { CONTRACT_ERROR_EXAMPLES, toContractApiException } from '../contract.http-errors';
import { EvidenceFileQueryService } from './contract-evidence-query.service';
import { EvidenceFileIdDto, EvidenceFileListQueryDto, EvidenceOwnerQueryDto } from './contract-evidence.dto';

const ERRORS = [
  UNAUTHENTICATED_RESPONSE,
  GUARDED_SERVICE_UNAVAILABLE_RESPONSE,
  {
    status: HttpStatus.FORBIDDEN,
    description: 'Only IT Admin, Finance, or Super Admin may read these files.',
    examples: [FORBIDDEN_EXAMPLE],
  },
  {
    status: HttpStatus.NOT_FOUND,
    description: 'The owner or evidence file is missing or hidden from this caller.',
    examples: [CONTRACT_ERROR_EXAMPLES.EVIDENCE_FILE_NOT_FOUND],
  },
  {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The owner, file id or pagination is invalid.',
    examples: [VALIDATION_EXAMPLE],
  },
] as const;

@ApiTags('evidence-files')
@Controller({ path: 'evidence-files', version: '1' })
export class EvidenceFilesController {
  constructor(private readonly files: EvidenceFileQueryService) {}

  @Get()
  @RequireRoles('IT_ADMIN', 'FINANCE', 'SUPER_ADMIN')
  @ApiOperation({ operationId: 'evidenceFileList', summary: 'List attached evidence files for an owner' })
  @ApiSuccessResponse(EvidenceFilePageResponseDto, {
    message: 'EVIDENCE_FILE.LISTED',
    description: 'Evidence files ordered by attachment time and id.',
  })
  @ApiErrorResponses(...ERRORS)
  async list(@CurrentPrincipal() actor: AuthenticatedPrincipal, @Query() query: EvidenceFileListQueryDto) {
    const { ownerKind, ownerId, page, pageSize } = query;
    try {
      const result = await this.files.list(actor, { kind: ownerKind, id: ownerId }, { page, pageSize });
      return {
        items: result.items.map(({ attachedAt, ...file }) => ({ ...file, attachedAt: attachedAt.toISOString() })),
        pagination: result.pagination,
      };
    } catch (error) {
      throw toContractApiException(error);
    }
  }

  @Post(':fileId/links')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @RequireRoles('IT_ADMIN', 'FINANCE', 'SUPER_ADMIN')
  @ApiOperation({ operationId: 'evidenceFileLink', summary: 'Issue a link to an attached evidence file' })
  @ApiSuccessResponse(DocumentLinkResponseDto, {
    message: 'EVIDENCE_FILE.LINK_ISSUED',
    description: 'A download link valid for five minutes.',
  })
  @ApiErrorResponses(...ERRORS)
  async link(
    @CurrentPrincipal() actor: AuthenticatedPrincipal,
    @Query() query: EvidenceOwnerQueryDto,
    @Param() params: EvidenceFileIdDto,
  ) {
    try {
      const link = await this.files.link(actor, { kind: query.ownerKind, id: query.ownerId }, params.fileId);
      return { url: link.url, expiresAt: link.expiresAt.toISOString() };
    } catch (error) {
      throw toContractApiException(error);
    }
  }
}
