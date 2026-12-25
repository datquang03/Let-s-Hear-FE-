export function opinion(track,question=""){
  const q=question.replace(/^\s*@ray\s+/i,"").toLowerCase().normalize("NFD")
    .replace(/\p{M}/gu,"").replaceAll("đ","d").trim();
  if(!track && /\b(tuong tu|giong bai nay|similar)\b/.test(q)) return "Chưa có bài nào để so sánh. Thêm một bài vào hàng đợi trước nhé!";
  if(/\b(buon|sad|tam trang|co don)\b/.test(q))
    return "Muốn nghe gì đó dịu một chút thì thử piano hoặc acoustic nhé. Nếu muốn đổi tâm trạng, thử indie pop nhẹ nhàng. Bạn có thể tìm trong mục + ở hàng đợi.";
  if(/\b(nghe gi|goi y|tuong tu|recommend)\b/.test(q))
    return "Thử lo-fi để thư giãn, indie pop để đổi gió hoặc funk nếu cả phòng muốn nhún nhảy nhé!";
  if(/^(hi|hello|hey|yo|xin chao|chao|e|alo)(\b|$)/.test(q))
    return "Chào bạn 👋 RAY đây! Bạn muốn biết ai hát bài này hay cần gợi ý nhạc theo tâm trạng?";
  if(/\b(ai hat|cua ai|ca si|nghe si|bai gi|ten bai|who sings)\b/.test(q)){
    const name=track?.artistDetails?.name || track?.artist?.name || (typeof track?.artist==="string"?track.artist:"");
    return track?.title ? "Đang nghe "+track.title+(name?" — "+name:"")+"." : "Chưa có bài đang phát. Thêm một bài ở hàng đợi nhé!";
  }
  if(/^(?:ray )?oi[.!?]*$/.test(q)) return "Alo alo, tổng đài anten vàng nghe rõ!";
  if(/\b(biet nhay|nhay di)\b/.test(q)) return "Chân dài ba centimet mà tui nhảy được hẳn 20 điệu nha!";
  if(/\b(gu nhac|gu cua)\b/.test(q)) return "Mỗi người một gu. Tui làm DJ chứ đâu làm giám khảo!";
  if(/\b(dep trai|xinh gai|nhan sac)\b/.test(q)) return "Radio chuyên phân tích âm nhạc, không có chứng chỉ chấm nhan sắc nha =)))";
  if(/\b(biet yeu|yeu ai|co nguoi yeu)\b/.test(q)) return "Tui là radio, chuyên bắt sóng FM chứ không bắt sóng tình yêu nha.";
  if(/\b(ai co gu nhac|gu nhac hay nhat)\b/.test(q)) return "Gu nhạc mỗi người mỗi kiểu. Tui làm DJ chứ không làm giám khảo cuộc thi hơn thua nha.";
  if(/\b(an duoc|co an|an gi)\b/.test(q)) return "Tui ăn điện, uống Wi-Fi, tráng miệng bằng metadata.";
  if(/\b(bao nhieu tuoi|may tuoi|tuoi gi)\b/.test(q)) return "Tính theo tuổi radio hay số lần backend restart zậy ní?";
  if(/\b(dang lam gi|lam gi do)\b/.test(q)) return "Đang giả vờ bận để trông chuyên nghiệp.";
  if(/\b(giau khong|co giau|tai san)\b/.test(q)) return "Tài sản gồm một cái anten, hai cái chân và kho nhạc. Độ ngầu thì vô giá.";
  if(/\b(so gi|co so)\b/.test(q)) return "Sợ nhất backend báo lỗi ngay lúc tui đang flex trí thông minh.";
  if(/\b(hat di|biet hat|ca di)\b/.test(q)) return "Tui có loa chứ không có bằng thanh nhạc. Chọn bài trong kho cho an toàn nha =)))";
  if(/\b(ngu chua|di ngu)\b/.test(q)) return "CPU đang nghỉ nhẹ, anten vẫn trực tổng đài nha.";
  if(/\b(sao (ray|may) lag|lag vay)\b/.test(q)) return "CPU đang chạy bằng niềm tin với mấy con ốc vít. Đợi tui kiểm tra kết nối cái!";
  if(/\b(ngu qua|ray ngu)\b/.test(q)) return "CPU xin ghi nhận feedback và giả vờ không nghe thấy =)))";
  if(/\b(nhac nay|bai nay)\b.*\b(do qua|hay khong)\b/.test(q))
    return /\b(do qua)\b/.test(q)?"Có vẻ bài này chưa đúng tần số của bạn rồi. Gu mỗi người mỗi khác, thử đổi mood xem?":"Gu mỗi người mỗi khác. Tui có thể dựa vào metadata bài đang phát để nói về vibe, chứ không chấm hay/dở tuyệt đối nha.";
  if(/piano/i.test(question)&&/phonk/i.test(question)) return "Piano để thư giãn, phonk để đổi nhịp. Mở bình chọn nhé?";
  if(/\b(nghe gi|goi y|tuong tu|recommend|chill|piano|phonk)\b/.test(q))
    return "Tui chưa tra được bài cụ thể từ kho nhạc ở chế độ này. Thử tìm trong mục + nhé; tui không tự ý phát nhạc đâu.";
  if(question && !/\b(nhac|bai|piano|phonk|hay khong|the nao|vibe)\b/.test(q))
    return "Tui chưa bắt đúng sóng câu này. Bạn thử hỏi cách khác nhé!";
  const tags=[track?.title,track?.genre,track?.moods,track?.album].join(" ").toLowerCase();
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
  let timer,thinking,until=0,priority=0,clicks=[],cooldown=0,lastAuto=-Infinity;
  let transition;
  function respond(emotion,message="",level=1,duration=2600,act=null){
    if(message===null) return;
    const now=performance.now();
    if(now<until && level<priority) return;
    clearTimeout(timer);clearTimeout(thinking);
    clearTimeout(transition);
    const motionMs=act ? act.durationMs-act.elapsed : 0;
    const total=Math.max(duration,motionMs);
    priority=level;until=now+total;
    if(act){
      emit({emotion:act.emotion,message,act});
      if(duration!==motionMs && duration) transition=setTimeout(()=>{
        emit(duration>motionMs ? {emotion,message} : {emotion:act.emotion,message:"",act});
      },Math.min(duration,motionMs));
    }else emit({emotion,message});
    timer=setTimeout(()=>{priority=0;emit(null);},total);
  }
  return {
    respond,
    comment(message){
      if(!message) return;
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
      if(now<cooldown) return;
      clicks=clicks.filter(t=>now-t<2400);
      clicks.push(now);
      if(clicks.length>=5) cooldown=now+3500;
      if(clicks.length>=5) respond("ANNOYED","Từ từ thôi, anten của tui chóng mặt rồi!",4);
      else if(part==="antenna") respond("SURPRISED","Bắt được sóng rồi!",4);
      else if(part==="speaker") respond("EXCITED","Bùm, bùm!",4);
      else respond("HAPPY","Ơ, chào bạn nha!",4);
    },
    dispose(){clearTimeout(timer);clearTimeout(transition);clearTimeout(thinking);}
  };
}

