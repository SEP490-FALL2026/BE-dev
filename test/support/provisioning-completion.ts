const taskPath = (id: string, route: string) => `/api/v1/provisioning-tasks/${id}/${route}`;

type GrantRoute =
  'personal-completion' | 'seat-completion' | 'key-completion' | 'internal-completion' | 'extension-completion';
const revocationRoutes: Readonly<Record<string, string>> = {
  ACCOUNT_REMOVED: 'seat-revocation',
  ALREADY_GONE: 'seat-revocation',
  RENEWAL_CANCELLED: 'personal-revocation',
  KEY_DEACTIVATED: 'key-revocation',
  OFF_SYSTEM_REVOKED: 'internal-revocation',
};

export function grantCompletionPath(id: string, body: object, route?: GrantRoute): string {
  const selected =
    route ??
    ('licenseKeyId' in body ? 'key-completion' : 'k1Checklist' in body ? 'personal-completion' : 'seat-completion');
  return taskPath(id, selected);
}

export function revocationRequest(id: string, body: object) {
  const { completion, ...fields } = body as { completion?: string };
  const route = completion === undefined ? 'seat-revocation' : revocationRoutes[completion];
  if (!route) throw new Error(`Unknown revocation completion: ${completion}`);
  return {
    path: taskPath(id, route),
    body: route === 'seat-revocation' ? { ...fields, outcome: completion } : fields,
  };
}
