import test from "node:test";
import assert from "node:assert/strict";
import {moveQueueItem} from "./queueOrder.js";

const queue=[
  {_id:"current"},
  {_id:"a1",albumBatchId:"album-a"},
  {_id:"a2",albumBatchId:"album-a"},
  {_id:"single"},
  {_id:"b1",albumBatchId:"album-b"},
  {_id:"b2",albumBatchId:"album-b"}
];

test("moves queued items while keeping the current track pinned",()=>{
  const result=moveQueueItem(queue,"single","current");
  assert.deepEqual(result.map(item=>item._id),["current","single","a1","a2","b1","b2"]);
  assert.equal(queue[0]._id,"current");
});

test("allows interleaving albums and rearranging tracks within a batch",()=>{
  const result=moveQueueItem(queue,"b1","a1");
  assert.deepEqual(result.map(item=>item._id),["current","b1","a1","a2","single","b2"]);
  assert.equal(moveQueueItem(queue,"a2","a1")[1]._id,"a2");
  assert.equal(moveQueueItem(queue,"b2","b1")[4]._id,"b2");
});

test("returns null for no-op or missing queue items",()=>{
  assert.equal(moveQueueItem(queue,"single","single"),null);
  assert.equal(moveQueueItem(queue,"missing","current"),null);
});
