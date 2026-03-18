const BASE = "http://localhost:3000";

interface TestCase {
  name: string;
  body: Record<string, unknown>;
  expect: (res: Response, json: Record<string, unknown>) => void;
}

const tests: TestCase[] = [
  {
    name: "Cancel + email (happy path — may fail 20% of the time due to simulated failure)",
    body: {
      message: "Cancel my order #9921 and email me the confirmation at user@example.com.",
    },
    expect: (res, json) => {
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(Array.isArray(json.plan), "plan should be an array");
      assert((json.plan as unknown[]).length === 2, "plan should have 2 steps");
      assert(
        json.outcome === "success" || json.outcome === "failed",
        "outcome must be success or failed"
      );
      const steps = json.plan as { status: string; toolCall: { tool: string } }[];
      if (steps[0].status === "failed") {
        assert(steps[1].status === "skipped", "email should be skipped when cancel fails");
        assert(json.outcome === "failed", "outcome should be failed");
      }
    },
  },
  {
    name: "Missing message field returns 400",
    body: {},
    expect: (res) => {
      assert(res.status === 400, `Expected 400, got ${res.status}`);
    },
  },
  {
    name: "Unrecognized intent returns empty plan",
    body: { message: "What's the weather today?" },
    expect: (res, json) => {
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert((json.plan as unknown[]).length === 0, "plan should be empty for unrecognized intent");
    },
  },
  {
    name: "Cancel only (no email)",
    body: { message: "Please cancel order #5500" },
    expect: (res, json) => {
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert((json.plan as unknown[]).length === 1, "plan should have 1 step");
      const steps = json.plan as { toolCall: { tool: string } }[];
      assert(steps[0].toolCall.tool === "cancel_order", "only step should be cancel_order");
    },
  },
];

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function run() {
  console.log("Running integration tests against", BASE);
  console.log("Make sure the server is running (npm run dev)\n");

  let passed = 0;
  let failed = 0;

  for (const t of tests) {
    try {
      const res = await fetch(`${BASE}/agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(t.body),
      });
      const json = (await res.json()) as Record<string, unknown>;
      t.expect(res, json);
      console.log(`  PASS  ${t.name}`);
      passed++;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`  FAIL  ${t.name}\n        ${msg}`);
      failed++;
    }
  }

  console.log(`\n${passed} passed, ${failed} failed out of ${tests.length} tests`);
  process.exit(failed > 0 ? 1 : 0);
}

run();
