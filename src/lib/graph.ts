import * as path from 'path';

export function buildGraph(fileImports: Map<string, string[]>): Map<string, string[]> {
  const graph = new Map<string, string[]>();
  const knownFiles = new Set(fileImports.keys());

  for (const [file, imports] of fileImports) {
    const resolved = imports
      .map((imp) => {
        const base = path.resolve(path.dirname(file), imp);
        const stripped = base.endsWith('.js') ? base.slice(0, -3) : base;
        const candidates = [
          stripped + '.ts',
          stripped + '.tsx',
          path.join(stripped, 'index.ts'),
          base + '.ts',
          base + '.tsx',
          path.join(base, 'index.ts'),
        ];
        return candidates.find((c) => knownFiles.has(c)) ?? null;
      })
      .filter((f): f is string => f !== null);
    graph.set(file, resolved);
  }

  return graph;
}

// Tarjan's SCC algorithm — returns only SCCs with >1 node
export function findCycles(graph: Map<string, string[]>): string[][] {
  const index = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Map<string, boolean>();
  const stack: string[] = [];
  const sccs: string[][] = [];
  let counter = 0;

  function strongconnect(v: string): void {
    index.set(v, counter);
    lowlink.set(v, counter);
    counter++;
    stack.push(v);
    onStack.set(v, true);

    for (const w of graph.get(v) ?? []) {
      if (!index.has(w)) {
        strongconnect(w);
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
      } else if (onStack.get(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, index.get(w)!));
      }
    }

    if (lowlink.get(v) === index.get(v)) {
      const scc: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.set(w, false);
        scc.push(w);
      } while (w !== v);
      if (scc.length > 1) sccs.push(scc);
    }
  }

  for (const v of graph.keys()) {
    if (!index.has(v)) strongconnect(v);
  }

  return sccs;
}
