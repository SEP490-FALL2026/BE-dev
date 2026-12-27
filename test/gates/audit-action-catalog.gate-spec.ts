import { readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import * as ts from 'typescript';
import {
  AUDIT_ACTION_CATALOG,
  DYNAMIC_ACTION_FAMILIES,
} from '../../src/modules/audit/action-catalog/audit-action-catalog.policy';
import type { AuditActionEntry } from '../../src/modules/audit/action-catalog/audit-action-catalog.types';

jest.setTimeout(120000);

const ROOT = join(__dirname, '..', '..');

export interface AuditActionCallee {
  readonly file: string; // relative to src/modules/
  readonly name: string;
  readonly line: number;
  readonly actionParamIndex: number; // 1-based
  readonly isTupleGroup?: true;
}

export const AUDIT_ACTION_CALLEES: readonly AuditActionCallee[] = [
  { file: 'catalog/catalog-audit-event.mapper.ts', name: 'catalogAuditEvent', line: 7, actionParamIndex: 3 },
  { file: 'budgets/budget/budget-facts.service.ts', name: 'budgetAuditEvent', line: 47, actionParamIndex: 3 },
  { file: 'finance/finance-audit-event.mapper.ts', name: 'financeAuditEvent', line: 5, actionParamIndex: 3 },
  { file: 'devices/devices-audit-event.mapper.ts', name: 'devicesEvent', line: 18, actionParamIndex: 3 },
  { file: 'licensing/licensing-audit-event.mapper.ts', name: 'licensingAuditEvent', line: 10, actionParamIndex: 3 },
  {
    file: 'optimization/optimization-audit-event.mapper.ts',
    name: 'ghostSeatAuditEvent',
    line: 12,
    actionParamIndex: 3,
  },
  {
    file: 'organization/organization-audit-event.mapper.ts',
    name: 'organizationAuditEvent',
    line: 5,
    actionParamIndex: 3,
  },
  { file: 'personnel/personnel-audit-event.mapper.ts', name: 'personnelAuditEvent', line: 11, actionParamIndex: 3 },
  {
    file: 'personnel/personnel-audit-event.mapper.ts',
    name: 'personnelSystemAuditEvent',
    line: 54,
    actionParamIndex: 2,
  },
  { file: 'policies/policies-audit-event.mapper.ts', name: 'policiesEvent', line: 7, actionParamIndex: 3 },
  {
    file: 'requests/access-request/access-request-audit-event.mapper.ts',
    name: 'accessRequestAuditEvent',
    line: 5,
    actionParamIndex: 3,
  },
  {
    file: 'requests/step-routing/step-audit-event.mapper.ts',
    name: 'reassignmentAuditEvent',
    line: 10,
    actionParamIndex: 2,
  },
  { file: 'usage/usage-audit-event.mapper.ts', name: 'usageAuditEvent', line: 5, actionParamIndex: 3 },
  {
    file: 'identity-access/accounts/app-users/account-administration.policy.ts',
    name: 'accountAuditEvent',
    line: 41,
    actionParamIndex: 3,
  },
  {
    file: 'identity-access/recovery/recovery-procedure.policy.ts',
    name: 'operatorEvent',
    line: 73,
    actionParamIndex: 4,
  },
  {
    file: 'data-import/employee-import/employee-import-audit.mapper.ts',
    name: 'importEvent',
    line: 9,
    actionParamIndex: 3,
  },
  {
    file: 'data-import/seat-baseline-import/seat-baseline-import-audit.mapper.ts',
    name: 'importEvent',
    line: 9,
    actionParamIndex: 3,
  },
  {
    file: 'licensing/device-activation/device-activation.service.ts',
    name: 'recordAudit',
    line: 227,
    actionParamIndex: 2,
  },
  {
    file: 'licensing/device-activation/device-activation-close.service.ts',
    name: 'recordAudit',
    line: 235,
    actionParamIndex: 2,
  },
  { file: 'installation/public/installation.api.ts', name: 'record', line: 83, actionParamIndex: 2 },
  { file: 'installation/public/demo-accounts.api.ts', name: 'record', line: 332, actionParamIndex: 1 },
  { file: 'operating-parameters/non-working-dates.service.ts', name: 'record', line: 134, actionParamIndex: 4 },
  {
    file: 'optimization/usage-rules/threshold/usage-rules-threshold.service.ts',
    name: 'record',
    line: 111,
    actionParamIndex: 4,
  },
  { file: 'requests/grant/access-request-grant.listener.ts', name: 'record', line: 217, actionParamIndex: 3 },
  { file: 'requests/group-request/group-grant.service.ts', name: 'record', line: 113, actionParamIndex: 3 },
  { file: 'requests/group-request/group-resolution-ending.service.ts', name: 'event', line: 86, actionParamIndex: 3 },
  {
    file: 'requests/cancellation/beneficiary-gone-closing.service.ts',
    name: 'systemEvent',
    line: 19,
    actionParamIndex: 3,
  },
  { file: 'personnel/offboarding/offboarding-audit.service.ts', name: 'changed', line: 20, actionParamIndex: 4 },
  { file: 'personnel/offboarding/offboarding-audit.service.ts', name: 'systemChanged', line: 38, actionParamIndex: 3 },
  { file: 'personnel/transfer/transfer-change-writer.service.ts', name: 'auditChange', line: 265, actionParamIndex: 3 },
  { file: 'optimization/ghost-seat/ghost-seat.service.ts', name: 'transition', line: 172, actionParamIndex: 5 },
  { file: 'optimization/ghost-seat/ghost-seat.service.ts', name: 'note', line: 197, actionParamIndex: 3 },
  {
    file: 'catalog/application-responsibility/responsibility-handover.service.ts',
    name: 'auditAll',
    line: 105,
    actionParamIndex: 6,
    isTupleGroup: true,
  },
];

export interface NonWriterException {
  readonly file: string; // relative to src/
  readonly name: string;
  readonly reason: string;
}

export const AUDIT_ACTION_NON_WRITERS: readonly NonWriterException[] = [
  {
    file: 'modules/audit/audit.repo.ts',
    name: 'firstAfterField',
    reason: 'Reads stored audit payload by action filter',
  },
  {
    file: 'modules/audit/public/audit.api.ts',
    name: 'firstAfterField',
    reason: 'Delegates read of audit payload by action filter',
  },
  {
    file: 'modules/requests/status/rules/request-status-rules.policy.ts',
    name: 'ruleFor',
    reason: 'Maps action string to inbox projection rule',
  },
  {
    file: 'modules/requests/status/rules/request-status-rules.policy.ts',
    name: 'needsOf',
    reason: 'Maps action string to projection fact needs',
  },
  { file: 'cli/seed/steps/budget.steps.ts', name: 'act', reason: 'Seed step runner label, not an audit action' },
];

interface ScanOutcome {
  readonly foundActions: ReadonlySet<string>;
  readonly unregisteredActions: readonly string[];
  readonly unwrittenCatalogEntries: readonly string[];
  readonly undeclaredTemplatePrefixes: readonly string[];
  readonly missingDynamicValues: readonly string[];
  readonly invalidCallArguments: readonly string[];
  readonly unlistedActionStringFunctions: readonly string[];
  readonly unmatchedCalleeRows: readonly string[];
  readonly crossFileMatchedCallees: ReadonlySet<string>;
  readonly objectPropertyNonAuditSamples: readonly string[];
}

const toPosix = (file: string): string => file.split(sep).join('/');

function relToSrc(fileName: string, srcRoot: string): string {
  return toPosix(relative(srcRoot, fileName));
}

function lineOf(node: ts.Node): number {
  const sf = node.getSourceFile();
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
}

function declName(decl: ts.Node): string | undefined {
  if (ts.isFunctionDeclaration(decl) || ts.isMethodDeclaration(decl) || ts.isFunctionExpression(decl)) {
    return decl.name && ts.isIdentifier(decl.name) ? decl.name.text : undefined;
  }
  if (ts.isArrowFunction(decl) && ts.isVariableDeclaration(decl.parent) && ts.isIdentifier(decl.parent.name)) {
    return decl.parent.name.text;
  }
  return undefined;
}

function declKey(fileRelToSrc: string, name: string): string {
  return `${fileRelToSrc}#${name}`;
}

function isInScanScope(fileRelToSrc: string): boolean {
  if (fileRelToSrc.endsWith('.spec.ts')) return false;
  return fileRelToSrc.startsWith('modules/') || fileRelToSrc.startsWith('cli/');
}

function unwrapExpr(expr: ts.Expression): ts.Expression {
  let current = expr;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function stringLiteralsFromType(type: ts.Type): string[] | null {
  if (type.isStringLiteral()) return [type.value];
  if (type.isUnion() && type.types.length > 0) {
    const out: string[] = [];
    for (const member of type.types) {
      if (!member.isStringLiteral()) return null;
      out.push(member.value);
    }
    return out;
  }
  return null;
}

function tupleElementType(type: ts.Type, index: number, checker: ts.TypeChecker, anchor: ts.Node): ts.Type | null {
  if (checker.isTupleType(type)) {
    const prop = type.getProperty(String(index));
    if (prop) return checker.getTypeOfSymbolAtLocation(prop, anchor);
  }
  const prop = type.getProperty(String(index));
  if (prop) return checker.getTypeOfSymbolAtLocation(prop, anchor);
  return null;
}

function paramIncludesString(param: ts.ParameterDeclaration, checker: ts.TypeChecker): boolean {
  const type = checker.getTypeAtLocation(param);
  if ((type.flags & ts.TypeFlags.String) !== 0) return true;
  if (type.isUnion()) {
    return type.types.some((member) => (member.flags & ts.TypeFlags.String) !== 0);
  }
  return false;
}

function resolveIdentifierSymbol(expr: ts.Expression, checker: ts.TypeChecker): ts.Symbol | undefined {
  if (!ts.isIdentifier(expr)) return undefined;
  if (ts.isShorthandPropertyAssignment(expr.parent) && expr.parent.name === expr) {
    return checker.getShorthandAssignmentValueSymbol(expr.parent);
  }
  return checker.getSymbolAtLocation(expr);
}

function resolveExprType(expr: ts.Expression, checker: ts.TypeChecker): ts.Type {
  if (ts.isIdentifier(expr) && ts.isShorthandPropertyAssignment(expr.parent) && expr.parent.name === expr) {
    const sym = checker.getShorthandAssignmentValueSymbol(expr.parent);
    if (sym) return checker.getTypeOfSymbolAtLocation(sym, expr);
  }
  return checker.getTypeAtLocation(expr);
}

function isForwardingCalleeParam(
  expr: ts.Expression,
  checker: ts.TypeChecker,
  calleeDeclSet: ReadonlySet<ts.Node>,
  auditAllDecl: ts.Node | undefined,
): boolean {
  if (!ts.isIdentifier(expr)) return false;
  const symbol = resolveIdentifierSymbol(expr, checker);
  const valueDecl = symbol?.valueDeclaration;
  if (!valueDecl) return false;

  if (ts.isParameter(valueDecl)) {
    return calleeDeclSet.has(valueDecl.parent) && valueDecl.name.getText() === 'action';
  }

  // Element 0 destructured from `for (const [action, ...] of groups)` inside `auditAll`
  if (auditAllDecl && ts.isBindingElement(valueDecl) && ts.isArrayBindingPattern(valueDecl.parent)) {
    if (valueDecl.parent.elements[0] === valueDecl) {
      let cur: ts.Node | undefined = valueDecl;
      while (cur && !ts.isFunctionLike(cur)) cur = cur.parent;
      if (cur === auditAllDecl) return true;
    }
  }
  return false;
}

function actionPropertyLiteralsFromType(
  expr: ts.Expression,
  checker: ts.TypeChecker,
): { members: string[] | null; typeText: string } {
  const eventType = checker.getTypeAtLocation(expr);
  const actionSym = eventType.getProperty('action');
  const actionType = actionSym ? checker.getTypeOfSymbolAtLocation(actionSym, expr) : undefined;
  return {
    members: actionType ? stringLiteralsFromType(actionType) : null,
    typeText: actionType ? checker.typeToString(actionType) : 'unknown',
  };
}

function isAuditEventObjectLiteral(obj: ts.ObjectLiteralExpression, checker: ts.TypeChecker): boolean {
  const contextual = checker.getContextualType(obj);
  if (!contextual) return false;
  const parts = contextual.isUnion() ? contextual.types : [contextual];
  return parts.some((t) => (t.symbol?.name ?? t.aliasSymbol?.name) === 'AuditEventInput');
}

function actionPropertyValueExpr(obj: ts.ObjectLiteralExpression): {
  prop: ts.PropertyAssignment | ts.ShorthandPropertyAssignment;
  expr: ts.Expression;
} | null {
  for (const prop of obj.properties) {
    if (
      ts.isPropertyAssignment(prop) &&
      (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) &&
      prop.name.text === 'action'
    ) {
      return { prop, expr: prop.initializer };
    }
    if (ts.isShorthandPropertyAssignment(prop) && prop.name.text === 'action') {
      return { prop, expr: prop.name };
    }
  }
  return null;
}

function isInsideDeclaration(node: ts.Node, container: ts.Node | undefined): boolean {
  if (!container) return false;
  let cur: ts.Node | undefined = node.parent;
  while (cur) {
    if (cur === container) return true;
    cur = cur.parent;
  }
  return false;
}

export function scanAuditActionProgram(
  program: ts.Program,
  srcRoot: string,
  catalog: readonly AuditActionEntry[],
  dynamicFamilies: readonly { readonly prefix: string }[],
  callees: readonly AuditActionCallee[],
  nonWriters: readonly NonWriterException[],
): ScanOutcome {
  const checker = program.getTypeChecker();
  const catalogSet = new Set(catalog.map((e) => e.action));
  const familySet = new Set(dynamicFamilies.map((f) => f.prefix));
  const calleeByKey = new Map<string, AuditActionCallee>();
  for (const row of callees) calleeByKey.set(`modules/${row.file}#${row.name}`, row);
  const nonWriterKeys = new Set(nonWriters.map((n) => declKey(n.file, n.name)));

  const matchedCalleeDecls = new Map<ts.Node, AuditActionCallee>();
  const seenCalleeKeys = new Set<string>();
  const unmatchedCalleeLines: string[] = [];
  let auditApiRecordDecl: ts.Node | undefined;
  let auditRepoInsertDecl: ts.Node | undefined;
  const unlistedActionStringFunctions: string[] = [];
  const sourceFiles = program
    .getSourceFiles()
    .filter((sf) => !sf.isDeclarationFile && isInScanScope(relToSrc(sf.fileName, srcRoot)));

  for (const sf of sourceFiles) {
    const fileRel = relToSrc(sf.fileName, srcRoot);
    const visitDecls = (node: ts.Node) => {
      if (
        (ts.isFunctionDeclaration(node) ||
          ts.isMethodDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isArrowFunction(node)) &&
        node.body !== undefined
      ) {
        const name = declName(node);
        const key = name ? declKey(fileRel, name) : undefined;
        if (key === 'modules/audit/public/audit.api.ts#record') {
          auditApiRecordDecl = node;
        }
        if (key === 'modules/audit/audit.repo.ts#insert') {
          auditRepoInsertDecl = node;
        }
        const calleeRow = key ? calleeByKey.get(key) : undefined;
        if (calleeRow) {
          matchedCalleeDecls.set(node, calleeRow);
          seenCalleeKeys.add(key!);
          const actualLine = lineOf(node);
          if (actualLine !== calleeRow.line) {
            unmatchedCalleeLines.push(`${calleeRow.file}:${calleeRow.line} ${calleeRow.name} (actual ${actualLine})`);
          }
        } else {
          for (const param of node.parameters) {
            if (ts.isIdentifier(param.name) && param.name.text === 'action' && paramIncludesString(param, checker)) {
              const isNamedCallableOrExplicitlyTyped = name !== undefined || param.type !== undefined;
              if (!isNamedCallableOrExplicitlyTyped) continue;
              const fnLabel = key ?? `${fileRel}:${lineOf(node)} <anonymous>`;
              if (!key || !nonWriterKeys.has(key)) {
                unlistedActionStringFunctions.push(`${fnLabel}:${lineOf(param)}`);
              }
            }
          }
        }
      }
      ts.forEachChild(node, visitDecls);
    };
    visitDecls(sf);
  }

  const unmatchedCalleeRows = [
    ...callees
      .filter((row) => !seenCalleeKeys.has(`modules/${row.file}#${row.name}`))
      .map((row) => `${row.file}:${row.line} ${row.name}`),
    ...unmatchedCalleeLines,
  ];

  const calleeDeclSet = new Set(matchedCalleeDecls.keys());
  const auditAllDecl = [...matchedCalleeDecls.entries()].find(([, row]) => row.isTupleGroup)?.[0];

  const foundActions = new Set<string>();
  const unregisteredActions: string[] = [];
  const undeclaredTemplatePrefixes: string[] = [];
  const dynamicEnumValuesByPrefix = new Map<string, Set<string>>();
  const invalidCallArguments: string[] = [];
  const crossFileMatchedCallees = new Set<string>();
  const objectPropertyNonAuditSamples: string[] = [];

  const recordValue = (value: string, location: string) => {
    foundActions.add(value);
    if (!catalogSet.has(value)) unregisteredActions.push(`${location} -> '${value}'`);
  };

  const inspectActionExpr = (expr: ts.Expression, location: string, allowForwarding: boolean): boolean => {
    const node = unwrapExpr(expr);
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      recordValue(node.text, location);
      return true;
    }
    if (ts.isConditionalExpression(node)) {
      const okTrue = inspectActionExpr(node.whenTrue, location, allowForwarding);
      const okFalse = inspectActionExpr(node.whenFalse, location, allowForwarding);
      return okTrue && okFalse;
    }
    if (ts.isTemplateExpression(node)) {
      if (node.templateSpans.length === 1 && node.templateSpans[0].literal.text === '') {
        const prefix = node.head.text;
        if (!familySet.has(prefix)) {
          undeclaredTemplatePrefixes.push(`${location} -> '${prefix}'`);
          return false;
        }
        const spanType = checker.getTypeAtLocation(node.templateSpans[0].expression);
        const members = stringLiteralsFromType(spanType);
        if (members === null) {
          invalidCallArguments.push(
            `${location} -> dynamic family '${prefix}' span has non-union-literal type '${checker.typeToString(spanType)}'`,
          );
          return false;
        }
        const set = dynamicEnumValuesByPrefix.get(prefix) ?? new Set<string>();
        for (const member of members) {
          const full = `${prefix}${member}`;
          set.add(full);
          recordValue(full, location);
        }
        dynamicEnumValuesByPrefix.set(prefix, set);
        return true;
      }
      undeclaredTemplatePrefixes.push(`${location} -> '${node.getText()}'`);
      return false;
    }

    if (allowForwarding && isForwardingCalleeParam(node, checker, calleeDeclSet, auditAllDecl)) {
      return true;
    }

    const exprType = resolveExprType(node, checker);
    const members = stringLiteralsFromType(exprType);
    if (members !== null) {
      for (const value of members) recordValue(value, location);
      return true;
    }

    return false;
  };

  const visitExpressions = (node: ts.Node, fileRel: string) => {
    if (ts.isObjectLiteralExpression(node)) {
      const actionMatch = actionPropertyValueExpr(node);
      if (actionMatch) {
        const loc = `${fileRel}:${lineOf(actionMatch.prop)}`;
        if (isAuditEventObjectLiteral(node, checker)) {
          const ok = inspectActionExpr(actionMatch.expr, loc, true);
          if (!ok) {
            invalidCallArguments.push(`${loc} -> audit object action '${actionMatch.expr.getText()}'`);
          }
        } else if (
          ts.isPropertyAssignment(actionMatch.prop) &&
          ts.isStringLiteral(unwrapExpr(actionMatch.expr)) &&
          /^[A-Z][A-Z0-9_]*\.[A-Z0-9_]+$/.test((unwrapExpr(actionMatch.expr) as ts.StringLiteral).text)
        ) {
          objectPropertyNonAuditSamples.push(`${loc} -> ${actionMatch.expr.getText()}`);
        }
      }
    }

    if (ts.isCallExpression(node)) {
      const resolvedDecl = checker.getResolvedSignature(node)?.declaration;
      const callee = resolvedDecl ? matchedCalleeDecls.get(resolvedDecl) : undefined;
      const isDirectAuditSinkCall =
        resolvedDecl !== undefined &&
        callee === undefined &&
        (resolvedDecl === auditApiRecordDecl ||
          (resolvedDecl === auditRepoInsertDecl && !isInsideDeclaration(node, auditApiRecordDecl)));
      if (isDirectAuditSinkCall) {
        const callLoc = `${fileRel}:${lineOf(node)}`;
        const eventArg = node.arguments[1];
        const validateEventArg = (expr: ts.Expression, loc: string, seen = new Set<ts.Node>()): void => {
          const unwrapped = unwrapExpr(expr);
          if (ts.isConditionalExpression(unwrapped)) {
            validateEventArg(unwrapped.whenTrue, loc, seen);
            validateEventArg(unwrapped.whenFalse, loc, seen);
            return;
          }
          if (ts.isObjectLiteralExpression(unwrapped)) {
            const actionMatch = actionPropertyValueExpr(unwrapped);
            if (actionMatch) {
              if (!isAuditEventObjectLiteral(unwrapped, checker)) {
                const propLoc = `${fileRel}:${lineOf(actionMatch.prop)}`;
                if (!inspectActionExpr(actionMatch.expr, propLoc, false)) {
                  invalidCallArguments.push(`${propLoc} -> audit object action '${actionMatch.expr.getText()}'`);
                }
              }
              return;
            }
            const { members } = actionPropertyLiteralsFromType(expr, checker);
            if (members !== null) {
              for (const value of members) recordValue(value, loc);
              return;
            }
            const spreads = unwrapped.properties.filter(
              (p): p is ts.SpreadAssignment =>
                ts.isSpreadAssignment(p) && checker.getTypeAtLocation(p.expression).getProperty('action') !== undefined,
            );
            if (spreads.length > 0) {
              for (const spread of spreads) validateEventArg(spread.expression, loc, seen);
              return;
            }
          }
          if (ts.isIdentifier(unwrapped)) {
            const sym = checker.getSymbolAtLocation(unwrapped);
            const valDecl = sym?.valueDeclaration;
            if (
              valDecl &&
              ts.isVariableDeclaration(valDecl) &&
              valDecl.initializer &&
              !valDecl.type &&
              !seen.has(valDecl)
            ) {
              seen.add(valDecl);
              validateEventArg(valDecl.initializer, loc, seen);
              return;
            }
          }
          const { members, typeText } = actionPropertyLiteralsFromType(expr, checker);
          if (members !== null) {
            for (const value of members) recordValue(value, loc);
            return;
          }
          const argDecl = ts.isCallExpression(unwrapped)
            ? checker.getResolvedSignature(unwrapped)?.declaration
            : undefined;
          const argCallee = argDecl ? matchedCalleeDecls.get(argDecl) : undefined;
          if (!argCallee) {
            invalidCallArguments.push(`${loc} -> audit event action has non-literal type '${typeText}'`);
          }
        };
        if (!eventArg) {
          invalidCallArguments.push(`${callLoc} -> missing audit event arg`);
        } else {
          validateEventArg(eventArg, callLoc);
        }
      }
      if (callee) {
        // Ensure AuditApi.record / AuditRepo.insert is never misidentified as a helper in AUDIT_ACTION_CALLEES
        if (resolvedDecl && (resolvedDecl === auditApiRecordDecl || resolvedDecl === auditRepoInsertDecl)) {
          throw new Error(`Audit sink erroneously matched callee table at ${fileRel}:${lineOf(node)}`);
        }
        if (`modules/${callee.file}` !== fileRel) {
          crossFileMatchedCallees.add(`${callee.name} @ ${fileRel}:${lineOf(node)}`);
        }
        const paramIdx = callee.actionParamIndex - 1;
        const loc = `${fileRel}:${lineOf(node)} (${callee.name})`;
        if (callee.isTupleGroup) {
          const groupArg = node.arguments[paramIdx];
          if (groupArg && ts.isArrayLiteralExpression(unwrapExpr(groupArg))) {
            for (const elem of (unwrapExpr(groupArg) as ts.ArrayLiteralExpression).elements) {
              if (ts.isArrayLiteralExpression(elem) && elem.elements[0]) {
                if (!inspectActionExpr(elem.elements[0], `${fileRel}:${lineOf(elem)}`, false)) {
                  invalidCallArguments.push(`${fileRel}:${lineOf(elem)} -> auditAll tuple[0]`);
                }
              }
            }
          } else {
            invalidCallArguments.push(`${loc} -> missing tuple groups array`);
          }
        } else {
          const spreadIndex = node.arguments.findIndex((a) => ts.isSpreadElement(a));
          if (spreadIndex !== -1 && spreadIndex <= paramIdx) {
            const spreadArg = node.arguments[spreadIndex] as ts.SpreadElement;
            const spreadType = checker.getTypeAtLocation(spreadArg.expression);
            const elemType = tupleElementType(spreadType, paramIdx - spreadIndex, checker, spreadArg);
            const members = elemType ? stringLiteralsFromType(elemType) : null;
            if (members) {
              for (const value of members) recordValue(value, loc);
            } else {
              invalidCallArguments.push(
                `${loc} -> spread element '${elemType ? checker.typeToString(elemType) : 'unknown'}'`,
              );
            }
          } else {
            const arg = node.arguments[paramIdx];
            if (!arg) {
              invalidCallArguments.push(`${loc} -> missing action arg`);
            } else if (!inspectActionExpr(arg, loc, true)) {
              const argType = checker.typeToString(checker.getTypeAtLocation(arg));
              invalidCallArguments.push(`${loc} -> invalid action arg '${arg.getText()}' (type ${argType})`);
            }
          }
        }
      }
    }

    // Check CURRENT_INSTALLATION_RECORDS keys and COST_CENTER_ACTION
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      if (fileRel === 'modules/installation/inspect/inspection-facts.policy.ts') {
        const init = unwrapExpr(node.initializer);
        if (node.name.text === 'CURRENT_INSTALLATION_RECORDS' && ts.isObjectLiteralExpression(init)) {
          for (const prop of init.properties) {
            if (ts.isPropertyAssignment(prop) && ts.isStringLiteral(prop.name)) {
              const propInit = unwrapExpr(prop.initializer);
              const count = ts.isNumericLiteral(propInit) ? Number(propInit.text) : undefined;
              if (count !== 0) {
                recordValue(prop.name.text, `${fileRel}:${lineOf(prop)}`);
              } else if (!catalogSet.has(prop.name.text)) {
                unregisteredActions.push(`${fileRel}:${lineOf(prop)} -> '${prop.name.text}'`);
              }
            }
          }
        } else if (node.name.text === 'COST_CENTER_ACTION' && ts.isStringLiteral(init)) {
          if (!catalogSet.has(init.text)) {
            unregisteredActions.push(`${fileRel}:${lineOf(init)} -> '${init.text}'`);
          }
        }
      }
    }

    ts.forEachChild(node, (child) => visitExpressions(child, fileRel));
  };

  for (const sf of sourceFiles) {
    visitExpressions(sf, relToSrc(sf.fileName, srcRoot));
  }

  const missingDynamicValues: string[] = [];
  for (const prefix of familySet) {
    const enumMembers = dynamicEnumValuesByPrefix.get(prefix);
    if (!enumMembers || enumMembers.size === 0) {
      missingDynamicValues.push(`${prefix} -> no enum values discovered in AST`);
      continue;
    }
    for (const value of enumMembers) {
      if (!catalogSet.has(value)) missingDynamicValues.push(`${prefix} missing '${value}'`);
    }
  }

  const unwrittenCatalogEntries = catalog
    .filter((entry) => {
      if (entry.exemptFromWriterCheck) return false;
      const prefix = [...familySet].find((p) => entry.action.startsWith(p));
      if (prefix && dynamicEnumValuesByPrefix.get(prefix)?.has(entry.action)) return false;
      return !foundActions.has(entry.action);
    })
    .map((entry) => entry.action);

  return {
    foundActions,
    unregisteredActions: [...new Set(unregisteredActions)].sort(),
    unwrittenCatalogEntries: [...new Set(unwrittenCatalogEntries)].sort(),
    undeclaredTemplatePrefixes: [...new Set(undeclaredTemplatePrefixes)].sort(),
    missingDynamicValues: [...new Set(missingDynamicValues)].sort(),
    invalidCallArguments: [...new Set(invalidCallArguments)].sort(),
    unlistedActionStringFunctions: [...new Set(unlistedActionStringFunctions)].sort(),
    unmatchedCalleeRows,
    crossFileMatchedCallees,
    objectPropertyNonAuditSamples: [...new Set(objectPropertyNonAuditSamples)].sort(),
  };
}