const moods=new Set(["IDLE","VIBING","HAPPY","EXCITED","SURPRISED","THINKING","TALKING","ANNOYED","SLEEPY","CELEBRATING",
  "SLEEPING","CHILL","SINGING","DANCING","PLAYFUL","EMBARRASSED","LAUGHING","CONFUSED","DIZZY","MUSIC_REQUEST","PROUD"]);
const performances={
  sing:[10000,"SINGING"],dance:[8000,"DANCING"],rap:[10000,"SINGING"],jump:[1800,"EXCITED"],
  spin:[2500,"PLAYFUL"],laugh:[3200,"LAUGHING"],wave:[2500,"HAPPY"],blush:[3500,"EMBARRASSED"],
  dizzy:[3000,"DIZZY"],heart:[4000,"SMILING"],sleep:[8000,"SLEEPING"],celebrate:[4500,"CELEBRATING"]
};
function readAct(p){
  if(typeof p?.type!=="string" || !Object.hasOwn(performances,p.type) ||
    (p.animation!=null && p.animation!==p.type) || (p.prop!=null && p.prop!=="microphone")) return null;
  const [defaultMs,face]=performances[p.type];
  const durationMs=p.durationMs??defaultMs;
  if(!Number.isInteger(durationMs) || durationMs<=0 || durationMs>10000) return null;
  return {type:p.type,durationMs,emotion:moods.has(p.emotion)?p.emotion:face,
    mic:["sing","rap"].includes(p.type) && p.prop==="microphone",syncToBeat:p.syncToBeat===true,
    intensity:Number.isFinite(p.intensity)?Math.max(0,Math.min(1,p.intensity)):1};
}
export function validRay(data){
  return typeof data?.eventId==="string" && !!data.eventId.trim() && data.eventId.length<=100 &&
    typeof data.message==="string" && !!data.message.trim() && data.message.length<=350 &&
    moods.has(data.emotion) && ["talk","wave","nod","celebrate"].includes(data.animation) &&
    [null,"❤️","🔥","👏","🎵","😂","👍"].includes(data.reaction??null) &&
    Number.isInteger(data.displayDurationMs) && data.displayDurationMs>=1500 && data.displayDurationMs<=10000;
}

