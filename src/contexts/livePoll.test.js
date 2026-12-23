import test from "node:test";
import assert from "node:assert/strict";
import {validPoll,mergePoll} from "./livePoll.js";

const base={pollId:"one",revision:1,endsAt:new Date(30000).toISOString(),serverTime:10000,status:"OPEN"};
test("validate trimmed UTF-16 lengths, duration and NFC case-insensitive options",()=>{
  assert.ok(validPoll("🎵".repeat(100),["a","b"],15));
  assert.ok(!validPoll("🎵".repeat(101),["a","b"],60));
  assert.ok(!validPoll("?",[" É","e\u0301"],30));
  assert.ok(!validPoll("?",["a","b"],61));
});
test("socket ahead of private vote response keeps newer counts and restores personal vote",()=>{
  const broadcast=mergePoll(null,{data:{...base,revision:5},now:400});
  const mine=mergePoll(broadcast,{data:{...base,revision:4,myOptionId:"2"},now:600,order:3});
  assert.equal(mine.myOptionId,"2");
  assert.equal(mine.revision,5);
  assert.equal(mine.deadline,20400);
  assert.equal(mergePoll(mine,{data:base,order:1,now:800}),mine);
  const closed=mergePoll(mine,{data:{...base,revision:6,status:"CLOSED"},now:1000});
  assert.equal(closed.myOptionId,"2");
  const next=mergePoll(closed,{data:{...base,pollId:"two",revision:7},now:1100});
  assert.equal(next.myOptionId,null);
  assert.equal(mergePoll(next,{data:base,order:4,now:1200}),next);
});
