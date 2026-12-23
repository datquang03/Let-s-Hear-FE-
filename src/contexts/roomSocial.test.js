import test from "node:test";
import assert from "node:assert/strict";
import {latestPresence,reactionWindow,readPoll,pollPrefix} from "./roomSocial.js";

test("presence accepts renewed leases but ignores stale snapshots",()=>{
  const prev={revision:9,serverTime:20};
  assert.equal(latestPresence(prev,{revision:9,serverTime:21}),true);
  assert.equal(latestPresence(prev,{revision:8,serverTime:22}),false);
  assert.equal(latestPresence(prev,prev),false);
});
test("combos use unique users, current queue entry, time and event identity",()=>{
  const accept=reactionWindow();
  const tap=(eventId,user,queueItemId="q",now=10000)=>accept({eventId,user,queueItemId,serverTime:9900,emoji:"🔥"},"q",now);
  assert.equal(tap("1","a"),0);
  assert.equal(tap("2","a"),0);
  assert.equal(tap("2","b"),null);
  assert.equal(tap("3","b"),0);
  assert.equal(tap("4","c","old"),null);
  assert.equal(tap("5","c"),3);
  assert.equal(tap("6","d"),0);
  assert.equal(tap("7","e","q",16000),null);
});
test("poll text must use distinct allowed chat reactions",()=>{
  const parse=text=>readPoll(pollPrefix+text,["🔥","👍"]);
  assert.equal(parse("Chọn?\n🔥 A\n👍 B").choices.length,2);
  assert.equal(parse("Chọn?\n🔥 A\n🔥 B"),null);
  assert.equal(parse("Chọn?\n🔥 A\n👋 B"),null);
});