export const isRayQuestion = text => /^@RAY\s+\S/i.test(text.trim());

const queueFailures=new Map([
  ["host-only","Chỉ chủ phòng mới có thể yêu cầu RAY thêm bài."],
  ["no-card","RAY chưa tìm được bài phù hợp để thêm."],
  ["full-or-duplicate","Hàng đợi đã đầy hoặc đã có bài này."]
]);

// Only the asker's HTTP response produces a private notice. ADD comes via room:changed.
export async function askSavedRay(ask,roomId,messageId,options){
  const payload=await ask(messageId,options);
  if(payload?.roomId!==roomId || (payload.messageId!=null && payload.messageId!==messageId) || !validRay(payload)) return null;
  const action=payload.queueAction;
  let notice=null;
  if(action?.added===false){
    const message=typeof action.message==="string"?action.message.trim():"";
    notice=message && message.length<=350 ? message :
      queueFailures.get(action.reason) ?? "RAY chưa thể thêm bài vào hàng đợi.";
  }
  return {payload,notice};
}

const seen=new Map();
export function rayInbox(roomId, show, signal, account="", clockOffset=()=>0) {
  const queue = [];
  let timer;
  function next() {
    timer = undefined;
    while(queue.length && !signal.aborted){
      const {item,start,action}=queue.shift();
      const elapsed=start==null?0:Math.max(0,Date.now()-start);
      const displayDurationMs=Math.max(0,item.displayDurationMs-elapsed);
      const act=action && elapsed<action.durationMs ? {...action,elapsed,start:start??Date.now()} : null;
      if(!displayDurationMs && !act) continue;
      // Keep server actions out of the renderer regardless of delivery channel.
      const {eventId,roomId,messageId,message,emotion,animation,reaction,cards,pose}=item;
      show({eventId,roomId,messageId,message,emotion,animation,reaction,cards,pose,displayDurationMs,act});
      if(displayDurationMs){
        timer=setTimeout(next,displayDurationMs);
        break;
      }
    }
  }
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    queue.length = 0;
  }, {once:true});
  return item => {
    if (signal.aborted || item?.roomId !== roomId || !validRay(item)) return false;
    const now = Date.now();
    for (const [id, until] of seen) if (until <= now) seen.delete(id);
    const key=JSON.stringify([account,roomId,item.eventId]);
    if(seen.has(key)) return true;
    let start=null;
    if(item.startedAt!=null){
      const started=Date.parse(item.startedAt);
      const roomNow=now+clockOffset();
      const server=item.serverTime==null?roomNow:Date.parse(item.serverTime);
      if(!Number.isFinite(started) || !Number.isFinite(server)) return false;
      start=now-Math.max(0,server-started,roomNow-started);
    }
    seen.set(key,now+300000);
    const action=readAct(item.performance) ?? (["wave","celebrate"].includes(item.animation)
      ? readAct({type:item.animation,durationMs:item.displayDurationMs,emotion:item.emotion}) : null);
    queue.push({item,start,action});
    if(timer===undefined) next();
    return true;
  };
}

const rayFailures=new Map([
  ["RAY_NOT_CONFIGURED","Máy chủ chưa bật RAY cho phòng này."],
  ["RAY_INVALID_RESPONSE","RAY chưa tạo được câu trả lời hợp lệ."],
  ["RAY_TIMEOUT","Anten chờ lâu quá. RAY đã hết thời gian trả lời."],
  ["RAY_TRACK_CHANGED","Bài hát đã thay đổi. Bạn có thể hỏi lại về bài đang phát."],
  ["RAY_INTERNAL","CPU của RAY vừa vấp lỗi máy chủ."]
]);

export function rayFailure(status,code){
  if(status===403) return "RAY không thể trả lời câu này.";
  if(status===404) return "Tin nhắn hoặc phòng không còn khả dụng.";
  if(status===429) return "Câu hỏi đã gửi hoặc đã đạt giới hạn. Hãy chờ một chút.";
  if(status===503 && rayFailures.has(code)) return rayFailures.get(code);
  if(status===503 && code==="RAY_UNEXPECTED_PAYLOAD") return "Dữ liệu trả lời của RAY không khớp với câu hỏi.";
  if(status===409) return "RAY gặp xung đột khi xử lý câu hỏi (HTTP 409).";
  if(status) return "Yêu cầu tới RAY gặp lỗi (HTTP "+status+").";
  return "Anten mất sóng rồi. Chưa kết nối được với RAY.";
}
