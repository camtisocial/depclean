import { parse } from '@typescript-eslint/typescript-estree';

export function extractImports(fileContent: string): string[] {
  const ast = parse(fileContent, { jsx: true, tolerant: true });
  const imports: string[] = [];

  for (const node of ast.body) {
    if (
      (node.type === 'ImportDeclaration' || node.type === 'ExportNamedDeclaration') &&
      node.source != null
    ) {
      const source = node.source.value as string;
      if (source.startsWith('.')) {
        imports.push(source);
      }
    }
  }

  return imports;
}