describe('Audit action catalog gate (TypeChecker)', () => {
  it('VD-32 names the vendor seat reconciliation audit action', () => {
    expect(AUDIT_ACTION_CATALOG.find((entry) => entry.action === 'SEAT_LEDGER.VENDOR_RECORDED')?.label).toBe(
      'Đối chiếu số seat với nhà cung cấp',
    );
  });

  let outcome: ScanOutcome;

  beforeAll(() => {
    const configFile = ts.readConfigFile(join(ROOT, 'tsconfig.json'), (path) => readFileSync(path, 'utf8'));
    const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, ROOT, { noEmit: true });
    const program = ts.createProgram({
      rootNames: parsed.fileNames,
      options: parsed.options,
    });
    outcome = scanAuditActionProgram(
      program,
      join(ROOT, 'src'),
      AUDIT_ACTION_CATALOG,
      DYNAMIC_ACTION_FAMILIES,
      AUDIT_ACTION_CALLEES,
      AUDIT_ACTION_NON_WRITERS,
    );
  });

  it('matches every callee declaration row (rule 7)', () => {
    expect(outcome.unmatchedCalleeRows).toEqual([]);
  });

  it('accounts for every function with an `action: string` parameter (rule 6)', () => {
    expect(outcome.unlistedActionStringFunctions).toEqual([]);
  });

  it('declares every dynamic action template prefix (rule 3)', () => {
    expect(outcome.undeclaredTemplatePrefixes).toEqual([]);
  });

  it('uses only valid static, union-literal, template, forwarding, or tuple-spread action arguments (rule 5)', () => {
    expect(outcome.invalidCallArguments).toEqual([]);
  });

  it('covers every concrete member of every dynamic action family (rule 4)', () => {
    expect(outcome.missingDynamicValues).toEqual([]);
  });

  it('registers every written or constant audit action in AUDIT_ACTION_CATALOG (rule 1)', () => {
    expect(outcome.unregisteredActions).toEqual([]);
  });

  it('has no stale catalog entry without a writer unless in dynamic family or exempt (rule 2)', () => {
    expect(outcome.unwrittenCatalogEntries).toEqual([]);
  });

  it('scans cross-file helper calls (K) and spots AuditApi.record distinctness', () => {
    expect(outcome.crossFileMatchedCallees.size).toBeGreaterThanOrEqual(19);
  });
});

