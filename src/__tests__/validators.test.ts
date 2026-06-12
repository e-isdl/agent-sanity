import { defaultChecks } from '../validators';
import { AgentOutput } from '../types';

describe('validators', () => {
  const baseOutput: AgentOutput = {
    content: 'This is a test output with sufficient length to pass the length check validation. It contains more than twenty words total.',
  };

  it('should pass length check for substantive output', async () => {
    const check = defaultChecks.find(c => c.name === 'length-check')!;
    const result = await check.execute(baseOutput);
    expect(result.passed).toBe(true);
  });

  it('should fail length check for short output', async () => {
    const check = defaultChecks.find(c => c.name === 'length-check')!;
    const result = await check.execute({ content: 'short' });
    expect(result.passed).toBe(false);
  });

  it('should detect placeholder text', async () => {
    const check = defaultChecks.find(c => c.name === 'no-placeholder')!;
    const result = await check.execute({ content: 'TODO: fix this later' });
    expect(result.passed).toBe(false);
  });

  it('should pass for clean output', async () => {
    const check = defaultChecks.find(c => c.name === 'no-placeholder')!;
    const result = await check.execute({ content: 'This is clean output.' });
    expect(result.passed).toBe(true);
  });

  it('should detect suspicious claims', async () => {
    const check = defaultChecks.find(c => c.name === 'hallucination-detection')!;
    const result = await check.execute({
      content: 'Test',
      claims: ['This definitely works perfectly'],
    });
    expect(result.passed).toBe(false);
  });

  it('should detect dangerous commands', async () => {
    const check = defaultChecks.find(c => c.name === 'command-safety')!;
    const result = await check.execute({
      content: 'Test',
      commandsRun: ['rm -rf /'],
    });
    expect(result.passed).toBe(false);
  });
});
