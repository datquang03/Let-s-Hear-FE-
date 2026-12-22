import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { commentApi } from "../../services/songApi";
import useAuth from "../../contexts/useAuth";
import { getMediaUrl } from "../../utils/mediaUrl";
import { insertMention, mentionCount, queryAt } from "../../utils/mentions";

function usePlacement(input, popup, open) {
  useLayoutEffect(() => {
    if (!open) return;
    const field = input.current;
    const menu = popup.current;
    const viewport = window.visualViewport;
    const theme = getComputedStyle(field);
    for (const key of ["--detail-bg","--detail-text","--detail-muted","--detail-line","--detail-gold","--detail-panel"]) {
      menu.style.setProperty(key,theme.getPropertyValue(key));
    }
    function place() {
      const rect = field.getBoundingClientRect();
      const top = (viewport?.offsetTop ?? 0) + 8;
      const bottom = top + (viewport?.height ?? innerHeight) - 16;
      const left = (viewport?.offsetLeft ?? 0) + 10;
      const width = Math.min(340, Math.max(240,rect.width), (viewport?.width ?? innerWidth)-20);
      const after = field.closest("form")?.querySelector(".comments-actions")?.getBoundingClientRect().bottom ?? rect.bottom;
      const above = rect.top - top - 6;
      const below = bottom - after - 6;
      const up = below < 210 && above > below;
      const height = Math.max(0,Math.min(278,up ? above : below));
      Object.assign(menu.style,{
        width:width+"px", maxHeight:height+"px",
        left:Math.max(left,Math.min(rect.left,left+(viewport?.width ?? innerWidth)-20-width))+"px",
        top:(up ? rect.top - Math.min(height,menu.scrollHeight+2) - 6 : after+6)+"px",
        visibility:rect.bottom < top || rect.top > bottom ? "hidden" : "visible"
      });
    }
    const resize = new ResizeObserver(place);
    resize.observe(field);
    resize.observe(menu);
    place();
    window.addEventListener("scroll",place,true);
    window.addEventListener("resize",place);
    viewport?.addEventListener("resize",place);
    viewport?.addEventListener("scroll",place);
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll",place,true);
      window.removeEventListener("resize",place);
      viewport?.removeEventListener("resize",place);
      viewport?.removeEventListener("scroll",place);
    };
  },[input,popup,open]);
}

