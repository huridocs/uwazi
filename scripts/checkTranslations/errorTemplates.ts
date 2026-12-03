import type { NodePath } from '@babel/traverse';
import type { Class, NewExpression, Node, ObjectProperty } from '@babel/types';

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

const isTemplateProperty = ({ key }: ObjectProperty): boolean =>
  key.type === 'Identifier' && key.name === 'template';

/** The `template` of an `#errors` error is a key the client looks up when it shows the error. */
const extractErrorTemplate = (path: NodePath<ObjectProperty>, file: string): ExtractedUsage[] => {
  const { value } = path.node;
  if (
    value.type !== 'StringLiteral' ||
    !isTemplateProperty(path.node) ||
    !(isInErrorClass(path) || isInNewError(path))
  ) {
    return [];
  }
  const extracted = usage({
    kind: 'error-template',
    text: value.value,
    file,
    node: value,
    extras: { translated: true, fixable: false },
  });
  return extracted ? [extracted] : [];
};

export { extractErrorTemplate };
