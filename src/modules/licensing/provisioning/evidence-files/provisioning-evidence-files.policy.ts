import { assertEvidenceFileList as assertFileList } from '../../../../core/evidence/evidence-files.policy';
import { ProvisioningEvidenceFileInvalidError } from '../provisioning.errors';
import { PROVISIONING_EVIDENCE_FILES_MAX as EVIDENCE_FILES_MAX } from '../../../catalog/public/catalog.types';
export { EVIDENCE_FILES_MAX };
export function assertEvidenceFileList(ids: readonly string[] | undefined): string[] {
  return assertFileList(ids, EVIDENCE_FILES_MAX, (problem) => new ProvisioningEvidenceFileInvalidError(problem));
}
