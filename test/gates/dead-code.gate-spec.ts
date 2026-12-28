import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import ts from 'typescript';
import { DEAD_CODE_EXEMPTIONS } from './dead-code.exemptions';

interface DeclaredName {
  file: string;
  name: string;
  kind: 'export' | 'method';
}

const nestMethods = new Set([
  'onModuleInit',
  'onModuleDestroy',
  'onApplicationBootstrap',
  'beforeApplicationShutdown',
  'onApplicationShutdown',
  'configure',
]);

function bindingNames(name: ts.BindingName): string[] {
  if (ts.isIdentifier(name)) return [name.text];
  return name.elements.flatMap((element) => (ts.isBindingElement(element) ? bindingNames(element.name) : []));
}

function declaredNamesOf(file: string, source: string): DeclaredName[] {
  if (file.endsWith('.controller.ts') || file === 'src/main.ts') return [];
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false);
  const declarations: DeclaredName[] = [];
  for (const statement of parsed.statements) {
    if (
      ts.canHaveModifiers(statement) &&
      ts.getModifiers(statement)?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)
    ) {
      if (ts.isVariableStatement(statement)) {
        for (const variable of statement.declarationList.declarations) {
          for (const name of bindingNames(variable.name)) declarations.push({ file, name, kind: 'export' });
        }
      } else if ('name' in statement && statement.name && ts.isIdentifier(statement.name as ts.Node)) {
        declarations.push({ file, name: (statement.name as ts.Identifier).text, kind: 'export' });
      }
    }
    if (!ts.isClassDeclaration(statement) || statement.heritageClauses?.length) continue;
    for (const member of statement.members) {
      if (!ts.isMethodDeclaration(member) || !ts.isIdentifier(member.name)) continue;
      if (
        nestMethods.has(member.name.text) ||
        member.modifiers?.some(
          ({ kind }) => kind === ts.SyntaxKind.PrivateKeyword || kind === ts.SyntaxKind.ProtectedKeyword,
        )
      ) {
        continue;
      }
      declarations.push({ file, name: member.name.text, kind: 'method' });
    }
  }
  return declarations;
}

function deadNamesOf(sources: ReadonlyMap<string, string>): DeclaredName[] {
  const occurrences = new Map<string, number>();
  const declarations: DeclaredName[] = [];
  for (const [file, source] of sources) {
    for (const word of source.match(/[\w$]+/g) ?? []) {
      occurrences.set(word, (occurrences.get(word) ?? 0) + 1);
    }
    declarations.push(...declaredNamesOf(file, source));
  }
  return declarations.filter(({ name }) => occurrences.get(name) === 1);
}

function productionSources(): Map<string, string> {
  const sources = new Map<string, string>();
  const root = process.cwd();
  function readDirectory(directory: string): void {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      const file = relative(root, path).split(sep).join('/');
      if (entry.isDirectory() && file !== 'src/generated') readDirectory(path);
      if (entry.isFile() && file.endsWith('.ts') && !file.endsWith('.spec.ts')) {
        sources.set(file, readFileSync(path, 'utf8'));
      }
    }
  }
  readDirectory(join(root, 'src'));
  return sources;
}

const keyOf = ({ file, name }: { file: string; name: string }) => `${file}:${name}`;

describe('D6 E1 unused production declarations', () => {
  let unused: DeclaredName[];
  const exempt = new Set(DEAD_CODE_EXEMPTIONS.map(keyOf));

  beforeAll(() => {
    unused = deadNamesOf(productionSources());
  }, 10000);

  it('reports only unused names that are listed for review', () => {
    expect(
      unused
        .filter((item) => !exempt.has(keyOf(item)))
        .map(keyOf)
        .sort(),
    ).toEqual([]);
  });

  it('VD-E1b keeps an explanation for each exemption and removes stale entries', () => {
    const actual = new Set(unused.map(keyOf));
    expect(exempt.size).toBe(DEAD_CODE_EXEMPTIONS.length);
    expect(DEAD_CODE_EXEMPTIONS.filter((item) => !item.reason.trim() || !actual.has(keyOf(item)))).toEqual([]);
  });

  it('VD-E1 counts uses in controllers and skips framework or inherited declarations', () => {
    const sources = new Map([
      [
        'src/service.ts',
        `export const unusedValue = 1, usedFromController = 2;
        export class Service {
          liveMethod() { return 1; }
          deadMethod() { return 2; }
          private privateMethod() {}
          protected protectedMethod() {}
          onModuleInit() {}
        }
        class Handler extends Service { overrideMethod() {} }`,
      ],
      [
        'src/service.controller.ts',
        `export class Controller {
          route() { return new Service().liveMethod() + usedFromController; }
        }`,
      ],
    ]);
    expect(deadNamesOf(sources)).toEqual([
      { file: 'src/service.ts', name: 'unusedValue', kind: 'export' },
      { file: 'src/service.ts', name: 'deadMethod', kind: 'method' },
    ]);
  });
});
