import { createContext, useContext, useState, useEffect } from 'react';
import { API } from '../data/constants';

const PublicDataContext = createContext(null);
export const PublicDataProvider = PublicDataContext.Provider;
const pending = new Map();

export function useApi(path, initial = null) {
  const bootstrap = useContext(PublicDataContext);
  const seed = path === '/public/home' ? bootstrap : path === '/settings/public' ? bootstrap?.settings : null;
  const [state, setState] = useState({ data: seed || initial, loading: !seed, error: null });
  useEffect(() => {
    if (seed) { setState({ data: seed, loading: false, error: null }); return; }
    let active = true;
    setState({ data: initial, loading: true, error: null });
    if (!pending.has(path)) {
      pending.set(path, fetch(`${API}${path}`, { credentials: 'include', signal: AbortSignal.timeout(15000) })
        .then(async res => {
          const payload = await res.json();
          if (!res.ok) throw new Error(payload?.error?.message || 'Unable to load content.');
          return payload.data;
        }).finally(() => pending.delete(path)));
    }
    pending.get(path).then(data => {
      if (active) setState({ data, loading: false, error: null });
    }).catch(error => {
      if (active) setState({ data: initial, loading: false, error: error.message || 'Unable to load content.' });
    });
    return () => { active = false; };
  }, [path, seed]);
  return state;
}
