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
  function respond(emotion,message="",level=1,duration=2600){
    if(message===null) return;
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
