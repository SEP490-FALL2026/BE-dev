import { fold, stripMarks } from '../invocation/text-fold.policy';
import type { AnalysisFact, AnalysisFacts } from './analysis-facts.types';
import { modelToolLabel, normalizedToolName, toolNamesOf } from './analysis-tool-names.policy';
import type { FactReading } from './decision-analysis.types';

const vietnameseTool = String.raw`(?:c[oô]ng\s+c[uụ]|ph[aầ]n\s+m[eề]m|[uứ]ng\s+d[uụ]ng)`;
const vietnameseUse = new RegExp(
  String.raw`(?<!\p{L})ch[uư]a\s+(?:(?:t[uừ]ng|bao\s+gi[oờ])\s+)?(?:s[uử]\s+d[uụ]ng|d[uù]ng)\s+${vietnameseTool}(?<scope>(?:\s+\p{L}+){0,8}?)\s+n[aà]o(?!\p{L})`,
  'giu',
);
const vietnamesePossession = new RegExp(
  String.raw`(?<!\p{L})kh[oô]ng\s+c[oó]\s+${vietnameseTool}(?<scope>(?:\s+(?!(?:[đd][eể]|n[eê]n|v[aà]|nh[uư]ng|c[uủ]a|tr[eê]n|nh[uư]|thu[oộ]c)(?!\p{L}))\p{L}+){0,8})(?!\p{L})`,
  'giu',
);
const englishDenial =
  /\b(?:never\s+used|(?:do\s+not|don['’]t)\s+have)\s+any\s+(?<scope>(?:[\p{L}-]+\s+){0,5}?)(?:tools?|software|apps?|applications?)\b/giu;

const ownerPhrase =
  /^(?:cua|of|from|tren|on|nhu|like|thuoc|by)\s+(?<owner>.+?)(?=[,.;!?]|\s+(?:nen|va|nhung|de|can|and|but|so|to)(?!\p{L})|$)/u;
const unfinishedScope = /^[\p{N}(/+&-]/u;
// A denial counts only when the clause ends or a conjunction follows; any other qualifier ("nào hỗ trợ 3D", "tools
// that support 3D") narrows the scope to something we cannot compare with the held tool.
const clauseEnd =
  /^(?:$|[,.;!:)]|(?:ca|het)(?=\s*(?:$|[,.;!:)])|\s+(?:nen|vi|va|nhung|and|but)(?!\p{L}))|(?:nen|vi vay|do do|va|nhung|bao gio|truoc day|and|but|so|yet|before)(?!\p{L}))/u;
const genericScopes = new Set(['', 'cung nhom', 'same group']);
const groupAliases: Readonly<Record<string, string>> = {
  design: 'thiet ke',
  creative: 'sang tao',
  office: 'van phong',
  collaboration: 'cong tac',
  communication: 'lien lac',
  development: 'lap trinh',
  engineering: 'ky thuat',
  'ai assistant': 'tro ly ai',
};

const normalized = (text: string) => stripMarks(fold(text, true)).trim();

function appliesToHolding(scope: string, held: AnalysisFact): boolean {
  const category = normalized(scope)
    .replace(/(?:^| )nao$/u, '')
    .trim();
  if (genericScopes.has(category)) return true;
  const group = normalized(held.groupName ?? '').replace(/[^\p{L}\p{N}]+/gu, ' ');
  const groupCategory = groupAliases[category] ?? category;
  return (
    ` ${group} `.includes(` ${groupCategory} `) ||
    [held.toolName, held.label].some((name) => name !== undefined && normalized(name) === category)
  );
}

function ownsTool(owner: string, held: AnalysisFact): boolean {
  const names = toolNamesOf(modelToolLabel(held.label, held.toolName)).map(normalizedToolName);
  const ownerName = normalizedToolName(owner);
  const within = (inner: string, outer: string) =>
    inner !== '' && new RegExp(String.raw`(?<![\p{L}\p{N}])${escapeRegExp(inner)}(?![\p{L}\p{N}])`, 'u').test(outer);
  return names.some((name) => within(name, ownerName) || within(ownerName, name));
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
}

interface Denial {
  readonly match: RegExpMatchArray;
  readonly owner: string | null;
}

function denialOf(clause: string, match: RegExpMatchArray): Denial | null {
  const subject = normalized(clause.slice(0, match.index));
  if (subject !== '' && !/^(?:em|toi|minh|i(?: have)?)$/u.test(subject)) return null;
  const following = normalized(clause.slice((match.index ?? 0) + match[0].length));
  if (/^,?\s*(?:khac|ngoai|except|other than|phu hop|dap ung|de|to)\b/u.test(following)) return null;
  if (unfinishedScope.test(following)) return null;
  const owner = ownerPhrase.exec(following)?.groups?.owner ?? null;
  return owner === null && !clauseEnd.test(following) ? null : { match, owner };
}

function applicantDenials(reason: string): Denial[] {
  const denials: Denial[] = [];
  for (const [clause] of reason.matchAll(/[^.!?;\n]+[.!?;]?/gu)) {
    if (clause.endsWith('?')) continue;
    for (const pattern of [vietnameseUse, vietnamesePossession, englishDenial]) {
      for (const match of clause.matchAll(pattern)) {
        const denial = denialOf(clause, match);
        if (denial) denials.push(denial);
      }
    }
  }
  return denials;
}

export function heldToolReadingOf(source: AnalysisFacts): (FactReading & { quote: string }) | null {
  const holdings = source.facts.filter((fact) => fact.code === 'SAME_GROUP_HELD');
  if (holdings.length === 0) return null;

  for (const { match, owner } of applicantDenials(source.businessReason.normalize('NFC'))) {
    const fires = (held: AnalysisFact) =>
      appliesToHolding(match.groups?.scope ?? '', held) && (owner === null || ownsTool(owner, held));
    if (holdings.some(fires)) {
      return { factCode: 'SAME_GROUP_HELD', relation: 'CONTRADICTS', quote: match[0] };
    }
  }
  return null;
}
