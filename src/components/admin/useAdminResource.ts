import { useCallback, useEffect, useRef, useState } from 'react';

type State<T> = { data: T | null; loading: boolean; error: string };
type InvalidateListener = (topic: string) => void;
type ResourceOptions = { refreshInterval?: number };

const listeners = new Set<InvalidateListener>();
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('admin-resource-invalidate') : null;

if (channel) {
  channel.onmessage = (event: MessageEvent) => {
    const topic = typeof event.data === 'string' ? event.data : '';
    listeners.forEach((listener) => listener(topic));
  };
}

export function invalidateAdminResources(topic = '') {
  listeners.forEach((listener) => listener(topic));
  channel?.postMessage(topic);
}

export function useAdminResource<T>(key: string, fetcher: () => Promise<T>, options: ResourceOptions = {}) {
  const [state, setState] = useState<State<T>>({ data: null, loading: true, error: '' });
  const fetcherRef = useRef(fetcher);
  const reqRef = useRef(0);
  const hasDataRef = useRef(false);
  const refreshInterval = options.refreshInterval ?? 0;

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const load = useCallback(async (silent = false) => {
    const reqId = ++reqRef.current;
    setState((prev) => ({
      ...prev,
      loading: silent ? prev.loading : true,
      error: silent ? prev.error : '',
    }));

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new DOMException('Aborted', 'AbortError')), 10000),
    );

    try {
      const data = await Promise.race([fetcherRef.current(), timeoutPromise]);
      if (reqId !== reqRef.current) return;
      hasDataRef.current = true;
      setState({ data, loading: false, error: '' });
    } catch (e) {
      if (reqId !== reqRef.current) return;
      if (silent && hasDataRef.current) {
        setState((prev) => ({ ...prev, loading: false }));
        return;
      }
      if (e instanceof DOMException && e.name === 'AbortError') {
        setState((prev) => ({ ...prev, loading: false, error: 'Request timed out. Please try again.' }));
      } else {
        const message = e instanceof Error ? e.message : 'Something went wrong.';
        setState((prev) => ({ ...prev, loading: false, error: message }));
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [key, load]);

  useEffect(() => {
    const listener = (topic: string) => {
      if (!topic || key.startsWith(topic)) void load(true);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [key, load]);

  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, refreshInterval);
    return () => window.clearInterval(timer);
  }, [key, load, refreshInterval]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  const refetch = useCallback((silent = false) => load(silent), [load]);

  return { ...state, refetch };
}
