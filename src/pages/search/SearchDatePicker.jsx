import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { validDay } from "./searchData";

const monthFormat = new Intl.DateTimeFormat("vi-VN", { month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long" });
const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const localDate = (value) => new Date(`${value}T12:00:00`);

export default function SearchDatePicker({ value, onChange }) {
  const [month, setMonth] = useState(() => validDay(value) ? localDate(value) : new Date());
  const [draft, setDraft] = useState({ source: value, text: value });
  const [error, setError] = useState(false);
  const text = draft.source === value ? draft.text : value;
  const year = month.getFullYear();
  const index = month.getMonth();
  const offset = (new Date(year, index, 1).getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();

  function apply(next, popover) {
    setError(false);
    onChange(next);
    popover.open = false;
    popover.querySelector("summary").focus();
  }

  return <details className="find-date" onToggle={(event) => {
    if (!event.currentTarget.open) return;
    setMonth(validDay(value) ? localDate(value) : new Date());
    setError(false);
  }} onKeyDown={(event) => {
    if (event.key !== "Escape" || !event.currentTarget.open) return;
    event.preventDefault();
    event.currentTarget.open = false;
    event.currentTarget.querySelector("summary").focus();
  }}>
    <summary><CalendarDays size={16} aria-hidden="true" /> {validDay(value) ? dayFormat.format(localDate(value)) : "Ngày phát hành"}</summary>
    <div className="find-date__panel">
      <header>
        <button type="button" aria-label="Tháng trước" onClick={() => setMonth(new Date(year, index - 1, 1))}><ChevronLeft size={18} /></button>
        <strong aria-live="polite">{monthFormat.format(month)}</strong>
        <button type="button" aria-label="Tháng sau" onClick={() => setMonth(new Date(year, index + 1, 1))}><ChevronRight size={18} /></button>
      </header>
      <div className="find-date__grid">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map(day => <span key={day}>{day}</span>)}
        {Array.from({ length: offset }, (_, i) => <span aria-hidden="true" key={`blank-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(year, index, i + 1);
          const key = dayKey(date);
          return <button type="button" key={key} aria-label={dayFormat.format(date)} aria-pressed={key === value}
            onClick={(event) => apply(key, event.currentTarget.closest("details"))}>{i + 1}</button>;
        })}
      </div>
      <form noValidate onSubmit={(event) => {
        event.preventDefault();
        if (!validDay(text.trim())) { setError(true); return; }
        apply(text.trim(), event.currentTarget.closest("details"));
      }}>
        <label>Ngày cụ thể<input type="text" placeholder="yyyy-mm-dd" maxLength={10} value={text}
          aria-invalid={error} onChange={(event) => { setDraft({ source: value, text: event.target.value }); setError(false); }} /></label>
        <button type="submit">Áp dụng</button>
      </form>
      {error && <small role="alert">Nhập ngày hợp lệ theo dạng năm-tháng-ngày.</small>}
      <button type="button" className="find-date__clear" onClick={(event) => apply("", event.currentTarget.closest("details"))}>Tất cả thời gian</button>
      <p>Chọn ngày để tìm riêng theo ngày phát hành.</p>
    </div>
  </details>;
}
