import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../services/api.js";

// Load data for a page: { loading, error, data, reload }.
//   const { data, loading, error } = useFetch((signal) => getProperty(slug, signal), [slug]);
// When the deps change (e.g. the URL filters), the old request is cancelled (AbortController),
// so a slow old answer can never overwrite a newer one.
export default function useFetch(loader, deps) {
  const [state, setState] = useState({ loading: true, error: "", data: null, notFound: false });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: "", notFound: false }));
    loader(controller.signal)
      .then((data) => setState({ loading: false, error: "", data, notFound: false }))
      .catch((e) => {
        if (e.name === "CanceledError") return;
        setState({ loading: false, error: getErrorMessage(e), data: null, notFound: e?.response?.status === 404 });
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
