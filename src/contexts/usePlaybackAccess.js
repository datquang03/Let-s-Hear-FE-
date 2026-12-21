import { useEffect, useEffectEvent, useRef } from "react";
import { useSelector, useStore } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

export default function usePlaybackAccess(stopPreview) {
  const store = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const initialized = useSelector(state => state.auth.initialized);
  const user = useSelector(state => state.auth.currentUser);
  const account = user?._id ?? user?.id;
  const previous = useRef(account);
  const pending = useRef(null);

  function promptLogin() {
    toast.info("Vui lòng đăng nhập để nghe nhạc.", { id: "music-login" });
    const musicPage = location.pathname + location.search + location.hash;
    navigate("/login", { state: { musicPage } });
    return false;
  }

  const stop = useEffectEvent(() => stopPreview?.());
  const finishCheck = useEffectEvent(() => {
    if (pending.current !== location.key) return;
    pending.current = null;
    if (!account) promptLogin();
    else toast.dismiss("music-login");
  });

  useEffect(() => {
    if (previous.current && previous.current !== account) stop();
    previous.current = account;
    if (initialized) finishCheck();
  }, [account, initialized]);

  return function requirePlayback() {
    // Async collection callbacks may outlive the account that started them.
    const auth = store.getState().auth;
    const current = auth.currentUser?._id ?? auth.currentUser?.id;
    if (current) return current === account;
    if (!auth.initialized) {
      pending.current = location.key;
      toast.info("Đang kiểm tra đăng nhập…", { id: "music-login" });
      return false;
    }
    return promptLogin();
  };
}
