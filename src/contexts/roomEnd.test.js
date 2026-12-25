import test from "node:test";
import assert from "node:assert/strict";
import { markEnded, flushEnded } from "./roomEnd.js";

function fixture() {
  return { controller: new AbortController(), lock: true, current: {
    _id: "room", account: "host", host: "host", playing: true, anchor: "start",
    version: 3, queue: ["a","b","c"].map(_id => ({ _id }))
  } };
}

test("end during reorder advances once with the committed version", () => {
  const scope = fixture();
  const calls = [];
  const send = (id, path, body) => calls.push([id, path, body]);
  const [a,b,c] = scope.current.queue;
  markEnded(scope, scope.current);
  flushEnded(scope, send);
  assert.equal(calls.length, 0);
  scope.current = { ...scope.current, version: 4, queue: [a,c,b] };
  scope.lock = false;
  flushEnded(scope, send);
  flushEnded(scope, send);
  assert.deepEqual(calls, [["room", "/commands", { action: "NEXT", version: 4 }]]);
});

test("discard pending end after skip, seek, pause, transfer or disconnect", () => {
  for (const change of [{queue:[{_id:"b"}]}, {anchor:"seek"}, {playing:false},
    {host:"other"}, {_id:"different"} , null]) {
    const scope = fixture();
    markEnded(scope, scope.current);
    scope.current = change && { ...scope.current, ...change };
    scope.lock = false;
    flushEnded(scope, () => assert.fail("unexpected NEXT"));
  }
});
