import {test} from "node:test";
import assert from "node:assert/strict";
import { appendActivity, roomChanges, remoteReaction, reactionBudget } from "./partyEvents.js";

test("ignore sender echo, preserve identical reactions from another member",()=>{
  const event={user:"A",emoji:"🔥"};
  assert.equal(remoteReaction(event,"A"),false);
  assert.equal(remoteReaction(event,"B"),true);
  assert.equal(remoteReaction(event,"B"),true);
  assert.equal(remoteReaction(null,"B"),false);
});

test("group adjacent reactions by member and retain four activities",()=>{
  let list=[];
  for(let i=0;i<20;i++) list=appendActivity(list,{user:"A",emoji:"🔥",time:i});
  assert.equal(list.length,1);
  assert.equal(list[0].count,20);
  list=appendActivity(list,{user:"B",emoji:"🔥",time:30});
  assert.equal(list.length,2);
  for(let i=0;i<6;i++) list=appendActivity(list,{user:"A",action:"vote",time:100+i});
  assert.equal(list.length,4);
});

test("initial snapshots and polling are silent; changes use queue identities",()=>{
  const current={_id:"1",song:"x",votes:[]};
  const next={_id:"2",song:"x",votes:[]};
  const before={_id:"r",version:1,members:["A","B"],queue:[current,next]};
  const after={...before,version:2,members:["A","C"],queue:[{...next,votes:["C"]},{_id:"3",votes:[],addedBy:"A"}]};
  assert.deepEqual(roomChanges(null,before),[]);
  assert.deepEqual(roomChanges(before,before),[]);
  assert.deepEqual(roomChanges(before,after).map(x=>x.user),["C","B","C","A",undefined]);
  assert.deepEqual(roomChanges(after,before),[]);
});

test("allow bursts and reserve capacity for playback every minute",()=>{
  const allow = reactionBudget();
  for(let i=0;i<60;i++) assert.equal(allow(10+i),true);
  assert.equal(allow(59999),false);
  assert.equal(allow(60000),true);
});
