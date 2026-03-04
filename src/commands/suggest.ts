import chalk from 'chalk';
import * as path from 'path';
import { buildProjectGraph } from '../lib/walker.js';
import { findCycles } from '../lib/graph.js';
import { streamSuggestions } from '../lib/claude.js';

export async function suggestCommand(dir: string): Promise<void> {
  const absDir = path.resolve(dir);
  const graph = await buildProjectGraph(absDir);
  const clusters = findCycles(graph);

  if (clusters.length === 0) {
    console.log(chalk.green('No circular dependencies found.'));
    return;
  }

  console.log(chalk.yellow(`Found ${clusters.length} dependency ${clusters.length === 1 ? 'cluster' : 'clusters'}. Asking Claude for suggestions...\n`));
  clusters.forEach((cluster, i) => {
    const labels = cluster.map((f) => path.relative(absDir, f));
    console.log(chalk.dim(`  Cluster ${i + 1} (${cluster.length} files): ${labels.join(', ')}`));
  });

  await streamSuggestions(clusters, absDir);
}
