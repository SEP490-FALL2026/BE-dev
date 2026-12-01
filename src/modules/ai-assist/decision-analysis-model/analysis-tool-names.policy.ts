import { fold, stripMarks } from '../invocation/text-fold.policy';

const toolFamilies = [
  ['Microsoft 365', 'M365', 'Office 365', 'O365'],
  ['Google Workspace', 'GWS', 'G Suite'],
] as const;
const legacyPlanNames = new Map([
  ['microsoft 365 business standard', 'Microsoft 365'],
  ['google workspace business standard', 'Google Workspace'],
]);
const planMarker = ' (plan: ';
const aliasMarker = ' (aliases: ';

function normalize(text: string): string {
  return stripMarks(fold(text, true)).trim();
}

function namePattern(name: string): RegExp {
  const normalized = normalize(name);
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return new RegExp(String.raw`(?<![\p{L}\p{N}])${escaped}(?![\p{L}\p{N}])`, 'gu');
}

export function mentionsTool(text: string, name: string): boolean {
  return Boolean(normalize(name)) && namePattern(name).test(normalize(text));
}

export function quotesTool(reason: string, quote: string, names: readonly string[]): boolean {
  const source = normalize(reason);
  const quoted = normalize(quote);
  if (!quoted) return false;
  const anchors = names.filter((name) => normalize(name)).flatMap((name) => [...source.matchAll(namePattern(name))]);
  for (let at = source.indexOf(quoted); at >= 0; at = source.indexOf(quoted, at + 1)) {
    if (anchors.some((name) => name.index >= at && name.index + name[0].length <= at + quoted.length)) return true;
  }
  return false;
}

export function toolNamesOf(label: string): readonly string[] {
  const name = label
    .split(aliasMarker)[0]
    .split(planMarker)[0]
    .replace(/^(?:\u0110ang gi\u1eef|Currently holds)\s+/iu, '')
    .replace(/\.$/u, '');
  const normalized = normalize(name);
  const canonical = normalize(legacyPlanNames.get(normalized) ?? name);
  const family = toolFamilies.find((names) => names.some((entry) => normalize(entry) === canonical));
  return family ? [...new Set([name, ...family])] : [name];
}

export function modelToolLabel(label: string, toolName?: string): string {
  const truncate = (text: string, limit: number) => [...text].slice(0, limit).join('');
  const hasPlan = toolName && normalize(toolName) !== normalize(label);
  const name = hasPlan ? toolName : label;
  const aliases = toolNamesOf(name)
    .slice(1)
    .filter((alias) => normalize(alias) !== normalize(name));
  const suffix = aliases.length ? aliasMarker + aliases.join(', ') + ')' : '';
  const plan = hasPlan ? planMarker + truncate(label, 200) + ')' : '';
  return truncate(name, 500 - [...(plan + suffix)].length) + plan + suffix;
}
