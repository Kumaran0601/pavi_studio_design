import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { API } from '../data/constants';
import { onContentUpdated } from '../utils/contentSync';

const PublicDataContext = createContext(null);
export const PublicDataProvider = PublicDataContext.Provider;
const pending = new Map();

export function useApi(path, initial = null) {
  const bootstrap = useContext(PublicDataContext);
  const seed = path === '/public/home' ? bootstrap : path === '/settings/public' ? bootstrap?.settings : null;
  const [state, setState] = useState({ data: seed || initial, loading: !seed, error: null });
  const activeRef = useRef(true);
  const hasSeededRef = useRef(Boolean(seed));

  const fetchContent = useCallback(
    async (silent = false) => {
      if (!silent) {
        setState(curr => ({ ...curr, loading: true, error: null }));
      }

      const requestKey = `${path}:${silent ? 'silent' : 'active'}`;
      if (!pending.has(requestKey)) {
        const url = `${API}${path}${path.includes('?') ? '&' : '?'}_t=${Date.now()}`;
        pending.set(
          requestKey,
          fetch(url, {
            credentials: 'include',
            cache: 'no-store',
            headers: {
              'Cache-Control': 'no-cache',
              Pragma: 'no-cache',
            },
            signal: AbortSignal.timeout(15000),
          })
            .then(async res => {
              const payload = await res.json();
              if (!res.ok) throw new Error(payload?.error?.message || 'Unable to load content.');
              return payload.data;
            })
            .finally(() => pending.delete(requestKey))
        );
      }

      try {
        const data = await pending.get(requestKey);
        if (activeRef.current) {
          setState({ data, loading: false, error: null });
        }
        return data;
      } catch (error) {
        if (activeRef.current) {
          setState(curr => ({
            data: curr.data ?? seed ?? initial,
            loading: false,
            error: error instanceof Error ? error.message : 'Unable to load content.',
          }));
        }
      }
    },
    [path, seed, initial]
  );

  useEffect(() => {
    activeRef.current = true;
    if (seed && !hasSeededRef.current) {
      hasSeededRef.current = true;
      setState({ data: seed, loading: false, error: null });
    } else if (!seed) {
      fetchContent(false);
    }

    const unsubscribe = onContentUpdated(() => {
      fetchContent(true);
    });

    const handleFocus = () => {
      fetchContent(true);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchContent(true);
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchContent(true);
      }
    }, 15000);

    return () => {
      activeRef.current = false;
      unsubscribe();
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(interval);
    };
  }, [fetchContent, seed]);

  return { ...state, refetch: fetchContent };
}
