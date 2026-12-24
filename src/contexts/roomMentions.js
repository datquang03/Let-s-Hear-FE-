// Offsets are UTF-16 indices in the trimmed wire text, including the @.
export function roomMentions(text, members, limit=5) {
  const mentions=[];
  const ids=new Set();
  const tokens=[];
  for(const {username,userId} of members) {
    tokens.push({token:"@{"+username+"}",userId});
    if(!/^ray$/i.test(username)) tokens.push({token:"@"+username,userId});
  }
  tokens.sort((a,b)=>b.token.length-a.token.length);
  for(let start=0;start<text.length;start++) {
    if(text[start]!=="@" || (start && !/\s/u.test(text[start-1]))) continue;
    const match=tokens.find(({token})=>text.startsWith(token,start) &&
      !/^[\p{L}\p{N}\p{M}_@-]|^\.[\p{L}\p{N}]/u.test(text.slice(start+token.length)));
    if(!match) continue;
    const end=start+match.token.length;
    ids.add(match.userId);
    mentions.push({userId:match.userId,start,end});
    start=end-1;
  }
  return {mentions,overLimit:ids.size>Math.min(limit,5) || mentions.length>100};
}
