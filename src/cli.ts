#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import Table from 'cli-table3';
import { SanityChecker } from './sanity';
import { AgentOutput } from './types';
import * as fs from 'fs';

const program = new Command();

program
  .name('agent-sanity')
  .description('Validate AI agent outputs and catch hallucinations')
  .version('1.0.0');

program
  .command('check')
  .description('Validate agent output from a file or stdin')
  .option('-f, --file <file>', 'Agent output file')
  .option('-c, --content <content>', 'Agent output content')
  .option('-t, --task <task>', 'Original task description')
  .option('--claims <claims>', 'Claims to validate (comma-separated)')
  .option('--files <files>', 'Files claimed changed (comma-separated)')
  .option('--commands <commands>', 'Commands claimed run (comma-separated)')
  .option('-o, --output <file>', 'Save report to file')
  .action(async (options) => {
    let content = options.content;
    if (options.file) {
      content = fs.readFileSync(options.file, 'utf-8');
    }

    if (!content) {
      console.log(chalk.red('No content provided. Use -f or -c.'));
      process.exit(1);
    }

    const output: AgentOutput = {
      content,
      taskDescription: options.task,
      claims: options.claims?.split(','),
      filesChanged: options.files?.split(','),
      commandsRun: options.commands?.split(','),
    };

    const checker = new SanityChecker();
    const report = await checker.validate(output);

    console.log(report.report);

    if (options.output) {
      fs.writeFileSync(options.output, JSON.stringify(report, null, 2));
      console.log(chalk.green(`Report saved to ${options.output}`));
    }

    process.exit(report.result.passed ? 0 : 1);
  });

program
  .command('batch')
  .description('Validate multiple agent outputs from a JSON file')
  .requiredOption('-f, --file <file>', 'JSON file with array of outputs')
  .option('-o, --output <file>', 'Save combined report')
  .action(async (options) => {
    const outputs: AgentOutput[] = JSON.parse(fs.readFileSync(options.file, 'utf-8'));
    const checker = new SanityChecker();

    let passed = 0;
    let failed = 0;

    for (const output of outputs) {
      const report = await checker.validate(output);
      if (report.result.passed) {
        passed++;
        console.log(chalk.green(`✓ ${output.taskDescription || 'Task'}: PASSED (score: ${report.result.score})`));
      } else {
        failed++;
        console.log(chalk.red(`✗ ${output.taskDescription || 'Task'}: FAILED (score: ${report.result.score})`));
      }
    }

    console.log(chalk.bold(`\nResults: ${passed} passed, ${failed} failed, ${outputs.length} total`));

    const metrics = checker.getMetrics();
    console.log(chalk.dim(`Avg Score: ${metrics.avgScore.toFixed(1)}, Hallucination Rate: ${(metrics.hallucinationRate * 100).toFixed(1)}%`));

    if (options.output) {
      checker.exportHistory(options.output);
      console.log(chalk.green(`History saved to ${options.output}`));
    }
  });

program
  .command('metrics')
  .description('Show reliability metrics from history')
  .option('-f, --file <file>', 'History file')
  .action((options) => {
    const checker = new SanityChecker();

    if (options.file) {
      const history = JSON.parse(fs.readFileSync(options.file, 'utf-8'));
      for (const item of history) {
        (checker as any).history.push(item);
      }
    }

    const metrics = checker.getMetrics();

    const table = new Table({
      head: ['Metric', 'Value'],
      colWidths: [25, 30],
    });

    table.push(
      ['Total Runs', metrics.totalRuns.toString()],
      ['Success Rate', `${(metrics.successRate * 100).toFixed(1)}%`],
      ['Avg Score', metrics.avgScore.toFixed(1)],
      ['Hallucination Rate', `${(metrics.hallucinationRate * 100).toFixed(1)}%`],
    );

    console.log(chalk.bold('\nReliability Metrics\n'));
    console.log(table.toString());

    if (metrics.commonFailures.length > 0) {
      console.log(chalk.bold('\nCommon Failures:'));
      for (const f of metrics.commonFailures) {
        console.log(`  ${f.check}: ${f.count} times`);
      }
    }
  });

program
  .command('checks')
  .description('List all available checks')
  .action(() => {
    const { defaultChecks } = require('./validators');

    const table = new Table({
      head: ['Name', 'Description', 'Severity'],
      colWidths: [25, 50, 10],
    });

    for (const check of defaultChecks) {
      table.push([check.name, check.description, check.severity]);
    }

    console.log(chalk.bold('\nAvailable Checks\n'));
    console.log(table.toString());
  });

program.parse();
