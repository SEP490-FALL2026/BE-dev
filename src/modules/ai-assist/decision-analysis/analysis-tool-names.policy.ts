import { escapeRegExp, fold, stripMarks } from '../invocation/text-fold.policy';

const toolFamilies = [
  ['Microsoft 365', 'M365', 'Office 365', 'O365', 'MS365', 'Office365'],
  ['Google Workspace', 'GWS', 'G Suite', 'GSuite'],
  ['Adobe Creative Cloud', 'Adobe', 'Photoshop', 'Illustrator'],
  ['GitHub Copilot', 'Copilot'],
] as const;
const legacyPlanNames = new Map([
  ['microsoft 365 business standard', 'Microsoft 365'],
  ['google workspace business standard', 'Google Workspace'],
]);
const tierWords = new Set([
  'team',
  'teams',
  'pro',
  'professional',
  'standard',
  'business',
  'plus',
  'premium',
  'enterprise',
  'basic',
  'starter',
  'free',
  'workplace',
  'for',
  'all',
  'apps',
]);
// Only the accented words count as a prefix (see `keepsPlanPrefix`): without marks "gọi" and "bạn" would match too.
const planPrefixes = ['goi', 'ban'] as const;
const planMarker = ' (plan: ';
const aliasMarker = ' (aliases: ';

export function normalizedToolName(text: string): string {
  return stripMarks(fold(text, true))
    .replace(/[\p{Pd}\s]+/gu, ' ')
    .trim();
}

export function namePattern(name: string): RegExp {
  const normalized = normalizedToolName(name);
  const escaped = escapeRegExp(normalized);
  return new RegExp(String.raw`(?<![\p{L}\p{N}])${escaped}(?![\p{L}\p{N}+#])`, 'gu');
}

export function quotesTool(
  reason: string,
  quote: string,
  names: readonly string[],
  allowsAnchor: (source: string, start: number, end: number, accented: string | null) => boolean = () => true,
): boolean {
  const source = normalizedToolName(reason);
  const marked = fold(reason, true)
    .replace(/[\p{Pd}\s]+/gu, ' ')
    .trim();
  const aligned = marked.length === source.length;
  const quoted = normalizedToolName(quote);
  if (!quoted) return false;
  const anchors = names
    .filter((name) => normalizedToolName(name))
    .flatMap((name) => {
      const hasPrefix = /^(?:goi|ban) /u.test(normalizedToolName(name));
      return [...source.matchAll(namePattern(name))].filter(
        (match) => !hasPrefix || (aligned && keepsPlanPrefix(marked.slice(match.index, match.index + match[0].length))),
      );
    });
  for (let at = source.indexOf(quoted); at >= 0; at = source.indexOf(quoted, at + 1)) {
    if (
      anchors.some((name) => {
        const end = name.index + name[0].length;
        return (
          name.index >= at &&
          end <= at + quoted.length &&
          allowsAnchor(source, name.index, end, aligned ? marked : null)
        );
      })
    )
      return true;
  }
  return false;
}

function isTierOnly(plan: string): boolean {
  const words = normalizedToolName(plan).match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.length > 0 && words.every((word) => tierWords.has(word));
}

function withoutPlanPrefix(normalized: string): string {
  const prefix = planPrefixes.find((entry) => normalized.startsWith(entry + ' '));
  return prefix ? normalized.slice(prefix.length + 1) : normalized;
}

export function heldPlanOf(label: string): string | undefined {
  const plan = label.split(aliasMarker)[0].split(planMarker)[1];
  return plan?.endsWith(')') ? plan.slice(0, -1) : undefined;
}

// "gói Team" and "bản Team" anchor a plan only with their marks; a name that is no such prefix is always fine.
export function keepsPlanPrefix(candidate: string): boolean {
  return !/^(?:goi|ban) /u.test(normalizedToolName(candidate)) || /^(?:gói|bản)\s/u.test(fold(candidate, true));
}

// The held tool's own name stays an anchor. Another plan of the same application, though, is named by that
// application too, so only the anchors that carry the held plan are kept then.
export function withoutRequestedNames(
  names: readonly string[],
  requested: readonly string[],
  heldPlan?: string,
): readonly string[] {
  const sources = requested.map(normalizedToolName).filter(Boolean);
  const plan = heldPlan === undefined ? '' : normalizedToolName(heldPlan);
  const sameApplication = plan !== '' && sources[0] === normalizedToolName(names[0]);
  return names.filter((name, index) => {
    const normalized = normalizedToolName(name);
    if (sameApplication && !normalized.includes(plan)) return false;
    return (
      (index === 0 && !sameApplication) ||
      !sources.some((source) => namePattern(withoutPlanPrefix(normalized)).test(source))
    );
  });
}

const genericSuffixes = /(?: (?:software|workplace|business|teams|pro|professional|enterprise|standard))+$/u;
const LABEL_PREFIX =
  /^(?:Đang giữ|Currently holds|Phòng có|Phong co|Department has|Đã đánh giá gói tương đương|Da danh gia goi tuong duong)\s+/iu;

export function reversedToolNames(label: string): readonly string[] {
  const [nameAndPlan] = label.split(aliasMarker);
  const [rawApp, rawPlan] = nameAndPlan.split(planMarker);
  const cleanApp = rawApp.replace(LABEL_PREFIX, '').replace(/\.$/u, '').trim();
  let app = cleanApp;
  let plan = rawPlan?.endsWith(')') ? rawPlan.slice(0, -1).trim() : '';
  if (!plan) {
    const words = cleanApp.split(/\s+/u);
    const last = words.at(-1) ?? '';
    if (words.length >= 2 && isTierOnly(last)) {
      plan = last;
      app = words.slice(0, -1).join(' ');
    }
  }
  if (!app || !plan) return [];
  return [`${plan} của ${app}`, `${plan} plan of ${app}`, `${plan} of ${app}`];
}

export function toolNamesOf(label: string): readonly string[] {
  const [nameAndPlan] = label.split(aliasMarker);
  const [application, plan] = nameAndPlan.split(planMarker);
  const name = application.replace(LABEL_PREFIX, '').replace(/\.$/u, '');
  const normalized = normalizedToolName(name);
  const shortName = normalized.replace(genericSuffixes, '');
  const canonical = normalizedToolName(legacyPlanNames.get(normalized) ?? shortName);
  const family = toolFamilies.find((names) => names.some((entry) => normalizedToolName(entry) === canonical));
  const names = [name, ...(family ?? [])];
  if (shortName && shortName !== normalized) names.push(shortName);
  if (plan?.endsWith(')')) {
    const planName = plan.slice(0, -1);
    names.push(name + ' ' + planName);
    if (isTierOnly(planName)) names.push(...planPrefixes.map((prefix) => `${prefix} ${planName}`));
    else names.push(planName);
  }
  return [...new Map(names.map((name) => [normalizedToolName(name), name] as const)).values()];
}

export function modelToolLabel(label: string, toolName?: string): string {
  const truncate = (text: string, limit: number) => [...text].slice(0, limit).join('');
  const hasPlan = toolName && normalizedToolName(toolName) !== normalizedToolName(label);
  const name = hasPlan ? toolName : label;
  const aliases = toolNamesOf(name)
    .slice(1)
    .filter((alias) => normalizedToolName(alias) !== normalizedToolName(name));
  const suffix = aliases.length ? aliasMarker + aliases.join(', ') + ')' : '';
  const plan = hasPlan ? planMarker + truncate(label, 200) + ')' : '';
  return truncate(name, 500 - [...(plan + suffix)].length) + plan + suffix;
}
