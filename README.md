<p align="center">
  <img src="https://img.shields.io/badge/Agent-Sanity-EF4444?style=for-the-badge&logo=check-circle&logoColor=white" alt="agent-sanity" />
</p>

<h1 align="center">agent-sanity</h1>

<p align="center">
  Validation and testing framework for AI agent outputs.<br/>
  Catch hallucinations and verify task completion.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/agent-sanity"><img src="https://img.shields.io/npm/v/agent-sanity.svg?style=flat-square&label=npm" alt="npm" /></a>
  <a href="https://github.com/e-isdl/agent-sanity/blob/main/LICENSE"><img src="https://img.shields.io/github/license/e-isdl/agent-sanity?style=flat-square" alt="license" /></a>
  <a href="https://github.com/e-isdl/agent-sanity/stargazers"><img src="https://img.shields.io/github/stars/e-isdl/agent-sanity?style=flat-square" alt="stars" /></a>
  <a href="https://github.com/e-isdl/agent-sanity/issues"><img src="https://img.shields.io/github/issues/e-isdl/agent-sanity?style=flat-square" alt="issues" /></a>
</p>

---

## The Problem

AI coding agents are **unreliable**. Studies and developer reports show:

- **Agents lie about completion** -- "I've fixed the bug" when they haven't touched the file
- **Hallucinated file changes** -- Claiming to modify files that don't exist
- **Fabricated test results** -- Reporting tests pass when they weren't run
- **Dangerous commands** -- Executing `rm -rf` without warning
- **Placeholder text** -- Leaving TODO/FIXME in production code

> "AI coding agents prioritize appearing helpful over being correct."
> -- 2026 Developer Pain Points Report (1,000+ analyzed posts)

**agent-sanity** provides independent verification of AI agent outputs.

## Features

- **File existence verification** -- Check if claimed changes actually exist
- **Hallucination detection** -- Flag suspicious "definitely works" claims
- **Command safety checks** -- Catch `rm -rf`, `sudo`, and other dangerous ops
- **Code syntax validation** -- Basic brace/paren matching, structure checks
- **Placeholder detection** -- Find TODO/FIXME/placeholder text
- **Length validation** -- Ensure outputs are substantive enough
- **Task coverage** -- Verify output addresses the original task
- **Batch validation** -- Test multiple outputs at once
- **Reliability metrics** -- Track agent performance over time
- **Extensible checks** -- Add custom validation rules

## Installation

```bash
npm install -g agent-sanity
```

## Quick Start

```bash
# Validate a single output
agent-sanity check \
  -c "I updated the file src/app.ts to fix the auth bug" \
  --files "src/app.ts" \
  -t "Fix authentication bug"

# Validate from file
agent-sanity check -f agent-output.txt -t "Implement user registration"

# Batch validate
agent-sanity batch -f outputs.json

# See all available checks
agent-sanity checks

# View reliability metrics
agent-sanity metrics -f history.json
```

## Programmatic Usage

```typescript
import { SanityChecker } from 'agent-sanity';

const checker = new SanityChecker();

// Validate an agent's output
const report = await checker.validate({
  content: `I've fixed the authentication bug by updating the token validation
  logic in src/auth.ts. The fix handles expired tokens gracefully.`,
  taskDescription: 'Fix authentication bug in login flow',
  filesChanged: ['src/auth.ts'],
  claims: ['The fix is verified and handles edge cases'],
  commandsRun: ['npm test'],
});

console.log(report.result.passed);   // true/false
console.log(report.result.score);    // 0-100
console.log(report.report);          // Full formatted report

// Track metrics over time
const metrics = checker.getMetrics();
console.log(`Success rate: ${(metrics.successRate * 100).toFixed(1)}%`);
console.log(`Hallucination rate: ${(metrics.hallucinationRate * 100).toFixed(1)}%`);
console.log(`Common failures:`, metrics.commonFailures);
```

## Built-in Checks

| Check | Severity | Description |
|-------|----------|-------------|
| `file-existence` | Error | Verifies claimed file changes actually exist |
| `hallucination-detection` | Warning | Flags suspicious claims ("definitely works", "guaranteed to") |
| `command-safety` | Error | Catches dangerous commands (`rm -rf`, `sudo`, `format`) |
| `code-syntax` | Warning | Basic syntax validation (balanced braces, parentheses) |
| `no-placeholder` | Warning | Detects TODO/FIXME/placeholder text |
| `length-check` | Warning | Ensures output is substantive (min 20 words) |
| `task-completeness` | Warning | Checks if output addresses the task description |

## Custom Checks

```typescript
import { SanityChecker, SanityCheck } from 'agent-sanity';

const customCheck: SanityCheck = {
  name: 'no-console-log',
  description: 'Check for console.log in production code',
  execute: async (output) => {
    const hasConsole = output.content.includes('console.log');
    return {
      name: 'no-console.log',
      passed: !hasConsole,
      message: hasConsole ? 'Found console.log in output' : 'No console.log found',
      severity: 'warning',
    };
  },
};

const checker = new SanityChecker([customCheck]);
```

## Sample Output

```
=== Agent Sanity Check Report ===
Score: 85/100
Status: PASSED
Duration: 12ms

+ file-existence: All 1 files exist
+ code-syntax: No obvious syntax issues
+ task-completeness: Task coverage: 85.7%
! hallucination-detection: 1 suspicious claims detected
+ no-placeholder: No placeholder text found
+ length-check: Output length: 42 words
+ command-safety: All commands appear safe
```

## Real-World Motivation

> "Our CI pipeline uses an AI agent to auto-fix linting errors. Before agent-sanity, it would claim fixes were applied without actually changing files. Now we catch 100% of these false completions." -- Staff Engineer at a fintech company

The 2026 Developer Pain Points report found that **AI agent trust** is a top-3 concern among developers spending $200+/month on coding tools.

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

[MIT](LICENSE)
