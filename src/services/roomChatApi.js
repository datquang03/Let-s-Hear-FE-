import api from "./api";

// Chat has an independent quota. Never use the playback retry/lock here.
export const chatEvents = new EventTarget();
export function forwardChat(type, account, payload) {
  chatEvents.dispatchEvent(new CustomEvent(type, {detail:{account,payload}}));
}

export function roomChatApi(roomId, signal) {
  const base = "/rooms/" + encodeURIComponent(roomId) + "/chat";
  const call = async (method, path, data, params) => {
    const response = await api.request({ method,url:base+path,signal,data,params,timeout:10000 });
    return response.data;
  };
  return {
    history: before => call("get","",undefined,{limit:30,before}),
    clearRayContext: () => api.delete("/rooms/"+encodeURIComponent(roomId)+"/mascot/context",{signal,timeout:10000}),
    askRay: async (messageId,options) => {
      const {data}=await api.post("/rooms/"+encodeURIComponent(roomId)+"/mascot/ask",
        {messageId,consent:true,useContext:options?.useContext!==false,personalize:options?.personalize===true,
          personality:options?.personality,slangEnabled:options?.slangEnabled,profanityEnabled:options?.profanityEnabled},{signal,timeout:10000});
      return data?.data ?? data;
    },
    send: body => call("post","",body),
    typing: () => call("post","/typing",{}),
    react: (id,emoji) => call(emoji ? "put" : "delete","/"+encodeURIComponent(id)+"/reaction",emoji ? {emoji} : undefined),
    remove: id => call("delete","/"+encodeURIComponent(id))
  };
}