function scanSyntheticProgram(
  files: Readonly<Record<string, string>>,
  catalog: readonly AuditActionEntry[],
  dynamicFamilies: readonly { readonly prefix: string }[],
  callees: readonly AuditActionCallee[],
  nonWriters: readonly NonWriterException[],
): ScanOutcome {
  const virtualFiles = new Map<string, string>();
  const addVirtual = (relPath: string, code: string) => {
    virtualFiles.set(toPosix(join(ROOT, 'src', relPath)), code);
  };
  addVirtual(
    'modules/audit/public/audit.types.ts',
    'export interface AuditEventInput { action: string; resourceType: string; resourceId: string; }',
  );
  addVirtual(
    'modules/audit/public/audit.api.ts',
    [
      "import type { AuditEventInput } from './audit.types';",
      'export class AuditApi {',
      '  async record(_tx: unknown, _event: AuditEventInput): Promise<void> {}',
      '}',
    ].join('\n'),
  );
  for (const [relPath, code] of Object.entries(files)) addVirtual(relPath, code);

  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    strict: true,
    noEmit: true,
    noLib: true,
  };
  const host = ts.createCompilerHost(options);
  const normalize = (fileName: string) => toPosix(fileName);
  host.directoryExists = () => true;
  host.fileExists = (fileName) => virtualFiles.has(normalize(fileName));
  host.readFile = (fileName) => virtualFiles.get(normalize(fileName));
  host.resolveModuleNames = (moduleNames, containingFile) =>
    moduleNames.map((mod) => {
      const candidate = normalize(join(dirname(containingFile), `${mod}.ts`));
      if (!virtualFiles.has(candidate)) return undefined;
      return {
        resolvedFileName: candidate.split('/').join(sep),
        extension: ts.Extension.Ts,
        isExternalLibraryImport: false,
      };
    });
  host.getSourceFile = (fileName, lang) => {
    const content = virtualFiles.get(normalize(fileName));
    return content !== undefined ? ts.createSourceFile(fileName, content, lang, true) : undefined;
  };
  const rootNames = [...virtualFiles.keys()].map((p) => p.split('/').join(sep));
  const program = ts.createProgram({ rootNames, options, host });
  return scanAuditActionProgram(program, join(ROOT, 'src'), catalog, dynamicFamilies, callees, nonWriters);
}

