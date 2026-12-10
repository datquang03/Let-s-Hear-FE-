import { apiBaseUrl } from "../config/apiBaseUrl";
const apiOrigin = new URL(apiBaseUrl, window.location.origin).origin;

export const getMediaUrl = (mediaPath) => {
  if (typeof mediaPath !== "string" || !mediaPath.trim()) return null;

  try {
    return new URL(mediaPath, `${apiOrigin}/`).href;
  } catch {
    return mediaPath;
  }
};
