const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type ToolFn = (args: Record<string, string>) => Promise<string>;

const TOOL_REGISTRY: Record<string, ToolFn> = {};

function registerTool(name: string, fn: ToolFn) {
  TOOL_REGISTRY[name] = fn;
}

registerTool("cancel_order", async (args) => {
  const { order_id } = args;
  if (!order_id) throw new Error("Missing required arg: order_id");

  await sleep(300);

  if (Math.random() < 0.2) {
    throw new Error(`Failed to cancel order ${order_id}: upstream service unavailable`);
  }
  return `Order ${order_id} cancelled successfully.`;
});

registerTool("send_email", async (args) => {
  const { email, message } = args;
  if (!email) throw new Error("Missing required arg: email");

  await sleep(1000);

  return `Email sent to ${email} with message: "${message ?? "(no body)"}"`;
});

export function getTool(name: string): ToolFn | undefined {
  return TOOL_REGISTRY[name];
}

export function listTools(): string[] {
  return Object.keys(TOOL_REGISTRY);
}
