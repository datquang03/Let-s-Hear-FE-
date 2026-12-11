import { useEffect, useState } from "react";
import songApi from "../../services/songApi";
import { getErrorMessage } from "../../utils/errorHandler";

export const PAGE_SIZE = 16;
export const TEXT_KEYS = ["q", "title", "artist", "album"];
export const FILTER_KEYS = [...TEXT_KEYS, "genre", "releaseDate"];
export const RECENT_KEY = "lets-hear.recent-searches";

export function validDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function searchCriteria(params) {
  const filters = new URLSearchParams();
  for (const key of [...TEXT_KEYS, "genre"]) {
    const value = params.get(key)?.trim();
    if (value) filters.set(key, value);
  }
  if (!filters.size && params.get("releaseDate")) filters.set("releaseDate", params.get("releaseDate"));
  return filters;
}

export function readRecent() {
  try {
    const data = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(data) ? data.filter(item => typeof item === "string" && item.length > 0 && item.length <= 100).slice(0, 8) : [];
  } catch {
    return [];
  }
}

export const songUrl = (id) => `/songs/${encodeURIComponent(id)}`;

export function useSearchResults(criteriaKey, page, beforeUpdate) {
  const key = criteriaKey ? `${criteriaKey}:${page}` : "";
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const criteria = Object.fromEntries(new URLSearchParams(criteriaKey));
    const { releaseDate } = criteria;
    const options = { page, limit: PAGE_SIZE };
    async function load() {
      try {
        if (releaseDate && !validDay(releaseDate)) throw new Error("Ngày phát hành không hợp lệ.");
        const response = releaseDate
          ? await songApi.getSongsByReleaseDate(releaseDate, options, { signal: controller.signal })
          : await songApi.searchSongs({ ...options, ...criteria }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        beforeUpdate();
        setResult({ key, attempt, response, status: "ready" });
      } catch (error) {
        if (controller.signal.aborted) return;
        beforeUpdate();
        const status = error.response?.status;
        if (status === 404 && error.response?.headers?.["content-type"]?.includes("application/json")) {
          setResult({ key, attempt, response: { data: [], pagination: { total: 0, pages: 0 } }, status: "ready" });
        } else {
          setResult({ key, attempt, status: "error", message: releaseDate && !validDay(releaseDate)
            ? "Ngày phát hành không hợp lệ. Hãy chọn lại ngày."
            : getErrorMessage(error, "Không thể tải kết quả. Vui lòng thử lại.") });
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [key, criteriaKey, page, attempt, beforeUpdate]);

  const pending = Boolean(key) && (result?.key !== key || result?.attempt !== attempt);
  return {
    status: pending ? "loading" : result?.status,
    response: result?.response,
    message: pending ? null : result?.message,
    retry: () => setAttempt(value => value + 1),
  };
}
