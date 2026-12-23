import {partyRequest} from "./partyApi";

const inflight=new Map();
const key=account=>"lh:recaps:"+account;
export function readHistory(account){
  try {
    return JSON.parse(localStorage.getItem(key(account))||"[]").filter(r=>
      /^[a-f0-9]{24}$/i.test(r.id) && r.until>Date.now());
  } catch {return [];}
}
export function remember(account,id,until,final=false){
  const entries=readHistory(account);
  if(!account || (!final && entries.some(r=>r.id===id && r.final))) return;
  const next=entries.filter(r=>r.id!==id);
  if(until>Date.now()) next.unshift({id,until,final});
  try {localStorage.setItem(key(account),JSON.stringify(next.slice(0,30)));} catch {return;}
  window.dispatchEvent(new Event("party-history"));
}
export function fetchRecap(account,id,signal){
  const name=account+"/"+id;
  let entry=inflight.get(name);
  if(!entry){
    const controller=new AbortController();
    entry={controller,clients:0};
    entry.request=partyRequest(id,"/recap",controller.signal).finally(()=>{
      if(inflight.get(name)===entry) inflight.delete(name);
    });
    inflight.set(name,entry);
  }
  entry.clients++;
  function release(){
    if(--entry.clients===0 && inflight.get(name)===entry){
      inflight.delete(name);
      entry.controller.abort();
    }
  }
  signal.addEventListener("abort",release,{once:true});
  return entry.request.finally(()=>{
    signal.removeEventListener("abort",release);
    if(!signal.aborted) release();
  });
}
