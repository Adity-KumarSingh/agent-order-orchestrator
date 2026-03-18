import OpenAI from "openai";
import { ToolCall } from "./models.js";

const SYSTEM_PROMPT = `You are a planning agent. Given a user request, output a JSON array of steps.
Each step is an object with "tool" and "args".

Available tools:
- cancel_order(order_id: string)  — cancels the given order
- send_email(email: string, message: string) — sends an email

Rules:
1. Steps execute sequentially; a later step can depend on an earlier one.
2. If an order must be cancelled before emailing a confirmation, put cancel_order first.
3. Output ONLY the JSON array, no markdown fences, no commentary.

Example output:
[{"tool":"cancel_order","args":{"order_id":"9921"}},{"tool":"send_email","args":{"email":"user@example.com","message":"Your order #9921 has been cancelled."}}]`;

function mockPlan(message: string): ToolCall[] {
  const steps: ToolCall[] = [];

    const orderMatch = message.match(/order\s*#?(\w+)/i);
  if (/cancel/i.test(message) && orderMatch) {
    steps.push({ tool: "cancel_order", args: { order_id: orderMatch[1] } });
  }


  const emailMatch = message.match(/[\w.+-]+@[\w.-]+\.\w+/);
  if (/email|send|notify|confirm/i.test(message) && emailMatch) {
    const orderId = orderMatch?.[1] ?? "unknown";
    steps.push({
      tool: "send_email",
      args: {
        email: emailMatch[0],
        message: `Your order #${orderId} has been cancelled.`,
      },
    });
  }

  return steps;
}

async function llmPlan(message: string): Promise<ToolCall[]> {
  const client = new OpenAI();
  const response = await client.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: message },
    ],
  });

  const raw = response.choices[0]?.message?.content?.trim();
  if (!raw) throw new Error("LLM returned empty response");

  const cleaned = raw.replace(/^```json?\n?/, "").replace(/\n?```$/, "");
  return JSON.parse(cleaned) as ToolCall[];
}

export async function buildPlan(message: string, useMock: boolean): Promise<ToolCall[]> {
  if (useMock) return mockPlan(message);
  return llmPlan(message);
}
