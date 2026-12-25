import {submitOrder} from "../contexts/roomReorder.js";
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

test("only retry an old server rejection for a host moving one album in place", async () => {
  const room = {queue, host:"h", account:"h", version:3};
  const body = {action:"REORDER",version:3,itemIds:["a2","a1","single","b1","b2"]};
  const calls = [];
  const signal = new AbortController().signal;
  const failure = {response:{status:400,data:{message:"Dữ liệu không hợp lệ"}}};
  const send = async payload => {
    calls.push(payload);
    if (payload.action === "REORDER") throw failure;
    return true;
  };
  assert.equal(await submitOrder(send,room,body,signal),true);
  assert.deepEqual(calls[1],{action:"REORDER_ALBUM",version:3,albumBatchId:"album-a",itemIds:["a2","a1"]});
  await assert.rejects(submitOrder(send,{...room,account:"guest"},body,signal));
  await assert.rejects(submitOrder(send,room,{...body,itemIds:["single","a1","a2","b1","b2"]},signal));
  failure.response.status = 409;
  await assert.rejects(submitOrder(send,room,body,signal));
  assert.equal(calls.length,5);
});