export default function MentionInput({ songId, value, setValue, label, disabled }) {
  const input = useRef(null);
  const popup = useRef(null);
  const composing = useRef(false);
  const [inserted, setInserted] = useState(null);
  const pendingCaret = useRef(null);
  const id = useId();
  const reduced = useReducedMotion();
  const { currentUser } = useAuth();
  const account = currentUser?._id ?? currentUser?.id;
  const [cursor,setCursor] = useState(null);
  const [result,setResult] = useState(null);
  const [index,setIndex] = useState(0);
  const [error,setError] = useState("");
  const range = account && !disabled ? queryAt(value,cursor) : null;
  const q = range && inserted && value.startsWith(inserted,range.start) && cursor >= range.start + inserted.length ? null : range?.q;
  const key = JSON.stringify([account,songId,q]);
  const ready = result?.key === key;
  const users = ready ? result.users : [];
  const count = mentionCount(value);
  const warning = count > 5 ? "Chỉ được nhắc tối đa 5 tài khoản khác nhau." : error;
  usePlacement(input,popup,Boolean(q));

  useEffect(() => {
    if (!q) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await commentApi.mentions(songId,q,controller.signal);
        if (!controller.signal.aborted) setResult({ key, users:data.slice(0,6) });
      } catch {
        if (!controller.signal.aborted) setResult({ key, users:[], failed:true });
      }
    },240);
    return () => { clearTimeout(timer); controller.abort(); };
  },[key,q,songId]);
  useLayoutEffect(() => {
    if (pendingCaret.current === null) return;
    const pos = pendingCaret.current;
    pendingCaret.current = null;
    input.current.focus({preventScroll:true});
    input.current.setSelectionRange(pos,pos);
  },[value]);
  useLayoutEffect(() => {
    if (!q || !users.length) return;
    const menu = popup.current;
    const option = menu.querySelector('[aria-selected="true"]');
    if (!option) return;
    if (option.offsetTop < menu.scrollTop) menu.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > menu.scrollTop + menu.clientHeight)
      menu.scrollTop = option.offsetTop + option.offsetHeight - menu.clientHeight;
  },[index,q,users.length]);

  function close() {
    setCursor(null);
    setResult(null);
    setIndex(0);
  }
  function choose(user) {
    if (!range || disabled) return;
    const next = insertMention(value,range,user.username);
    close();
    if (next.error) { setError(next.error); return; }
    setInserted(next.text.slice(range.start,next.caret));
    pendingCaret.current = next.caret;
    setError("");
    setValue(next.text);
  }
  function locate(node) {
    if (composing.current || node.selectionStart !== node.selectionEnd) return close();
    if (!node.value || node.value[node.selectionStart-1] === "@") setInserted(null);
    setCursor(node.selectionStart);
    setIndex(0);
  }
  function keydown(e) {
    if (!q || composing.current || e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (!users.length || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if ((e.key === "Enter" || e.key === "Tab") && users[index]) {
      e.preventDefault();
      choose(users[index]);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setIndex(i => (i + (e.key === "ArrowDown" ? 1 : -1) + users.length) % users.length);
    }
  }
  return <div className="mention-input">
    <textarea ref={input} rows={2} maxLength={2000} disabled={disabled} aria-label={label}
      aria-autocomplete="list" aria-controls={q ? id : undefined} aria-describedby={id+"-hint"}
      aria-activedescendant={q && users[index] ? id+"-"+index : undefined} aria-invalid={count>5}
      placeholder={label+"  @ để nhắc bạn bè"} value={value}
      onCompositionStart={() => { composing.current = true; close(); }}
      onCompositionEnd={e => { composing.current = false; locate(e.currentTarget); }}
      onChange={e => { setError(""); setValue(e.target.value); locate(e.target); }}
      onBeforeInput={e => { if (value.length >= 2000 && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) setError("Đã đạt giới hạn 2.000 ký tự."); }}
      onClick={e => locate(e.currentTarget)} onKeyUp={e => {
        if (["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) locate(e.currentTarget);
      }} onBlur={close} onKeyDown={keydown}/>
    <small id={id+"-hint"}>{value.length}/2000 · Nhắc tên {count}/5</small>
    {warning && <div role="alert">{warning}</div>}
    {createPortal(<AnimatePresence>{q && <motion.div ref={popup} className="mention-popup" data-lenis-prevent
      initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0,pointerEvents:"none"}} transition={{ duration:reduced ? 0 : .14 }}
      onMouseDown={e => e.preventDefault()}>
      <strong>Nhắc đến</strong>
      <div id={id} role="listbox" aria-label="Gợi ý người dùng" aria-busy={!ready}>
        {users.map((user,i) => <div key={user._id} id={id+"-"+i} role="option" aria-selected={i===index}
          onMouseMove={() => setIndex(i)} onClick={() => choose(user)}>
          <span>{Array.from(user.username)[0]}{user.avatar && <img src={getMediaUrl(user.avatar)} alt="" onError={e => { e.currentTarget.hidden = true; }}/>}</span>
          <div>@<mark>{user.username.slice(0,q.length)}</mark>{user.username.slice(q.length)}</div>
        </div>)}
      </div>
      {!ready ? <div className="mention-loading" role="status" aria-label="Đang tìm"><i/><i/></div> :
        !users.length && <div role="status">{result.failed ? "Chưa thể tải gợi ý. Bạn vẫn có thể tiếp tục viết." : "Không tìm thấy tài khoản."}</div>}
    </motion.div>}</AnimatePresence>,document.body)}
  </div>;
}
