import { useEffect, useState, useRef } from "react";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { searchApi, validTerm } from "../../services/searchApi";

export function useDiscovery(value) {
  const account = useSelector(s => s.auth.currentUser?._id ?? s.auth.currentUser?.id);
  const writes = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    writes.current = controller;
    return () => controller.abort();
  }, [account]);
  const [consent, allow] = useState(null);
  const [submitted, setSubmitted] = useState(null);
  const [response, setResponse] = useState(null);
  const [lists, setLists] = useState({});
  const [revision, refresh] = useState(0);
  const q = value.trim();
  const suggest = submitted?.account !== account || submitted?.q !== q;
  const enabled = Boolean(account && consent === account);

  useEffect(() => {
    if (!account || !validTerm(q)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchApi.find(q, suggest, controller.signal).then(({ data }) => {
        if (!controller.signal.aborted) setResponse({ account, q, data });
      }).catch(() => {});
    }, suggest ? 350 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [account, q, suggest, submitted]);

  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    for (const kind of ["history", "trending"]) {
      searchApi.list(kind, controller.signal).then(({ data }) => {
        if (!controller.signal.aborted) setLists(old => ({ ...(old.account === account ? old : {}), account, [kind]: data }));
      }).catch(() => {});
    }
    return () => controller.abort();
  }, [account, revision]);

  async function update(task) {
    const controller = writes.current;
    try { await task(controller.signal); if (!controller.signal.aborted) refresh(n => n + 1); }
    catch { if (!controller.signal.aborted) toast.error("Không thể cập nhật lịch sử tìm kiếm."); }

  }
  return {
    account, enabled, toggle: () => allow(enabled ? null : account),
    matches: response?.account === account && response?.q === q ? response.data : null,
    history: lists.account === account ? lists.history ?? [] : [],
    trending: lists.account === account ? lists.trending ?? [] : [],
    remove: id => update(signal => searchApi.remove(id, signal)),
    submit(term) {
      if (!account || !validTerm(term)) return;
      setSubmitted({ account, q: term });
      if (enabled) void update(signal => searchApi.save(term, signal));
    },
    typing: () => setSubmitted(null)
  };
}
