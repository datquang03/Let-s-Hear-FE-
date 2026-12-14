import songApi from "./songApi";

export default async function uploadSongBlob(file, kind, onUploadProgress) {
  const extension = file.name.split(".").at(-1).toLowerCase();
  const { data: { pathname, token, contentType } } = await songApi.createUploadToken(kind, extension);
  const { put } = await import("@vercel/blob/client");
  const { url } = await put(pathname, file, {
    token,
    contentType,
    access: "public",
    onUploadProgress,
    multipart: kind === "audio" && file.size > 8 * 1024 ** 2,
  });
  return url;
}
