import test from "node:test";
import assert from "node:assert/strict";
import {opinion,rayController,validRay} from "./rayEngine.js";

test("RAY rejects malformed messages and privileged actions",()=>{
  const reply={eventId:"one",emotion:"HAPPY",message:"Chào!",animation:"wave",reaction:null,displayDurationMs:3000};
  assert.ok(validRay(reply));
  for(const invalid of [{animation:"NEXT"},{message:""},{displayDurationMs:-1},{reaction:"KICK"},{emotion:"DELETE"}])
    assert.equal(validRay({...reply,...invalid}),false);
});
test("rapid taps take priority over background reactions",()=>{
  const states=[];
  const controller=rayController(state=>states.push(state));
  try {
    controller.touch("antenna");
    assert.equal(states.at(-1).emotion,"SURPRISED");
    controller.touch("speaker");
    assert.equal(states.at(-1).emotion,"EXCITED");
    for(let i=0;i<3;i++) controller.touch("body");
    controller.respond("HAPPY");
    assert.equal(states.at(-1).emotion,"ANNOYED");
  } finally {controller.dispose();}
});
test("local opinions use available music metadata",()=>{
  assert.match(opinion({genre:"Piano"}),/piano/);
  assert.match(opinion(null),/hàng đợi/);
  assert.match(opinion(null,"@RAY Gợi ý bài tương tự"),/so sánh/);
  assert.match(opinion(null,"@RAY ê"),/Chào/);
  assert.match(opinion({},"Piano hay phonk?"),/bình chọn/);
});
test("local RAY handles its sample banter without fabricating music results",()=>{
  assert.match(opinion(null,"@RAY Tao đẹp trai không?"),/chấm nhan sắc/);
  assert.match(opinion(null,"@RAY RAY biết yêu không?"),/bắt sóng tình yêu/);
  assert.match(opinion(null,"@RAY Sao mày lag vậy?"),/kiểm tra kết nối/);
  assert.match(opinion(null,"@RAY Cho tao bài nhạc chill"),/chưa tra được bài cụ thể/);
  assert.match(opinion(null,"@RAY Mày ngu quá"),/giả vờ không nghe/);
});
