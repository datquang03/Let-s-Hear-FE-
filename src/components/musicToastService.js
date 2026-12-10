import { createElement } from "react";
import { toast } from "sonner";
import MusicToast from "./MusicToast";

const TOAST_DURATION = 4800;

const showMusicToast = (tone, title, message) =>
  toast.custom(
    (id) =>
      createElement(MusicToast, {
        id,
        tone,
        title,
        message,
        duration: TOAST_DURATION,
      }),
    { duration: TOAST_DURATION, position: "top-right" },
  );

export const notifySuccess = (title, message) =>
  showMusicToast("success", title, message);

export const notifyError = (message, title = "Chưa thể hoàn tất") =>
  showMusicToast("error", title, message);
