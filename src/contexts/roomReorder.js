// The old API can only permute a single album batch in its existing slots.
export async function submitOrder(send, room, body, signal) {
  try {
    return await send(body);
  } catch (error) {
    if (signal.aborted || error.response?.status !== 400 ||
        error.response.data?.message !== "Dữ liệu không hợp lệ" ||
        room.host !== room.account || room.version !== body.version) throw error;

    const pending = room.queue.slice(1);
    const ids = body.itemIds;
    const batch = pending.find((item, i) => item._id !== ids[i])?.albumBatchId;
    if (!batch || ids.length !== pending.length) throw error;
    const members = new Set(pending.filter(item => item.albumBatchId === batch).map(item => item._id));
    if (new Set(ids).size !== ids.length || pending.some((item, i) =>
      item.albumBatchId === batch ? !members.has(ids[i]) : item._id !== ids[i])) throw error;

    return send({ action: "REORDER_ALBUM", version: body.version, albumBatchId: batch,
      itemIds: ids.filter(id => members.has(id)) });
  }
}

export function orderError(status, message) {
  if (status === 400 && message === "Dữ liệu không hợp lệ")
    return "Máy chủ từ chối đổi thứ tự. Kiểm tra phiên bản API phòng nghe (REORDER).";
  if (status === 403) return "Bạn chưa có quyền đổi thứ tự bài trong phòng này.";
  if (status === 401) return "Hãy đăng nhập lại để sắp xếp hàng đợi.";
  if (status === 429) return "Thao tác quá nhanh. Hãy đợi một chút rồi kéo lại.";
  if (status === 409) return "Hàng đợi vừa thay đổi. Đang đồng bộ lại.";
  if (status === 400 || status === 404) return message || "Hãy kiểm tra lại hàng đợi.";
  return status ? "Máy chủ chưa lưu được thứ tự bài (HTTP " + status + ")." :
    "Chưa xác nhận được thứ tự bài. Hãy kiểm tra kết nối.";
}
