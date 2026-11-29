import { ProvisioningEvidenceFileInvalidError } from '../provisioning.errors';
import { PROVISIONING_EVIDENCE_FILES_MAX as EVIDENCE_FILES_MAX } from '../../../catalog/public/catalog.types';
export { EVIDENCE_FILES_MAX };
export function assertEvidenceFileList(ids: readonly string[] | undefined): string[] {
  if (!ids) return [];
  if (ids.length > EVIDENCE_FILES_MAX) throw new ProvisioningEvidenceFileInvalidError('TOO_MANY');
  const canonical = ids.map((id) => id.toLowerCase());
  if (new Set(canonical).size !== ids.length) throw new ProvisioningEvidenceFileInvalidError('DUPLICATE');
  return canonical.sort();
}
