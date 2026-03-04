#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import * as path from 'path';
import { buildProjectGraph } from './lib/walker.js';
import { findCycles } from './lib/graph.js';
import { classifyCluster, findCycleImportLine } from './lib/classifier.js';

const server = new Server(
  { name: 'depclean', version: '0.1.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'analyze_dependencies',
      description:
        'Analyze a TypeScript project for circular import dependencies. Returns each cycle cluster with its pattern type (MUTUAL/CHAIN/STAR/COMPLEX), a targeted fix strategy, and the exact import lines that form the cycle — ready to fix with surgical edits.',
      inputSchema: {
        type: 'object',
        properties: {
          dir: {
            type: 'string',
            description: 'Absolute path to the TypeScript project directory to analyze',
          },
        },
        required: ['dir'],
      },
    },
  ],
}));


server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name !== 'analyze_dependencies') {
    throw new Error(`Unknown tool: ${request.params.name}`);
  }

  const dir = request.params.arguments?.dir as string;
  if (!dir) throw new Error('dir parameter is required');

  const absDir = path.resolve(dir);
  const graph = await buildProjectGraph(absDir);
  const clusters = findCycles(graph);

  if (clusters.length === 0) {
    return {
      content: [{ type: 'text', text: `No circular dependencies found in ${graph.size} files.` }],
    };
  }

  const clusterDetails = clusters
    .map((cluster, i) => {
      const classified = classifyCluster(cluster, graph);
      const cycleImports = classified.cycleEdges
        .map(([from, to]) => {
          const line = findCycleImportLine(from, to);
          return line
            ? `  ${path.relative(absDir, from)}: ${line.trim()}`
            : `  ${path.relative(absDir, from)} → ${path.relative(absDir, to)} (import line not found)`;
        })
        .join('\n');

      return [
        `Cluster ${i + 1} — Pattern: ${classified.pattern.toUpperCase()} (${cluster.length} files)`,
        `Files: ${cluster.map((f) => path.relative(absDir, f)).join(', ')}`,
        `Fix strategy: ${classified.recommendation}`,
        `Cycle-forming imports to fix:`,
        cycleImports,
      ].join('\n');
    })
    .join('\n\n');

  const result = [
    `Found ${clusters.length} circular dependency ${clusters.length === 1 ? 'cluster' : 'clusters'} in ${graph.size} files.`,
    `Fix only the cycle-forming import lines listed below. Edit each file surgically — do not rewrite whole files.`,
    ``,
    clusterDetails,
  ].join('\n');

  return { content: [{ type: 'text', text: result }] };
});

const transport = new StdioServerTransport();
await server.connect(transport);
