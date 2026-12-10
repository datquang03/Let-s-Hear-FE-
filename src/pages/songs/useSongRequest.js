import { useEffect, useState } from "react";
import { getErrorMessage } from "../../utils/errorHandler";

export default function useSongRequest(request, revision) {
  const [result, setResult] = useState({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    request(controller.signal).then(
      (response) => {
        if (!controller.signal.aborted) setResult({ status: "ready", response });
      },
      (error) => {
        if (!controller.signal.aborted) {
          setResult({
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

  return { ...result, retry };
}
