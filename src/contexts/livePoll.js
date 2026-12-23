export function validPoll(question,options,seconds){
  const labels=options.map(s=>s.trim());
  return question.trim().length>0 && question.trim().length<=200 &&
    labels.length>=2 && labels.length<=4 && labels.every(s=>s.length && s.length<=80) &&
    new Set(labels.map(s=>s.normalize("NFC").toLowerCase())).size===labels.length &&
    Number.isInteger(seconds) && seconds>=15 && seconds<=60;
}

export function mergePoll(prev,{data,now,order=0}){
  if(!data) return prev;
  const same=prev?.pollId===data.pollId;
  const fresh=!prev || data.revision>prev.revision;
  if(!same && !fresh) return prev;
  const personal=order>0 && (!same || order>=(prev.personalOrder||0));
  if(!fresh && !personal) return prev;
  const deadline=now+Math.max(0,Date.parse(data.endsAt)-data.serverTime);
  return {
    ...(fresh?data:prev),
    deadline:same?Math.min(prev.deadline,deadline):deadline,
    myOptionId:personal?data.myOptionId??null:same?prev.myOptionId:null,
    personalOrder:personal?order:same?prev.personalOrder:0
  };
}
