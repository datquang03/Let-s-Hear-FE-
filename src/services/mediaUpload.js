export async function uploadMedia(file, ticket, onProgress, multipart = false) {
  if (ticket.provider === "r2") {
    const endpoint = new URL(ticket.uploadUrl);
    if (endpoint.protocol !== "https:" || !endpoint.hostname.endsWith(".r2.cloudflarestorage.com")) {
      throw new Error("Địa chỉ tải lên không hợp lệ.");
    }
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", endpoint.href);
      xhr.timeout = 15 * 60 * 1000;
      for (const [name, value] of Object.entries(ticket.headers)) xhr.setRequestHeader(name, value);
      xhr.upload.onprogress = event => {
        if (event.lengthComputable) onProgress?.({percentage:100 * event.loaded / event.total});
      };
      const fail = () => reject(new Error("Không thể tải tệp lên R2. Hãy thử lại."));
      xhr.onerror = xhr.ontimeout = xhr.onabort = fail;
      xhr.onload = () => {
        if (xhr.status < 200 || xhr.status >= 300) return fail();
        onProgress?.({percentage:100});
        resolve(ticket.url);
      };
      xhr.send(file);
    });
  }
  const { put } = await import("@vercel/blob/client");
  const { url } = await put(ticket.pathname, file, {
    token:ticket.token, contentType:ticket.contentType, access:"public",
    onUploadProgress:onProgress, multipart,
  });
  return url;
}
