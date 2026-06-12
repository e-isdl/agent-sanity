export interface ValidationResult {
  passed: boolean;
  checks: CheckResult[];
  score: number; // 0-100
  timestamp: Date;
  duration: number;
}

export interface CheckResult {
  name: string;
  passed: boolean;
  message: string;
  severity: 'error' | 'warning' | 'info';
  details?: unknown;
}

export interface AgentOutput {
  content: string;
  filesChanged?: string[];
  commandsRun?: string[];
  taskDescription?: string;
  claims?: string[];
  metadata?: Record<string, unknown>;
}

export interface SanityCheck {
  name: string;
  description: string;
  execute: (output: AgentOutput) => Promise<CheckResult>;
}

export interface ContractRule {
  name: string;
  description: string;
  validate: (output: AgentOutput) => CheckResult;
}

export interface SanityReport {
  output: AgentOutput;
  result: ValidationResult;
  report: string;
}

export interface ReliabilityMetrics {
  totalRuns: number;
  successRate: number;
  avgScore: number;
  commonFailures: { check: string; count: number }[];
  hallucinationRate: number;
}
