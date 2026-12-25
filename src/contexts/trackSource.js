function publicAudio(url, configuredOrigin) {
  if (url.pathname.startsWith("/uploads/songs/")) return true;
  if (url.protocol !== "https:" || !url.pathname.startsWith("/songs/") ||
      url.username || url.password || url.port) return false;
  // Public R2 development URLs work even if the FE deployment lacks the optional env var.
  if (/^pub-[a-f0-9]{32}\.r2\.dev$/i.test(url.hostname) ||
      url.hostname.endsWith(".public.blob.vercel-storage.com")) return true;
  return Boolean(configuredOrigin && url.origin === new URL(configuredOrigin.trim()).origin);
}

export function setTrackSource(element, source, configuredOrigin = import.meta.env?.VITE_R2_PUBLIC_ORIGIN) {
  let capture = false;
  try { capture = publicAudio(new URL(source), configuredOrigin); }
  catch { /* Keep native playback for unknown sources. */ }
  // Set CORS before src. A MediaElementAudioSourceNode cannot output opaque media.
  if (capture) element.crossOrigin = "anonymous";
  else element.removeAttribute("crossorigin");
  element.src = source;
}
