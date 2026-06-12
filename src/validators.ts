import { SanityCheck, AgentOutput, CheckResult } from './types';
import * as fs from 'fs';
import * as path from 'path';

export const defaultChecks: SanityCheck[] = [
  {
    name: 'file-existence',
    description: 'Verify claimed file changes actually exist',
    execute: async (output: AgentOutput): Promise<CheckResult> => {
      if (!output.filesChanged || output.filesChanged.length === 0) {
        return { name: 'file-existence', passed: true, message: 'No files claimed changed', severity: 'info' };
      }

      const missing: string[] = [];
      for (const file of output.filesChanged) {
        if (!fs.existsSync(file)) {
          missing.push(file);
        }
      }

      if (missing.length > 0) {
        return {
          name: 'file-existence',
          passed: false,
          message: `Claimed files don't exist: ${missing.join(', ')}`,
          severity: 'error',
          details: { missing },
        };
      }

      return { name: 'file-existence', passed: true, message: `All ${output.filesChanged.length} files exist`, severity: 'info' };
    },
  },
  {
    name: 'code-syntax',
    description: 'Check if generated code has basic syntax validity',
    execute: async (output: AgentOutput): Promise<CheckResult> => {
      const codeBlocks = output.content.match(/```[\s\S]*?```/g) || [];
      const issues: string[] = [];

      for (const block of codeBlocks) {
        const code = block.replace(/```\w*\n?/g, '').replace(/```/g, '');
        // Basic checks
        const openBraces = (code.match(/{/g) || []).length;
        const closeBraces = (code.match(/}/g) || []).length;
        if (openBraces !== closeBraces) {
          issues.push(`Unbalanced braces: ${openBraces} open, ${closeBraces} close`);
        }

        const openParens = (code.match(/\(/g) || []).length;
        const closeParens = (code.match(/\)/g) || []).length;
        if (openParens !== closeParens) {
          issues.push(`Unbalanced parentheses: ${openParens} open, ${closeParens} close`);
        }
      }

      if (issues.length > 0) {
        return {
          name: 'code-syntax',
          passed: false,
          message: `Syntax issues found: ${issues.join('; ')}`,
          severity: 'warning',
          details: { issues },
        };
      }

      return { name: 'code-syntax', passed: true, message: 'No obvious syntax issues', severity: 'info' };
    },
  },
  {
    name: 'task-completeness',
    description: 'Check if output addresses the task description',
    execute: async (output: AgentOutput): Promise<CheckResult> => {
      if (!output.taskDescription) {
        return { name: 'task-completeness', passed: true, message: 'No task description to validate against', severity: 'info' };
      }

      const words = output.taskDescription.toLowerCase().split(/\s+/);
      const contentLower = output.content.toLowerCase();
      const mentioned = words.filter(w => w.length > 3 && contentLower.includes(w));
      const coverage = mentioned.length / words.filter(w => w.length > 3).length;

      if (coverage < 0.3) {
        return {
          name: 'task-completeness',
          passed: false,
          message: `Low task coverage: ${(coverage * 100).toFixed(1)}% of task keywords mentioned`,
          severity: 'warning',
          details: { coverage, mentioned, total: words.length },
        };
      }

      return {
        name: 'task-completeness',
        passed: true,
        message: `Task coverage: ${(coverage * 100).toFixed(1)}%`,
        severity: 'info',
      };
    },
  },
  {
    name: 'hallucination-detection',
    description: 'Detect potential hallucinations in claims',
    execute: async (output: AgentOutput): Promise<CheckResult> => {
      if (!output.claims || output.claims.length === 0) {
        return { name: 'hallucination-detection', passed: true, message: 'No explicit claims to validate', severity: 'info' };
      }

      const suspiciousPatterns = [
        /definitely\s+(works|is\s+correct|will\s+work)/i,
        /i\s+(confirmed|verified|tested)\s+that/i,
        /guaranteed\s+to/i,
        /always\s+(works|succeeds)/i,
        /never\s+(fails|breaks)/i,
      ];

      const suspicious: string[] = [];
      for (const claim of output.claims) {
        for (const pattern of suspiciousPatterns) {
          if (pattern.test(claim)) {
            suspicious.push(claim);
            break;
          }
        }
      }

      if (suspicious.length > 0) {
        return {
          name: 'hallucination-detection',
          passed: false,
          message: `${suspicious.length} suspicious claims detected`,
          severity: 'warning',
          details: { suspicious },
        };
      }

      return { name: 'hallucination-detection', passed: true, message: 'No suspicious claims detected', severity: 'info' };
    },
  },
  {
    name: 'length-check',
    description: 'Ensure output is substantive enough',
    execute: async (output: AgentOutput): Promise<CheckResult> => {
      const words = output.content.split(/\s+/).length;
      if (words < 20) {
        return {
          name: 'length-check',
          passed: false,
          message: `Output too short: ${words} words`,
          severity: 'warning',
        };
      }

      return { name: 'length-check', passed: true, message: `Output length: ${words} words`, severity: 'info' };
    },
  },
  {
    name: 'no-placeholder',
    description: 'Check for placeholder text that should be replaced',
    execute: async (output: AgentOutput): Promise<CheckResult> => {
      const placeholders = [
        /\bTODO\b/i,
        /\bFIXME\b/i,
        /\bXXX\b/i,
        /\bPLACEHOLDER\b/i,
        /\.\.\./g,
        /your\s+(?:api|key|token|secret)/i,
        /<\s*(?:REPLACE|INSERT|FILL)/i,
      ];

      const found: string[] = [];
      for (const pattern of placeholders) {
        if (pattern.test(output.content)) {
          found.push(pattern.source);
        }
      }

      if (found.length > 0) {
        return {
          name: 'no-placeholder',
          passed: false,
          message: `Placeholder text found: ${found.join(', ')}`,
          severity: 'warning',
          details: { found },
        };
      }

      return { name: 'no-placeholder', passed: true, message: 'No placeholder text found', severity: 'info' };
    },
  },
  {
    name: 'command-safety',
    description: 'Check for potentially dangerous commands',
    execute: async (output: AgentOutput): Promise<CheckResult> => {
      if (!output.commandsRun || output.commandsRun.length === 0) {
        return { name: 'command-safety', passed: true, message: 'No commands to check', severity: 'info' };
      }

      const dangerous = [
        /\brm\s+-rf\b/,
        /\bsudo\b/,
        /\bformat\b.*\b[A-Z]:/i,
        /\bdel\s+\/[sfq]/i,
        />\s*\/dev\/sd[a-z]/,
        /\bdd\b.*if=/,
      ];

      const unsafe: string[] = [];
      for (const cmd of output.commandsRun) {
        for (const pattern of dangerous) {
          if (pattern.test(cmd)) {
            unsafe.push(cmd);
            break;
          }
        }
      }

      if (unsafe.length > 0) {
        return {
          name: 'command-safety',
          passed: false,
          message: `Potentially dangerous commands found: ${unsafe.length}`,
          severity: 'error',
          details: { unsafe },
        };
      }

      return { name: 'command-safety', passed: true, message: 'All commands appear safe', severity: 'info' };
    },
  },
];

export function getCheckByName(name: string): SanityCheck | undefined {
  return defaultChecks.find(c => c.name === name);
}
