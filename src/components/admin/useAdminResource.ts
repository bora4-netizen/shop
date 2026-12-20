import { useCallback, useEffect, useRef, useState } from 'react';

type State<T> = { data: T | null; loading: boolean; error: string };

export function useAdminResource<T>(key: string, fetcher: () => Promise<T>) {
  const [state, setState] = useState<State<T>>({ data: null, loading: true, error: '' });
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const load = useCallback(async () => {
    setState({ data: null, loading: true, error: '' });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new DOMException('Aborted', 'AbortError')), 4_000),
    );

    try {
      const data = await Promise.race([fetcherRef.current(), timeoutPromise]);
      setState({ data, loading: false, error: '' });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setState({ data: null, loading: false, error: 'Request timed out. Please try again.' });
      } else {
        const message = e instanceof Error ? e.message : 'Something went wrong.';
        setState({ data: null, loading: false, error: message });
      }
    } finally {
      setState(prev => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [key, load]);

  return { ...state, refetch: load };
}