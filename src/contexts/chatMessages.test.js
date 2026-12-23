import test from "node:test";
import assert from "node:assert/strict";
import {chatReducer,initialChat,matchesSend,mergeChat,shouldNotifyRoomMessage} from "./chatMessages.js";

function message(sequence) {
  return {_id:String(sequence),sequence,revision:sequence,sender:{_id:"listener"},clientId:"client-"+sequence};
}
const live={account:"host",now:20,live:true};
test("socket and HTTP duplicates, out of order history and deleted replies",()=>{
  const m=message(9);
  let state=mergeChat(initialChat,{...live,messages:[m,m]});
  state=mergeChat(state,{messages:[message(3),m],now:30});
  assert.deepEqual(state.messages.map(x=>x.sequence),[3,9]);
  assert.deepEqual(state.unseen,["9"]);
  assert.equal(state.bubbles.length,1);
  state=mergeChat(state,{messages:[{...m,revision:12,deletedAt:"now"},m],now:31});
  assert.equal(state.messages[1].revision,12);
  assert.equal(state.unseen.length+state.bubbles.length,0);
});
test("bounded live bubbles expire and self sends do not count as unread",()=>{
  const messages=[1,2,3,4].map(message);
  const state=mergeChat(initialChat,{...live,messages,account:"listener"});
  assert.equal(state.bubbles.length,3);
  assert.equal(state.unseen.length,0);
  assert.equal(chatReducer(state,{type:"expire",now:5020}).bubbles.length,0);
  assert.equal(mergeChat(initialChat,{...live,messages,open:true}).bubbles.length,0);
  assert.equal(matchesSend(messages[0],"listener",{clientId:"client-1"}),true);
  assert.equal(matchesSend(messages[0],"host",{clientId:"client-1"}),false);
});
test("room message notifications only sound for incoming messages while chat is closed",()=>{
  const incoming=message(5);
  assert.equal(shouldNotifyRoomMessage(incoming,"host",false),true);
  assert.equal(shouldNotifyRoomMessage(incoming,"listener",false),false);
  assert.equal(shouldNotifyRoomMessage(incoming,"host",true),false);
  assert.equal(shouldNotifyRoomMessage({...incoming,deletedAt:"now"},"host",false),false);
  assert.equal(shouldNotifyRoomMessage({...incoming,sender:null},"host",false),false);
});
test("retention floor rejects late pages, even with nonconsecutive sequences",()=>{
  const messages=Array.from({length:220},(_,i)=>message(i*3));
  const state=mergeChat(initialChat,{messages,now:0});
  assert.equal(state.messages.length,200);
  assert.equal(state.floor,60);
  const trimmed=mergeChat(state,{messages:[],oldestSequence:90,now:1});
  assert.equal(mergeChat(trimmed,{...live,messages:[message(66)]}).messages[0].sequence,90);
});
