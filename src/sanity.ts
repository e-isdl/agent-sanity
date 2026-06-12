import { AgentOutput, SanityCheck, ValidationResult, CheckResult, SanityReport, ReliabilityMetrics } from './types';
import { defaultChecks } from './validators';
import * as fs from 'fs';

export class SanityChecker {
  private checks: SanityCheck[];
  private history: ValidationResult[] = [];

  constructor(checks?: SanityCheck[]) {
    this.checks = checks || defaultChecks;
  }

  addCheck(check: SanityCheck): void {
    this.checks.push(check);
  }

  removeCheck(name: string): void {
    this.checks = this.checks.filter(c => c.name !== name);
  }

  async validate(output: AgentOutput): Promise<SanityReport> {
    const start = Date.now();
    const checkResults: CheckResult[] = [];

    for (const check of this.checks) {
      try {
        const result = await check.execute(output);
        checkResults.push(result);
      } catch (err: any) {
        checkResults.push({
          name: check.name,
          passed: false,
          message: `Check failed: ${err.message}`,
          severity: 'error',
        });
      }
    }

    const duration = Date.now() - start;
    const errors = checkResults.filter(r => r.severity === 'error' && !r.passed).length;
    const warnings = checkResults.filter(r => r.severity === 'warning' && !r.passed).length;
    const passed = checkResults.filter(r => r.passed).length;

    const score = Math.round((passed / checkResults.length) * 100);

    const result: ValidationResult = {
      passed: errors === 0,
      checks: checkResults,
      score,
      timestamp: new Date(),
      duration,
    };

    this.history.push(result);

    return {
      output,
      result,
      report: this.formatReport(result),
    };
  }

  private formatReport(result: ValidationResult): string {
    const lines: string[] = [];
    lines.push('=== Agent Sanity Check Report ===');
    lines.push(`Score: ${result.score}/100`);
    lines.push(`Status: ${result.passed ? 'PASSED' : 'FAILED'}`);
    lines.push(`Duration: ${result.duration}ms\n`);

    for (const check of result.checks) {
      const icon = check.passed ? '✓' : check.severity === 'error' ? '✗' : '⚠';
      const color = check.passed ? 'green' : check.severity === 'error' ? 'red' : 'yellow';
      lines.push(`${icon} ${check.name}: ${check.message}`);
    }

    return lines.join('\n');
  }

  getMetrics(): ReliabilityMetrics {
    const totalRuns = this.history.length;
    const successRate = this.history.filter(r => r.passed).length / totalRuns;
    const avgScore = this.history.reduce((sum, r) => sum + r.score, 0) / totalRuns;

    const failureCounts = new Map<string, number>();
    for (const result of this.history) {
      for (const check of result.checks) {
        if (!check.passed) {
          failureCounts.set(check.name, (failureCounts.get(check.name) || 0) + 1);
        }
      }
    }

    const commonFailures = Array.from(failureCounts.entries())
      .map(([check, count]) => ({ check, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const hallucinationChecks = this.history.flatMap(r => r.checks.filter(c => c.name === 'hallucination-detection'));
    const hallucinationRate = hallucinationChecks.filter(c => !c.passed).length / (hallucinationChecks.length || 1);

    return {
      totalRuns,
      successRate,
      avgScore,
      commonFailures,
      hallucinationRate,
    };
  }

  exportHistory(filePath: string): void {
    fs.writeFileSync(filePath, JSON.stringify(this.history, null, 2));
  }
}
