import {createContext} from "react";
export const RoomSocial=createContext({});

export function latestPresence(previous,next) {
  return !previous || next.revision>previous.revision ||
    (next.revision===previous.revision && next.serverTime>previous.serverTime);
}

export function reactionWindow(){
  const seen=new Map(), groups=new Map();
  let item, lastCombo=-Infinity;
  return (r,queueItemId,now)=>{
    if(!r.eventId || r.queueItemId!==queueItemId || Math.abs(now-r.serverTime)>5000 || seen.has(r.eventId)) return null;
    for(const [id,at] of seen) if(now-at>10000) seen.delete(id);
    seen.set(r.eventId,now);
    if(item!==queueItemId) {groups.clear();item=queueItemId;lastCombo=-Infinity;}
    const group=groups.get(r.emoji)??new Map();
    groups.set(r.emoji,group);
    group.set(r.user,Math.max(group.get(r.user)||0,r.serverTime));
    for(const [id,at] of group) if(now-at>5000) group.delete(id);
    if(group.size>=3 && now-lastCombo>=5000) {
      lastCombo=now;
      return group.size;
    }
    return 0;
  };
}

export const pollPrefix="📊 Bình chọn · ";
export function readPoll(text,options){
  if(!text.startsWith(pollPrefix)) return null;
  const [title,...lines]=text.slice(pollPrefix.length).split("\n");
  if(!title.trim() || lines.length<2 || lines.length>4) return null;
  const choices=lines.map(line=>{
    const emoji=options.find(e=>line.startsWith(e+" "));
    return {emoji,label:line.slice((emoji?.length||0)+1).trim()};
  });
  if(choices.some(c=>!c.emoji||!c.label)||new Set(choices.map(c=>c.emoji)).size!==choices.length) return null;
  return {title,choices};
}
