import { uploadMedia } from "./mediaUpload";
import songApi from "./songApi";

export default async function uploadSongBlob(file, kind, onUploadProgress) {
  const extension = file.name.split(".").at(-1).toLowerCase();
  const { data } = await songApi.createUploadToken(kind, extension, file.size);
  return uploadMedia(file, data, onUploadProgress, kind === "audio" && file.size > 8 * 1024 ** 2);
}
