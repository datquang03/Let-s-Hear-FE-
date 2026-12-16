import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../../utils/errorHandler";

export default function useSongRequest(request, revision) {
  /** @type {{ status: string, request?: typeof request, response?: any, message?: string }} */
  const initial = { status: "loading" };
  const [result, setResult] = useState(initial);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    request(controller.signal).then(
      (response) => {
        if (!controller.signal.aborted) setResult({ request, status: "ready", response });
      },
      (error) => {
        if (!controller.signal.aborted) {
          setResult({
            request,
            status: error?.response?.status === 404 ? "missing" : "error",
            message: getErrorMessage(error, "Không thể tải dữ liệu bài hát."),
          });
        }
      },
    );
    return () => controller.abort();
  }, [request, attempt, revision]);

  function retry() {
    setResult({ status: "loading" });
    setAttempt((previous) => previous + 1);
  }

  return { ...result, pending: result.request !== request, retry };
}

export function useCollection(filter, value) {
  const request = useCallback(signal => value
    ? filter(value, { limit: 12 }, { signal })
    : Promise.resolve({ data: [] }), [filter, value]);
  return useSongRequest(request);
}
