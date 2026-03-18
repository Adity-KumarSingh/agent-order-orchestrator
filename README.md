# Mini Agent Orchestrator

A lightweight, event-driven order processing agent built with **TypeScript** and **Express**. It receives natural language requests, uses an LLM (or a mock) to plan a sequence of actions, then executes them asynchronously with built-in error handling.

## Quick Start

```bash
npm install
npm run dev          # starts the server on http://localhost:3000
```

### Try it

```bash
curl -X POST http://localhost:3000/agent \
  -H "Content-Type: application/json" \
  -d '{"message": "Cancel my order #9921 and email me the confirmation at user@example.com."}'
```

### Use the real OpenAI planner

```bash
export OPENAI_API_KEY=sk-...
curl -X POST http://localhost:3000/agent \
  -H "Content-Type: application/json" \
  -d '{"message": "Cancel my order #9921 and email me the confirmation at user@example.com.", "useMockLlm": false}'
```

### Run tests

```bash
# In one terminal:
npm run dev

# In another:
npm test
```

---

## Architecture

```
POST /agent  ──→  Planner  ──→  Orchestrator  ──→  Tools
  (Express)      (LLM/mock)    (sequential DAG)   (async fns)
```

### 1. Planner (`src/planner.ts`)

Converts a free-text user request into an ordered list of **tool calls**.

| Mode | How it works |
|------|-------------|
| **Mock** (default) | Regex-based extraction — no API key needed. Detects `cancel` + order ID and email addresses. |
| **OpenAI** | Sends the request to `gpt-4o-mini` with a system prompt that enforces JSON-only output. Falls back gracefully if the model wraps the JSON in markdown fences. |

**Why no LangChain?** The planning logic is ~40 lines. A framework would add complexity without value at this scale. Direct OpenAI SDK usage keeps the code transparent and debuggable.

### 2. Orchestrator (`src/orchestrator.ts`)

Executes the plan **sequentially** (step-by-step). This is intentional:

- Steps form a dependency chain (e.g. "cancel first, then email").
- If any step **fails**, all subsequent steps are marked **skipped**.
- Each step transitions through states: `pending → running → success | failed`.

This guarantees that `send_email` never fires when `cancel_order` fails — a core requirement.

### 3. Tools (`src/tools.ts`)

Mock async functions registered in a simple `TOOL_REGISTRY` map:

| Tool | Behavior |
|------|----------|
| `cancel_order(order_id)` | 300ms latency, **20% random failure** rate |
| `send_email(email, message)` | 1s latency, always succeeds |

Adding a new tool = write an async function + one `registerTool()` call.

### 4. State & Error Handling

- **No external state store.** Each request is self-contained — the plan and execution results live in the request/response cycle. This keeps the system stateless and horizontally scalable.
- **Failure propagation:** The orchestrator's sequential loop checks a `failed` flag. On first failure, remaining steps are skipped and the response carries `outcome: "failed"` with a human-readable summary.
- **LLM unreliability:** The mock planner avoids LLM calls entirely. The OpenAI planner uses `temperature: 0` for determinism, strips markdown fences, and catches JSON parse errors.

### 5. Async Handling

All tool functions are `async` and use `await` — Express handles concurrent requests naturally via Node's event loop. Each request's steps run sequentially relative to each other, but multiple requests are processed concurrently.

---

## Project Structure

```
src/
  models.ts        — TypeScript interfaces (Step, Plan, AgentRequest, AgentResponse)
  tools.ts         — Mock async tools + registry
  planner.ts       — LLM / mock planner
  orchestrator.ts  — Sequential step executor with failure propagation
  server.ts        — Express app + /agent endpoint
tests/
  test_api.ts      — Integration tests (run against live server)
```

## Design Decisions

1. **Stateless request model** — No database or in-memory queue. The full plan + results return in one response. For a production system, you'd add a job queue (Bull, SQS) and return a job ID for polling.

2. **Sequential execution over parallel** — The spec requires that email is skipped when cancellation fails. A parallel executor would need explicit dependency edges (a DAG); sequential execution gives us this for free with simpler code.

3. **Tool registry pattern** — Tools are decoupled from the orchestrator via a name→function map. This makes it trivial to add new tools without touching orchestration logic.

4. **Mock-first design** — The mock planner is the default, so reviewers can run and test the project immediately without an API key.
