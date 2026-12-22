import test from "node:test";
import assert from "node:assert/strict";
import { nextItem, parseInvite, roomPosition } from "./roomClock.js";

const anchor = "2026-12-22T10:00:00Z";
const now = Date.parse(anchor) + 7000;
const room = { anchor, position: 42, playing: true, offset: -2000 };
test("playing includes server offset", () => assert.equal(roomPosition(room, 120, now), 47));
test("paused ignores elapsed time", () => assert.equal(roomPosition({ ...room, playing:false }, 120, now), 42));
test("clamps to media duration", () => assert.equal(roomPosition(room, 45, now), 45));
test("future anchor never rewinds", () => assert.equal(roomPosition(room, NaN, now - 8000), 42));

test("invitations preserve the two private fields exactly", () => {
  const id = "0123456789abcdef01234567";
  const token = "Ab_-".repeat(8);
  assert.deepEqual(parseInvite("  "+id+" "+token+" "),[id,token]);
  assert.equal(parseInvite(id+" "+token+" extra"),null);
  assert.equal(parseInvite(id+" "+token.slice(1)),null);
  assert.equal(parseInvite(id+" "+token.replace("_","/")),null);
});
test("next winner skips current, respects vote ties and preserves server order", () => {
  const queue = [5,0,2,2].map((n,i)=>({_id:i,votes:Array(n)}));
  assert.equal(nextItem(queue)._id,2);
  assert.deepEqual(queue.map(t=>t._id),[0,1,2,3]);
  assert.equal(nextItem(queue.slice(0,1)),null);
});
