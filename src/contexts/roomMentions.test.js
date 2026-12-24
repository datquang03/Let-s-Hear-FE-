import {mergeChat,initialChat} from "./chatMessages.js";
import test from "node:test";
import assert from "node:assert/strict";
import {roomMentions} from "./roomMentions.js";

const members=["Đức Anh","Đức","RAY","Minh","An","Bình"].map((username,userId)=>({username,userId}));
test("room mentions preserve UTF-16 offsets, accents and exact usernames",()=>{
  const text="  🎸 @Đức Anh nghe nhé! @{Đức Anh} ".trim();
  assert.deepEqual(roomMentions(text,members,1),{mentions:[
    {userId:0,start:3,end:11},{userId:0,start:22,end:32}
  ],overLimit:false});
});
test("emails, RAY and partial names do not tag people",()=>{
  assert.deepEqual(roomMentions("@RAY a@An @MinhAnh @an @An.com",members).mentions,[]);
  assert.equal(roomMentions("@{RAY} @An @Đức @Bình @Minh @Đức Anh",members).overLimit,true);
  assert.equal(roomMentions("@An ".repeat(101),members).overLimit,true);
});

test("mentions count once per unseen message and disappear on deletion",()=>{
  const message={_id:"m",sequence:1,sender:{_id:"other"},revision:1,mentions:[{userId:"me"},{userId:"me"}]};
  const merge=(state,messages)=>mergeChat(state,{messages,live:true,now:1,account:"me",open:false});
  const state=merge(initialChat,[message,message]);
  assert.deepEqual(state.unseen,["m"]);
  const cleared=merge(state,[{_id:"m",sequence:1,revision:2,deletedAt:"now",text:""}]);
  assert.deepEqual(cleared.unseen,[]);
  assert.equal(cleared.messages[0].mentions,undefined);
});
