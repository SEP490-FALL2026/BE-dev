import { fold, stripMarks } from '../invocation/text-fold.policy';
import type { AnalysisFact, AnalysisFacts } from './analysis-facts.types';
import type { FactReading } from './decision-analysis.types';

const vietnameseTool = String.raw`(?:c[oô]ng\s+c[uụ]|ph[aầ]n\s+m[eề]m|[uứ]ng\s+d[uụ]ng)`;
const vietnameseUse = new RegExp(
  String.raw`(?<!\p{L})ch[uư]a\s+(?:(?:t[uừ]ng|bao\s+gi[oờ])\s+)?(?:s[uử]\s+d[uụ]ng|d[uù]ng)\s+${vietnameseTool}(?<scope>(?:\s+\p{L}+){0,8}?)\s+n[aà]o(?!\p{L})`,
  'giu',
);
const vietnamesePossession = new RegExp(
  String.raw`(?<!\p{L})kh[oô]ng\s+c[oó]\s+${vietnameseTool}(?<scope>(?:\s+(?!(?:[đd][eể]|n[eê]n|v[aà]|nh[uư]ng)(?!\p{L}))\p{L}+){0,8})(?!\p{L})`,
  'giu',
);
const englishDenial =
  /\b(?:never\s+used|(?:do\s+not|don['’]t)\s+have)\s+any\s+(?<scope>(?:[\p{L}-]+\s+){0,5}?)(?:tools?|software|apps?|applications?)\b/giu;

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

function applicantDenials(reason: string): RegExpMatchArray[] {
  const denials: RegExpMatchArray[] = [];
  for (const [clause] of reason.matchAll(/[^.!?;\n]+[.!?;]?/gu)) {
    if (clause.endsWith('?')) continue;
    for (const pattern of [vietnameseUse, vietnamesePossession, englishDenial]) {
      for (const match of clause.matchAll(pattern)) {
        const subject = normalized(clause.slice(0, match.index));
        if (subject !== '' && !/^(?:em|toi|minh|i(?: have)?)$/u.test(subject)) continue;
        const following = normalized(clause.slice(match.index + match[0].length));
        if (/^,?\s*(?:khac|ngoai|except|other than|phu hop|dap ung|de|to)\b/u.test(following)) continue;
        denials.push(match);
      }
    }
  }
  return denials;
}

export function heldToolReadingOf(source: AnalysisFacts): (FactReading & { quote: string }) | null {
  const holdings = source.facts.filter((fact) => fact.code === 'SAME_GROUP_HELD');
  if (holdings.length === 0) return null;

  for (const match of applicantDenials(source.businessReason.normalize('NFC'))) {
    if (holdings.some((held) => appliesToHolding(match.groups?.scope ?? '', held))) {
      return { factCode: 'SAME_GROUP_HELD', relation: 'CONTRADICTS', quote: match[0] };
    }
  }
  return null;
}
