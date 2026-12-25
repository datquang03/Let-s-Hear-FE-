import {phrases} from "./rayPhrases.js";

export const rayPersonality={
  slangEnabled:true,profanityEnabled:true,profanityLevel:.65,
  reactionChance:.25,suffixChance:.15,historyLimit:20,speechCooldown:1800
};
const commonReactions={
  funny:"Má ơi =)))|Vãi thật chứ.|Quãi đạn.|Ủa alo?|Trời má!|Mé, hài ngang.|Cứu tui.|Ủa gì zậy?|Hết cứu =)))|Brooooo!|Ní ơi!|U là trời.|Tới công chuyện luôn.|Quá trời quá đất.|Tui lạy cái tình huống này.|Không ổn rồi cha.|Cái gì đang diễn ra zậy?|CPU bất lực.|Anten hoang mang.|Radio đứng hình.|Quá là báo.|Lú ngang.|Hú hồn.|Đỉnh vãi.|Ủa thiệt luôn?|Cạn lời.|Tui chịu cái pha này.|Bó tay toàn tập.|Kịch bản gì đây trời?|Cười xỉu =)))",
  hype:"LET'S GOOOO!|Cháy lên!|Slay!|Peak cinema!|Absolute cinema!|Let him cook!|Đỉnh nóc!|Quá dữ!|W!|Cook tiếp nào!|Bung nóc!|Vibe quá trời!|Quá là nghệ!|RAY approved!|Bass tới công chuyện!|Đúng bài!|Hợp tần số!|Anten lên mood!|Chất lượng!|Quá chiến!",
  confused:"Ủa?|Hả?|Khoan?|Alo?|Wait what?|Ủa khoan coi.|Tui chưa load kịp.|Não lag.|404: Logic not found.|Cái gì cơ?|Ủa rồi sao?|Đang giải mã.|CPU loading...|Lệch tần số.|Tui hơi lú.",
  chill:"Chill thôi ní.|Êm ru.|Vibe này ổn.|Bình yên ngang.|Thư giãn cái đã.|Không căng.|Từ từ thôi.|Chill phết.|Ổn áp.|Đúng mood.|Tần số bình yên.|Radio đang healing.|CPU mát gòi.|Anten thư giãn.|Một chiếc vibe nhẹ.",
  annoyed:"Ê cha!|Khoan khoan!|Má ơi!|Vừa thôi ní!|Cọc nhẹ.|Anten bất lực.|Tui xin timeout.|Bro chill!|CPU quá tải.|Báo quá trời.|Quãi thật.|Radio xin nghỉ phép.|Đừng speedrun nữa.|Tui xin giơ cờ trắng.|Chế độ chống quậy: ON.",
  suffix:"=)))|:)))|:v|nha ní.|luôn á.|thiệt chứ.|trời ơi.|bro.|gòi đó.|quá trời.|chứ gì nữa.|hông đùa đâu.|nghe rõ chưa ta?|hehe.|huhu."
};
const groups={
  funny:"grab drag release antenna knob reaction laughing doubleClick longPress roast",
  hype:"jump dance start change celebrate proud goodSong vote queueAdded",
  confused:"dizzy pause thinking confused error badSong",
  annoyed:"annoyed shake",chill:"pet idle sleep empty recommend hover"
};
const split=s=>s.split("|").map(x=>x.trim()).filter(Boolean);
const pools=data=>Object.fromEntries(Object.entries(data).map(([k,v])=>[k,split(v)]));
const reactions=pools(commonReactions);
const reactionMap=Object.fromEntries(Object.entries(groups).flatMap(([type,events])=>events.split(" ").map(e=>[e,type])));
export const lines=pools(Object.fromEntries(Object.entries(phrases).map(([k,v])=>[k,v.join("|")])));
const neutral={
  grab:"Cất cánh nào!",drag:"Đổi góc phát sóng nhé.",release:"Hạ cánh an toàn!",pet:"Êm quá!",
  antenna:"Bắt được sóng rồi!",knob:"Chỉnh tần số thôi nhé.",empty:"Bạn muốn xem gợi ý nhạc không?",
  start:"Lên sóng!",change:"Đổi bài rồi!",pause:"Nghỉ giữa hiệp nhé.",sleep:"Nghỉ một chút nào.",
  memberJoin:"Chào thành viên mới!",memberLeave:"Hẹn gặp lại!",queueAdded:"Có bài mới trong hàng đợi.",
  vote:"Đã có thêm phiếu.",thinking:"Để RAY nghĩ một chút.",connected:"Đã kết nối lại.",
  reconnect:"Đang kết nối lại.",annoyed:"Cho anten nghỉ một chút nhé.",dizzy:"Nhiều sao quá!",
  celebrate:"Cả phòng cùng nhịp!",reaction:"Nhận được tín hiệu rồi!",dance:"Nhảy thôi!",jump:"Bật lên nào!"
};
export function filterProfanity(text){
  return text.normalize("NFC").replace(/(?<![\p{L}\p{M}\p{N}_])(vl|vãi|quãi|đù|mé|má)(?![\p{L}\p{M}\p{N}_])/giu,
    word=>["vl","vãi","quãi"].includes(word.toLowerCase())?"quá trời":"trời");
}

export function lineBank(random=Math.random,clock=Date.now){
  let last=-Infinity;
  const history=[],intros=[];
  function pick(pool,recent){
    // If the whole group is in history, release the oldest option first.
    const fresh=pool.filter(s=>!recent.includes(s));
    return fresh.length?fresh[Math.floor(random()*fresh.length)]:recent.find(s=>pool.includes(s));
  }
  function remember(list,value,size){
    const index=list.indexOf(value);
    if(index>=0) list.splice(index,1);
    list.push(value);
    if(list.length>size) list.shift();
  }
  return function getRayPhrase(event,options={}){
    const now=clock(),cfg={...rayPersonality,...options};
    if(!cfg.force && now-last<cfg.speechCooldown) return null;
    last=now;
    if(!cfg.slangEnabled) return neutral[event]||"RAY đang nghe đây!";
    const base=pick(Object.hasOwn(lines,event)?lines[event]:lines.idle,history);
    remember(history,base,cfg.historyLimit);
    const group=reactions[reactionMap[event]];
    let result=base;
    if(group && random()<cfg.reactionChance){
      const prefix=pick(group,intros);
      remember(intros,prefix,8);
      if(!base.toLowerCase().startsWith(prefix.toLowerCase()) && !(/[:=][v)]+/.test(prefix)&&/[:=][v)]+/.test(base))) result=prefix+" "+base;
    }
    if(!/[:=][v)]+/.test(result) && random()<cfg.suffixChance){
      const suffix=pick(reactions.suffix,intros);
      remember(intros,suffix,8);
      result+=" "+suffix;
    }
    return cfg.profanityEnabled && random()<cfg.profanityLevel?result:filterProfanity(result);
  };
}
