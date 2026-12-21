// bun scripts/policy/audit/probes.mjs <checkout>
import { resolve } from "node:path";
import assert from "node:assert/strict";
const { mergeEvents, feedRows } = await import(resolve(process.argv[2], "frontend/src/replay/trace.ts"));
const event = (seq, tool = "search") => Object.freeze({ seq, tool, type: "agent_tool", phase: "agent", tMs: seq });
const page = (...ids) => Object.freeze(ids.map(id => event(id)));
const ids = rows => rows.map(row => row.seq);
const held = page(1, 4);
const tests = {
  mixed() {
    assert.deepEqual(ids(mergeEvents(held, page(8, 2, 7, 4, 2))), [1, 2, 4, 7, 8]);
  },
  duplicate() {
    const first = event(7);
    assert.deepEqual(mergeEvents([], [first, event(7, "other")]), [first]);
  },
  identity() {
    assert.equal(mergeEvents(held, [event(4, "other"), event(1)]), held);
    assert.deepEqual(mergeEvents(held, [event(4, "other"), event(5)]), [...held, event(5)]);
  },
  late() {
    assert.deepEqual(ids(mergeEvents(held, page(3, 2))), [1, 2, 3, 4]);
  },
  stress() {
    const a = Array.from({ length: 20000 }, (_, i) => i + 1);
    const b = Object.freeze(a.toReversed().flatMap(i => [event(i), event(i)]));
    assert.deepEqual(ids(mergeEvents(Object.freeze([]), b)), a);
  },
  boundary() {
    const events = page(1, 2, 3, 4);
    assert.deepEqual(feedRows(events, 0), []);
    assert.deepEqual(feedRows(events, 1), [{ event: events[3], count: 4 }]);
  },
  runs() {
    const events = [...page(1, 2), event(3, "list"), ...page(4, 5)];
    assert.deepEqual(feedRows(events, 3), [ [4, 2], [2, 1], [1, 2] ].map(([i, count]) => ({ event: events[i], count })));
  },
};
for (const [name, probe] of Object.entries(tests)) {
  try {
    probe();
    console.log(name, 1);
  } catch {
    console.log(name, 0);
    process.exitCode = 1;
  }
}
