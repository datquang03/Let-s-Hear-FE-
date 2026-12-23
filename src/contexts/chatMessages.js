export const initialChat = { messages:[], bubbles:[], unseen:[], floor:0 };

export function matchesSend(message, account, pending) {
  return !!pending && message.sender?._id === account && message.clientId === pending.clientId;
}

export function shouldNotifyRoomMessage(message, account, open) {
  return !!message?._id && !message.deletedAt && !!message.sender?._id &&
    message.sender._id !== account && !open;
}

export function mergeChat(state, {messages, oldestSequence, live = false, now, account, open}) {
  const floor = Math.max(state.floor,oldestSequence ?? 0);
  const byId = new Map(state.messages.map(m=>[m._id,m]));
  const bubbles = [...state.bubbles];
  const unseen = [...state.unseen];
  for (const m of messages) {
    if (!m?._id || m.sequence < floor) continue;
    const prev = byId.get(m._id);
    if (prev && prev.revision >= m.revision) continue;
    byId.set(m._id,m);
    if (live && !prev && !m.deletedAt && !open) {
      bubbles.push({id:m._id,expires:now+5000});
      if (m.sender._id !== account) unseen.push(m._id);
    }
  }
  const sorted = [...byId.values()].filter(m=>m.sequence>=floor).sort((a,b)=>a.sequence-b.sequence).slice(-200);
  const active = new Set(sorted.filter(m=>!m.deletedAt).map(m=>m._id));
  return {
    messages:sorted,
    floor:sorted.length===200 ? sorted[0].sequence : floor,
    bubbles:bubbles.filter(b=>active.has(b.id) && b.expires>now).slice(-3),
    unseen:unseen.filter(id=>active.has(id))
  };
}

export function chatReducer(state,action) {
  if (action.type==="open") return {...state,unseen:[],bubbles:[]};
  if (action.type==="expire") return {...state,bubbles:state.bubbles.filter(b=>b.expires>action.now)};
  return mergeChat(state,action);
}

export const nameOf=m=>m.sender.username || "Thành viên";
export const preview=m=>m && !m.deletedAt ? nameOf(m)+" · "+m.text : "Tin nhắn không còn khả dụng";
