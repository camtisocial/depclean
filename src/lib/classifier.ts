import * as fs from 'fs';
import * as path from 'path';

export type CyclePattern = 'mutual' | 'chain' | 'star' | 'complex';

export interface ClassifiedCluster {
  files: string[];
  cycleEdges: [string, string][];
  pattern: CyclePattern;
  recommendation: string;
  hub?: string;  // absolute path of hub node; set when pattern === 'star'
}

const RECOMMENDATIONS: Record<CyclePattern, string> = {
  mutual:
    'Two files import each other. Convert one direction to `import type` if only types are needed. If values are needed both ways, extract shared logic to a third file that both import from.',
  chain:
    'Files form a linear cycle (A→B→C→A). Find the edge where the downstream module only needs data passed as a function argument — remove that import and thread the data as a parameter instead.',
  star:
    'One file is a hub imported by many that it also imports. Extract the hub\'s shared interface/types to a separate file and have dependents import from there instead.',
  complex:
    'Multiple overlapping cycles. First convert all type-only imports to `import type`. Then refactor remaining value imports to accept data as function parameters instead of importing.',
};

export function classifyCluster(
  cluster: string[],
  graph: Map<string, string[]>
): ClassifiedCluster {
  const clusterSet = new Set(cluster);
  const cycleEdges: [string, string][] = [];
  const inDegree = new Map<string, number>(cluster.map((n) => [n, 0]));
  const outDegree = new Map<string, number>(cluster.map((n) => [n, 0]));

  for (const node of cluster) {
    for (const neighbor of graph.get(node) ?? []) {
      if (clusterSet.has(neighbor)) {
        cycleEdges.push([node, neighbor]);
        outDegree.set(node, (outDegree.get(node) ?? 0) + 1);
        inDegree.set(neighbor, (inDegree.get(neighbor) ?? 0) + 1);
      }
    }
  }

  let pattern: CyclePattern;

  if (cluster.length === 2) {
    pattern = 'mutual';
  } else {
    const allInOne = [...inDegree.values()].every((d) => d === 1);
    const allOutOne = [...outDegree.values()].every((d) => d === 1);
    const maxInDegree = Math.max(...inDegree.values());

    if (allInOne && allOutOne) {
      pattern = 'chain';
    } else if (maxInDegree >= cluster.length - 1) {
      pattern = 'star';
    } else {
      pattern = 'complex';
    }
  }

  const hub = pattern === 'star'
    ? [...inDegree.entries()].sort((a, b) => b[1] - a[1])[0][0]
    : undefined;

  return { files: cluster, cycleEdges, pattern, recommendation: RECOMMENDATIONS[pattern], hub };
}

export function findCycleImportLine(fromFile: string, toFile: string): string | null {
  const content = fs.readFileSync(fromFile, 'utf-8');
  const fromDir = path.dirname(fromFile);

  let relPath = path.relative(fromDir, toFile).replace(/\.ts$/, '.js');
  if (!relPath.startsWith('.')) relPath = './' + relPath;
  const relPathNoExt = relPath.replace(/\.js$/, '');

  const importLine = content
    .split('\n')
    .find(
      (line) =>
        line.includes('import') &&
        (line.includes(`'${relPath}'`) ||
          line.includes(`"${relPath}"`) ||
          line.includes(`'${relPathNoExt}'`) ||
          line.includes(`"${relPathNoExt}"`))
    );

  return importLine?.trim() ?? null;
}
