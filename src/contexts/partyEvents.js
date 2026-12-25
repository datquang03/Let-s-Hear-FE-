export const reactions = [
  ["❤️","Love","#ff7499","♥"], ["🔥","Fire","#ff9b52","✦"],
  ["👏","Clap","#ffce70","▪"], ["🎵","Music","#83cbea","♪"],
  ["😂","Laugh","#feda73","·"], ["👍","Like","#ffdb8b","★"]
];
export const lifetime = 2000;
export const maxEmoji = 40;
export const maxSparks = 80;

export function roomChanges(before, after) {
  if (!before || before._id !== after._id || before.version >= after.version) return [];
  const events = [];
  for (const user of after.members) if (!before.members.includes(user)) events.push({user, action:"đã tham gia"});
  for (const user of before.members) if (!after.members.includes(user)) events.push({user, action:"đã rời phòng"});
  const previous = new Map(before.queue.map(item=>[item._id,item]));
  for (const item of after.queue) {
    const old = previous.get(item._id);
    if (!old) events.push({user:item.addedBy, action:"đã thêm một bài"});
    else for (const user of item.votes) {
      if (!old.votes.includes(user)) events.push({user, action:"đã bình chọn"});
    }
  }
  if (before.queue.length && after.queue[0] && before.queue[0]._id !== after.queue[0]._id)
    events.push({action:"Đã chuyển bài hát"});
  if(before.host!==after.host) events.push({user:after.host,action:"đã nhận quyền chủ phòng"});
  if(before.playing!==after.playing) events.push({action:after.playing?"Đã tiếp tục phát":"Đã tạm dừng"});
  if(before.queue.length===after.queue.length && after.queue[0]?._id===before.queue[0]?._id &&
    after.queue.every(item=>previous.has(item._id)) && after.queue.some((item,i)=>item._id!==before.queue[i]._id))
    events.push({action:"Đã sắp xếp lại hàng đợi"});
  return events;
}

export function appendActivity(list, event) {
  const first = list[0];
  if (event.emoji && first?.emoji && first.user === event.user && event.time-first.time < 4000)
    return [{...event, id:first.id, count:(first.count || 1)+1}, ...list.slice(1)];
  return [event, ...list.slice(0,3)];
}

// The server echoes only user and emoji, without an event ID.
export function remoteReaction(reaction, account) {
  return !!reaction?.user && reaction.user !== account && reactions.some(([emoji])=>emoji===reaction.emoji);
}

export function reactionBudget() {
  let minute, count;
  return now => {
    const bucket = Math.floor(now/60000);
    if (bucket !== minute) { minute = bucket; count = 0; }
    // Reserve half of the shared 120 requests/minute for non-reaction traffic.
    return ++count <= 60;
  };
}
