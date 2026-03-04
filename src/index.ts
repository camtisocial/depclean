#!/usr/bin/env node
import { Command } from 'commander';
import { analyzeCommand } from './commands/analyze.js';
import { suggestCommand } from './commands/suggest.js';

const program = new Command();

program
  .name('depclean')
  .description('Detect and fix circular dependencies in TypeScript projects')
  .version('0.1.0');

program
  .command('analyze <dir>')
  .description('Detect circular dependencies in a TypeScript project')
  .action(analyzeCommand);

program
  .command('suggest <dir>')
  .description('Use Claude to suggest fixes for circular dependencies')
  .action(suggestCommand);

program.parse();