const entry = (action: string, exemptFromWriterCheck?: true): AuditActionEntry => ({
  action,
  label: 'Nhãn kiểm thử',
  module: 'sample',
  resourceTypes: ['Sample'],
  ...(exemptFromWriterCheck ? { exemptFromWriterCheck } : {}),
});

describe('Audit action catalog gate synthetic cases (F-M & Rule 2)', () => {
  it('F/G/K: catches unregistered literals and union-literal branches across cross-file helpers', () => {
    const out = scanSyntheticProgram(
      {
        'modules/sample/mapper.ts': [
          "import type { AuditEventInput } from '../audit/public/audit.types';",
          'export function emit(action: string): AuditEventInput {',
          "  return { action, resourceType: 'Sample', resourceId: '1' };",
          '}',
        ].join('\n'),
        'modules/other/caller.ts': [
          "import { emit } from '../sample/mapper';",
          'export function run(flag: boolean) {',
          "  const branch: 'X.OK' | 'X.MISSING_BRANCH' = flag ? 'X.OK' : 'X.MISSING_BRANCH';",
          "  emit('X.UNREGISTERED_LITERAL');",
          '  emit(branch);',
          '}',
        ].join('\n'),
      },
      [entry('X.OK')],
      [],
      [{ file: 'sample/mapper.ts', name: 'emit', line: 2, actionParamIndex: 1 }],
      [],
    );

    expect(out.crossFileMatchedCallees.size).toBe(2);
    expect(out.unregisteredActions).toEqual([
      "modules/other/caller.ts:4 (emit) -> 'X.UNREGISTERED_LITERAL'",
      "modules/other/caller.ts:5 (emit) -> 'X.MISSING_BRANCH'",
    ]);
  });

  it('H: catches undeclared template prefix, wide string interpolation, and missing dynamic member', () => {
    const out = scanSyntheticProgram(
      {
        'modules/sample/dyn.ts': [
          "import type { AuditEventInput } from '../audit/public/audit.types';",
          'type Kind = "ONE" | "TWO";',
          'export function emit(action: string): AuditEventInput {',
          "  return { action, resourceType: 'Sample', resourceId: '1' };",
          '}',
          'export function run(k: Kind, wide: string) {',
          '  emit(`DYN.${k}`);',
          '  emit(`DYN.${wide}`);',
          '  emit(`UNKNOWN.${k}`);',
          '}',
        ].join('\n'),
      },
      [entry('DYN.ONE')],
      [{ prefix: 'DYN.' }],
      [{ file: 'sample/dyn.ts', name: 'emit', line: 3, actionParamIndex: 1 }],
      [],
    );

    expect(out.missingDynamicValues).toEqual(["DYN. missing 'DYN.TWO'"]);
    expect(out.undeclaredTemplatePrefixes).toEqual(["modules/sample/dyn.ts:9 (emit) -> 'UNKNOWN.'"]);
    expect(out.invalidCallArguments.some((s) => s.includes("non-union-literal type 'string'"))).toBe(true);
  });

  it('I: flags any unlisted helper with an `action: string` parameter unless in non-writers', () => {
    const out = scanSyntheticProgram(
      {
        'modules/sample/helpers.ts': [
          'export function sneaky(action: string) { return action; }',
          'export function reader(action: string) { return action; }',
        ].join('\n'),
      },
      [],
      [],
      [],
      [{ file: 'modules/sample/helpers.ts', name: 'reader', reason: 'Read helper' }],
    );

    expect(out.unlistedActionStringFunctions).toEqual(['modules/sample/helpers.ts#sneaky:1']);
  });

  it('L/M/Rule 2: keeps AuditApi.record distinct, ignores non-audit objects, and flags stale catalog entries', () => {
    const out = scanSyntheticProgram(
      {
        'modules/sample/caller.ts': [
          "import { AuditApi } from '../audit/public/audit.api';",
          "export function record(_tag: string, action: 'SAMPLE.HELPER_OK') { return action; }",
          'export async function run(api: AuditApi) {',
          "  await api.record(null, { action: 'API.OK', resourceType: 'Sample', resourceId: '1' });",
          "  await api.record(null, { action: 'API.UNREGISTERED', resourceType: 'Sample', resourceId: '1' });",
          "  record('t', 'SAMPLE.HELPER_OK');",
          "  const dtoFilter = { action: 'NOT_AN_AUDIT.EVENT' };",
          '  return dtoFilter;',
          '}',
        ].join('\n'),
      },
      [entry('API.OK'), entry('SAMPLE.HELPER_OK'), entry('OLD.STALE'), entry('EXEMPT.CONST', true)],
      [],
      [{ file: 'sample/caller.ts', name: 'record', line: 2, actionParamIndex: 2 }],
      [],
    );

    expect(out.unregisteredActions).toEqual(["modules/sample/caller.ts:5 -> 'API.UNREGISTERED'"]);
    expect(out.objectPropertyNonAuditSamples).toEqual(["modules/sample/caller.ts:7 -> 'NOT_AN_AUDIT.EVENT'"]);
    expect(out.unwrittenCatalogEntries).toEqual(['OLD.STALE']);
  });

  it('K2: flags unannotated variable payload passed to AuditApi.record with dynamic/invalid action', () => {
    const out = scanSyntheticProgram(
      {
        'modules/sample/unannotated.ts': [
          "import { AuditApi } from '../audit/public/audit.api';",
          'export async function run(api: AuditApi, dynamicAction: string) {',
          "  const payload = { action: dynamicAction, resourceType: 'Sample', resourceId: '1' };",
          '  await api.record(null, payload);',
          '}',
        ].join('\n'),
      },
      [],
      [],
      [],
      [],
    );

    expect(out.invalidCallArguments).toEqual([
      "modules/sample/unannotated.ts:3 -> audit object action 'dynamicAction'",
    ]);
  });

  it('N1: handles { action } ShorthandPropertyAssignment for literal/union and flags dynamic { action }', () => {
    const out = scanSyntheticProgram(
      {
        'modules/sample/shorthand.ts': [
          "import { AuditApi } from '../audit/public/audit.api';",
          'export async function runOk(api: AuditApi) {',
          "  const action = 'API.SHORTHAND_OK';",
          "  await api.record(null, { action, resourceType: 'Sample', resourceId: '1' });",
          '}',
          'export async function runDyn(api: AuditApi, raw: string) {',
          '  const action = raw;',
          "  await api.record(null, { action, resourceType: 'Sample', resourceId: '1' });",
          '}',
        ].join('\n'),
      },
      [entry('API.SHORTHAND_OK')],
      [],
      [],
      [],
    );

    expect(out.unwrittenCatalogEntries).toEqual([]);
    expect(out.invalidCallArguments.some((msg) => msg.includes('modules/sample/shorthand.ts:8'))).toBe(true);
  });

  it('N2: validates AuditApi.record event args from mappers without explicit return types (union literal vs string)', () => {
    const out = scanSyntheticProgram(
      {
        'modules/sample/mappers.ts': [
          'export function makeUnionEvent(flag: boolean) {',
          "  return { action: flag ? ('X.OK' as const) : ('X.MISSING' as const), resourceType: 'Sample', resourceId: '1' } as const;",
          '}',
          'export function makeWideEvent(raw: string) {',
          "  return { action: raw, resourceType: 'Sample', resourceId: '1' };",
          '}',
          "import { AuditApi } from '../audit/public/audit.api';",
          'export async function run(api: AuditApi, flag: boolean, raw: string) {',
          '  await api.record(null, makeUnionEvent(flag));',
          '  await api.record(null, makeWideEvent(raw));',
          '}',
        ].join('\n'),
      },
      [entry('X.OK')],
      [],
      [],
      [],
    );

    expect(out.unregisteredActions).toContain("modules/sample/mappers.ts:9 -> 'X.MISSING'");
    expect(out.invalidCallArguments.some((msg) => msg.includes('modules/sample/mappers.ts:10'))).toBe(true);
  });

  it('N3: flags an APP_USER.* catalog entry when its static writer is removed even though APP_USER. is a dynamic family', () => {
    const out = scanSyntheticProgram(
      {
        'modules/sample/auth.ts': [
          "import type { AuditEventInput } from '../audit/public/audit.types';",
          "type CredentialOp = 'PASSWORD_CHANGED';",
          'export function emit(action: string): AuditEventInput {',
          "  return { action, resourceType: 'AppUser', resourceId: '1' };",
          '}',
          'export function run(op: CredentialOp) {',
          '  emit(`APP_USER.${op}`);',
          '}',
        ].join('\n'),
      },
      [entry('APP_USER.PASSWORD_CHANGED'), entry('APP_USER.CREATED')],
      [{ prefix: 'APP_USER.' }],
      [{ file: 'sample/auth.ts', name: 'emit', line: 3, actionParamIndex: 1 }],
      [],
    );

    expect(out.unwrittenCatalogEntries).toEqual(['APP_USER.CREATED']);
  });
});
