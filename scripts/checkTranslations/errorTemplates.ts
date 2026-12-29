import type { NodePath } from '@babel/traverse';
import type {
  Class,
  Expression,
  NewExpression,
  Node,
  ObjectExpression,
  ObjectProperty,
  Program,
  TSEnumDeclaration,
} from '@babel/types';

import { usage } from './extractHelpers.js';
import type { ExtractedUsage } from './types.js';

const ERRORS_PACKAGE = '#errors';

/** In the comment of an error class no user ever sees: CLI only, job only. */
const UNTRANSLATED_TAG = '@untranslated';

const isErrorsImport = (path: NodePath, node: Node | null | undefined): boolean => {
  if (node?.type !== 'Identifier') {
    return false;
  }
  const declaration = path.scope.getBinding(node.name)?.path.parent;
  return declaration?.type === 'ImportDeclaration' && declaration.source.value === ERRORS_PACKAGE;
};

/** Directly, or through a parent class declared in the same file. */
const extendsErrorsClass = (path: NodePath<Class>): boolean => {
  const { superClass } = path.node;
  if (isErrorsImport(path, superClass)) {
    return true;
  }
  const parent =
    superClass?.type === 'Identifier' ? path.scope.getBinding(superClass.name)?.path : undefined;
  return Boolean(
    parent?.isClass() && parent.node !== path.node && extendsErrorsClass(parent as NodePath<Class>)
  );
};

const isTaggedUntranslated = (path: NodePath<Class>): boolean =>
  [path.node, path.parent]
    .flatMap(node => node.leadingComments ?? [])
    .some(comment => comment.value.includes(UNTRANSLATED_TAG));

const isInErrorClass = (path: NodePath): boolean => {
  const errorClass = path.findParent(parent => parent.isClass()) as NodePath<Class> | null;
  return Boolean(errorClass && extendsErrorsClass(errorClass) && !isTaggedUntranslated(errorClass));
};

const isInNewError = (path: NodePath): boolean =>
  Boolean(
    path.findParent(
      parent =>
        parent.isNewExpression() && isErrorsImport(parent, (parent.node as NewExpression).callee)
    )
  );

const isNamed = ({ key }: ObjectProperty, name: string): boolean =>
  key.type === 'Identifier' && key.name === name;

/** Babel's scope does not bind TypeScript enums, so they are found among the file's statements. */
const enumDeclaredInFile = (path: NodePath, name: string): TSEnumDeclaration | undefined =>
  (path.scope.getProgramParent().path.node as Program).body
    .map(statement =>
      statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
    )
    .find(
      (statement): statement is TSEnumDeclaration =>
        statement?.type === 'TSEnumDeclaration' && statement.id.name === name
    );

/** `Enum.MEMBER`, where the enum is declared in the same file with a string value. */
const enumMemberValue = (path: NodePath, expression: Expression): string | undefined => {
  if (
    expression.type !== 'MemberExpression' ||
    expression.object.type !== 'Identifier' ||
    expression.property.type !== 'Identifier'
  ) {
    return undefined;
  }
  const declaration = enumDeclaredInFile(path, expression.object.name);
  if (!declaration) {
    return undefined;
  }
  const memberName = expression.property.name;
  const member = declaration.members.find(
    ({ id }) => (id.type === 'Identifier' ? id.name : id.value) === memberName
  );
  return member?.initializer?.type === 'StringLiteral' ? member.initializer.value : undefined;
};

const codeValue = (path: NodePath, value: ObjectProperty['value']): string | undefined => {
  if (value.type === 'StringLiteral') {
    return value.value;
  }
  return value.type === 'MemberExpression' ? enumMemberValue(path, value) : undefined;
};

/**
 * The key a template is translated under: the `code` of an error, or the `type` of a field error,
 * written next to it. Only a literal (or a string enum member) can be read here.
 */
const siblingCode = (path: NodePath<ObjectProperty>): string | undefined => {
  const { properties } = path.parent as ObjectExpression;
  const property = (['code', 'type'] as const)
    .map(name =>
      properties.find(
        (candidate): candidate is ObjectProperty =>
          candidate.type === 'ObjectProperty' && isNamed(candidate, name)
      )
    )
    .find(Boolean);
  return property ? codeValue(path, property.value) : undefined;
};

/**
 * The `template` of an `#errors` error is the English text of its code, the key the client
 * looks up when it shows the error.
 */
const extractErrorTemplate = (path: NodePath<ObjectProperty>, file: string): ExtractedUsage[] => {
  const { value } = path.node;
  if (
    value.type !== 'StringLiteral' ||
    !isNamed(path.node, 'template') ||
    !(isInErrorClass(path) || isInNewError(path))
  ) {
    return [];
  }
  const code = siblingCode(path);
  const extracted = usage({
    kind: code ? 'error-template' : 'error-template-without-code',
    text: value.value,
    file,
    node: value,
    extras: code
      ? { key: code, text: value.value, translated: true, fixable: false }
      : { translated: false, fixable: false },
  });
  return extracted ? [extracted] : [];
};

export { extractErrorTemplate };
