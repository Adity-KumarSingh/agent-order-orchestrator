import { Step, ToolCall } from "./models.js";
import { getTool } from "./tools.js";

export interface ExecutionResult {
  steps: Step[];
  outcome: "success" | "failed";
  summary: string;
}

export async function executePlan(toolCalls: ToolCall[]): Promise<ExecutionResult> {
  const steps: Step[] = toolCalls.map((tc, i) => ({
    index: i,
    toolCall: tc,
    status: "pending" as const,
  }));

  let failed = false;

  for (const step of steps) {
    if (failed) {
      step.status = "skipped";
      step.result = "Skipped due to earlier failure.";
      continue;
    }

    const fn = getTool(step.toolCall.tool);
    if (!fn) {
      step.status = "failed";
      step.result = `Unknown tool: ${step.toolCall.tool}`;
      failed = true;
      continue;
    }

    step.status = "running";
    try {
      const result = await fn(step.toolCall.args);
      step.status = "success";
      step.result = result;
    } catch (err: unknown) {
      step.status = "failed";
      step.result = err instanceof Error ? err.message : String(err);
      failed = true;
    }
  }

  const outcome = failed ? "failed" : "success";
  const summary = failed
    ? `Workflow failed at step ${steps.findIndex((s) => s.status === "failed")}: ${steps.find((s) => s.status === "failed")?.result}`
    : "All steps completed successfully.";

  return { steps, outcome, summary };
}
