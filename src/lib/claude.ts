import Anthropic from '@anthropic-ai/sdk';
import * as fs from 'fs';
import * as path from 'path';

const SYSTEM_PROMPT = `You are a TypeScript refactoring expert specializing in dependency architecture.
When given circular dependency clusters and the import/export signatures of affected files, suggest the minimal structural change to break each cluster.
Prefer solutions that: use fewer files not more, use ID references over object references, use import type where possible, apply dependency injection over direct instantiation.
Avoid: creating new barrel files that become import magnets, using require() inside functions as a runtime hack, any casts to dodge type errors.
Architecture rule: dependency arrows should point downward — models import nothing, utils import models, services import utils and models, infrastructure (EventBus etc) imports nothing from the domain.
Format your response clearly: identify the root cause, then show the minimal fix with exact code changes.`;

function extractSignatures(content: string): string {
  return content
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      return (
        t.startsWith('import ') ||
        t.startsWith('export ') ||
        t.includes('} from ')
      );
    })
    .join('\n');
}

export async function streamSuggestions(clusters: string[][], absDir: string): Promise<void> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error('Error: ANTHROPIC_API_KEY environment variable is not set.');
    process.exit(1);
  }

  const client = new Anthropic({ apiKey });

  const clusterSummary = clusters
    .map((cluster, i) => {
      const short = cluster.map((f) => path.relative(absDir, f));
      return `Cluster ${i + 1} (${cluster.length} files): ${short.join(', ')}`;
    })
    .join('\n');

  const affectedFiles = [...new Set(clusters.flat())];
  const fileSignatures = affectedFiles
    .map((file) => {
      try {
        const content = fs.readFileSync(file, 'utf-8');
        return `=== ${path.relative(absDir, file)} ===\n${extractSignatures(content)}`;
      } catch {
        return `=== ${path.relative(absDir, file)} === (could not read)`;
      }
    })
    .join('\n\n');

  const userMessage = `These dependency clusters were detected in a TypeScript project:\n\n${clusterSummary}\n\nImport/export signatures of affected files (full implementations omitted):\n\n${fileSignatures}\n\nSuggest how to break each cluster with the minimum necessary refactoring.`;

  console.log('\n');

  const stream = client.messages.stream({
    model: 'claude-opus-4-6',
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userMessage }],
  });

  for await (const chunk of stream) {
    if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
      process.stdout.write(chunk.delta.text);
    }
  }

  console.log('\n');
}
