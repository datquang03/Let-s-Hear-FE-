export function opinion(track,question=""){
  const tags=[track?.title,track?.genre,track?.moods,track?.album].join(" ").toLowerCase();
  if(/piano/i.test(question)&&/phonk/i.test(question)) return "Piano để thư giãn, phonk để đổi nhịp. Mở bình chọn nhé?";
  if(!track) return "Chọn bài mở màn bằng dấu + ở hàng đợi nhé!";
  if(/christmas|noël|noel|giáng sinh/.test(tags)) return "Có ai chuẩn bị cây thông chưa vậy?";
  if(/piano|acoustic/.test(tags)) return "Gu của tui là piano bên cửa sổ một chiều mưa.";
  if(/phonk|edm/.test(tags)) return "Bass thế này chắc loa tui phải tập gym rồi!";
  if(/rock/.test(tags)) return "Rock mà nghe live chắc đã lắm!";
  if(track.bpm>125) return track.bpm+" BPM, tới giờ nhún nhảy rồi!";
  const artist=track.artistDetails?.name||track.artist;
  return artist?"Gu retro của tui muốn thêm một bài của "+artist+" nữa.":"Bài tiếp theo để cả phòng cùng bình chọn nha!";
}

export function rayController(emit){
  let timer,thinking,until=0,priority=0,clicks=[],lastAuto=-Infinity;
  function respond(emotion,message="",level=1,duration=2600){
    const now=performance.now();
    if(now<until && level<priority) return;
    clearTimeout(timer);clearTimeout(thinking);
    priority=level;until=now+duration;
    emit({emotion,message});
    timer=setTimeout(()=>{priority=0;emit(null);},duration);
  }
  return {
    respond,
    comment(message){
      const now=performance.now();
      if(now-lastAuto<60000 || now<until) return;
      lastAuto=now;
      respond("TALKING",message,1,4200);
    },
    ask(answer){
      respond("THINKING","Để tui nghĩ…",4,650);
      thinking=setTimeout(()=>respond("TALKING",answer,4,5000),500);
    },
    touch(part){
      const now=performance.now();
      clicks=clicks.filter(t=>now-t<2400);
      clicks.push(now);
      if(clicks.length>=5) respond("ANNOYED","Từ từ thôi, anten của tui chóng mặt rồi!",4);
      else if(part==="antenna") respond("SURPRISED","Bắt được sóng rồi!",4);
      else if(part==="speaker") respond("EXCITED","Bùm, bùm!",4);
      else respond("HAPPY","Ơ, chào bạn nha!",4);
    },
    dispose(){clearTimeout(timer);clearTimeout(thinking);}
  };
}

const moods=new Set(["IDLE","VIBING","HAPPY","EXCITED","SURPRISED","THINKING","TALKING","ANNOYED","SLEEPY","CELEBRATING"]);
export function validRay(data){
  return typeof data?.eventId==="string" && !!data.eventId.trim() && data.eventId.length<=100 &&
    typeof data.message==="string" && !!data.message.trim() && data.message.length<=350 &&
    moods.has(data.emotion) && ["talk","wave","nod","celebrate"].includes(data.animation) &&
    [null,"❤️","🔥","👏","🎵","😂","👍"].includes(data.reaction) &&
    Number.isInteger(data.displayDurationMs) && data.displayDurationMs>=1500 && data.displayDurationMs<=10000;
}

export const isRayQuestion = text => /^@RAY\s+\S/i.test(text.trim());

export function rayInbox(roomId, show, signal) {
  const seen = new Map();
  const queue = [];
  let timer;
  function next() {
    const item = queue.shift();
    timer = undefined;
    if (!item || signal.aborted) return;
    show(item);
    timer = setTimeout(next, item.displayDurationMs);
  }
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    queue.length = 0;
    seen.clear();
  }, {once:true});
  return item => {
    if (signal.aborted || item?.roomId !== roomId || !validRay(item)) return false;
    const now = Date.now();
    for (const [id, until] of seen) if (until <= now) seen.delete(id);
    if (!seen.has(item.eventId)) {
      seen.set(item.eventId, now + 300000);
      queue.push(item);
      if (timer === undefined) next();
    }
    return true;
  };
}
