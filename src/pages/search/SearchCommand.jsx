import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, History, LoaderCircle, Search, X } from "lucide-react";
import AlbumCover from "../../components/AlbumCover";
import ArtistAvatar from "../../components/ArtistAvatar";

export default function SearchCommand({ inputRef, value, onChange, submit, suggestions, loading }) {
  const panelId = useId();
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [selected, setSelected] = useState(null);
  const form = useRef(null);
  const options = suggestions.flatMap(group => group.options);
  const activeIndex = options.findIndex(option => option.id === selected);
  const open = focused && !dismissed && options.length > 0;
  const isMac = /Mac|iPad|iPhone/.test(navigator.platform);

  useEffect(() => {
    function shortcut(event) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
      setDismissed(false);
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [inputRef]);

  useEffect(() => {
    if (!focused) return;
    const outside = (event) => {
      if (form.current?.contains(event.target)) return;
      setFocused(false);
      setDismissed(true);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [focused]);

  function activate(option) {
    setDismissed(true);
    setSelected(null);
    option.action();
  }

  function keyDown(event) {
    if (event.key === "Escape" && focused) {
      event.preventDefault();
      setDismissed(true);
      setSelected(null);
      return;
    }
    if (event.key === "Enter" && open && activeIndex >= 0) {
      event.preventDefault();
      activate(options[activeIndex]);
      return;
    }
    if (!options.length || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    setDismissed(false);
    const index = event.key === "ArrowDown"
      ? (activeIndex + 1) % options.length
      : activeIndex < 0 ? options.length - 1 : (activeIndex - 1 + options.length) % options.length;
    setSelected(options[index].id);
    requestAnimationFrame(() => document.getElementById(`${panelId}-${index}`)?.scrollIntoView({ block: "nearest" }));
  }

  return <form ref={form} className="find-command" role="search" noValidate data-focused={focused && !dismissed} data-flip-id="find-command"
    onSubmit={(event) => { event.preventDefault(); setDismissed(true); setSelected(null); submit(value); }}
    onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) { setFocused(false); setSelected(null); }
    }}>
    <div className="find-command__field">
      <Search className="find-command__icon" size={23} aria-hidden="true" />
      <input ref={inputRef} type="text" role="combobox" aria-autocomplete="list" aria-expanded={open}
        aria-controls={open ? panelId : undefined} aria-activedescendant={open && activeIndex >= 0 ? `${panelId}-${activeIndex}` : undefined}
        aria-label="Từ khóa tìm nhạc" autoComplete="off" maxLength={100} value={value}
        placeholder="Tìm bài hát, nghệ sĩ, album hoặc thể loại..."
        onFocus={() => { setFocused(true); setDismissed(false); }}
        onChange={(event) => { setFocused(true); setDismissed(false); setSelected(null); onChange(event.target.value, event.nativeEvent.isComposing); }}
        onCompositionEnd={(event) => onChange(event.currentTarget.value, false)}
        onKeyDown={(event) => { if (!event.nativeEvent.isComposing) keyDown(event); }} />
      {loading && <LoaderCircle className="find-command__spinner" size={18} aria-hidden="true" />}
      {value && <button type="button" className="find-command__clear" aria-label="Xóa từ khóa" onClick={() => {
        inputRef.current.focus(); setDismissed(false); setSelected(null); submit("");
      }}><X size={19} aria-hidden="true" /></button>}
      <kbd aria-hidden="true">{isMac ? "⌘" : "Ctrl"} K</kbd>
      <button className="find-command__submit" type="submit" aria-label="Tìm kiếm">Tìm kiếm</button>
    </div>
    {open && <div className="find-suggestions" id={panelId} role="listbox" aria-label="Gợi ý tìm kiếm">
      {suggestions.map(({ label, options: entries }) => <div key={label} role="group" aria-label={label}>
        <div className="find-suggestions__label" aria-hidden="true">{label}</div>
        {entries.map(option => {
          const index = options.indexOf(option);
          return <div key={option.id} id={`${panelId}-${index}`} className="find-suggestions__option" role="option"
            aria-selected={index === activeIndex} onPointerMove={(event) => { if (event.pointerType === "mouse") setSelected(option.id); }}
            onMouseDown={(event) => event.preventDefault()} onClick={() => activate(option)}>
            {option.kind === "artist" ? <ArtistAvatar name={option.title} avatar={option.image} />
              : option.kind === "track" || option.kind === "album" ? <AlbumCover coverImage={option.image} />
                : option.kind === "recent" ? <History size={17} aria-hidden="true" /> : <Search size={17} aria-hidden="true" />}
            <span><strong>{option.title}</strong>{option.meta && <small>{option.meta}</small>}</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </div>;
        })}
      </div>)}
    </div>}
  </form>;
}
