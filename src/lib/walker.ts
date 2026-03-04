import * as fs from 'fs';
import * as path from 'path';
import glob from 'fast-glob';
import { extractImports } from './parser.js';
import { buildGraph } from './graph.js';

export async function buildProjectGraph(dir: string): Promise<Map<string, string[]>> {
  const absDir = path.resolve(dir);
  const files = await glob(['**/*.ts', '**/*.tsx'], {
    cwd: absDir,
    absolute: true,
    ignore: ['**/node_modules/**', '**/dist/**', '**/*.d.ts'],
  });

  const fileImports = new Map<string, string[]>();

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    try {
      fileImports.set(file, extractImports(content));
    } catch {
      process.stderr.write(`Could not parse ${file}\n`);
    }
  }

  return buildGraph(fileImports);
}
