import chalk from 'chalk';
import * as path from 'path';
import { buildProjectGraph } from '../lib/walker.js';
import { findCycles } from '../lib/graph.js';

export async function analyzeCommand(dir: string): Promise<void> {
  const graph = await buildProjectGraph(dir);
  const clusters = findCycles(graph);
  const totalFiles = graph.size;

  if (clusters.length === 0) {
    console.log(chalk.green(`No circular dependencies found in ${totalFiles} files.`));
    return;
  }

  const totalInvolved = new Set(clusters.flat()).size;
  console.log(chalk.red(`\nFound ${clusters.length} dependency ${clusters.length === 1 ? 'cluster' : 'clusters'} (${totalInvolved} files involved):\n`));

  clusters.forEach((cluster, i) => {
    const short = cluster.map((f) => path.relative(dir, f));
    console.log(chalk.yellow(`  Cluster ${i + 1} `) + chalk.dim(`(${cluster.length} files)`));
    short.forEach((f) => console.log(chalk.dim(`      ${f}`)));
    console.log();
  });

  process.exit(1);
}
