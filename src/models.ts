export type StepStatus = "pending" | "running" | "success" | "failed" | "skipped";

export interface ToolCall {
  tool: string;
  args: Record<string, string>;
}

export interface Step {
  index: number;
  toolCall: ToolCall;
  status: StepStatus;
  result?: string;
}

export interface Plan {
  steps: Step[];
}

export interface AgentRequest {
  message: string;
  useMockLlm?: boolean;
}

export interface AgentResponse {
  request: string;
  plan: Step[];
  outcome: "success" | "failed";
  summary: string;
}
