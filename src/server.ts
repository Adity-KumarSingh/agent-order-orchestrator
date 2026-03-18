import express, { Request, Response } from "express";
import { buildPlan } from "./planner.js";
import { executePlan } from "./orchestrator.js";
import { AgentRequest, AgentResponse } from "./models.js";

const app = express();
app.use(express.json());

app.post("/agent", async (req: Request, res: Response) => {
  const body = req.body as AgentRequest;

  if (!body.message || typeof body.message !== "string") {
    res.status(400).json({ error: "Request body must include a 'message' string." });
    return;
  }

  const useMock = body.useMockLlm !== false;

  try {
    console.log(`\n→ Received: "${body.message}"`);
    const toolCalls = await buildPlan(body.message, useMock);
    console.log(`  Plan (${toolCalls.length} steps):`, JSON.stringify(toolCalls));

    if (toolCalls.length === 0) {
      res.json({
        request: body.message,
        plan: [],
        outcome: "success",
        summary: "No actionable steps identified from the request.",
      } satisfies AgentResponse);
      return;
    }

    const result = await executePlan(toolCalls);
    console.log(`  Outcome: ${result.outcome} — ${result.summary}`);

    res.json({
      request: body.message,
      plan: result.steps,
      outcome: result.outcome,
      summary: result.summary,
    } satisfies AgentResponse);
  } catch (err: unknown) {
    console.error("  Agent error:", err);
    res.status(500).json({
      error: "Internal agent error",
      detail: err instanceof Error ? err.message : String(err),
    });
  }
});

const PORT = process.env.PORT ?? 3000;
app.listen(PORT, () => {
  console.log(`Mini Agent Orchestrator running on http://localhost:${PORT}`);
  console.log(`POST /agent  { "message": "Cancel my order #9921 and email me at user@example.com" }`);
});

export default app;
