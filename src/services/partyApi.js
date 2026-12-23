import api from "./api";

let blockedUntil=0;
export async function partyRequest(roomId,path,signal,method="get",data){
  if(Date.now()<blockedUntil) throw Object.assign(new Error(),{response:{status:429}});
  try {
    const response=await api.request({url:"/rooms/"+encodeURIComponent(roomId)+path,method,data,signal,timeout:10000});
    return response.data.data;
  } catch(error){
    if(error.response?.status===429) blockedUntil=(Math.floor(Date.now()/60000)+1)*60000;
    throw error;
  }
}
export function partyError(err){
  const status=err.response?.status;
  if(status===429) return "Đã đạt giới hạn. Thử lại vào phút tiếp theo.";
  if(status===401) return "Vui lòng đăng nhập lại.";
  if(status===404) return "Nội dung đã hết hạn hoặc bạn không còn quyền truy cập.";
  return err.response?.data?.message||"Chưa kết nối được. Vui lòng thử lại.";
}
