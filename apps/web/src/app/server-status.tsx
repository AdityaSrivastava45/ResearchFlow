import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiClient } from '../lib/api-client.js';

interface ServerStatusValue {
  waking: boolean;
  requestId: string | null;
}

const ServerStatusContext = createContext<ServerStatusValue>({ waking: false, requestId: null });

/** NFR-003: surfaces "Waking server…" while a cold-start request exceeds 3 seconds. */
export function ServerStatusProvider({ children }: { children: ReactNode }) {
  const [waking, setWaking] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);

  useEffect(() => {
    apiClient.setCallbacks({
      onSlowRequest: setWaking,
      onRequestId: setRequestId,
    });
    return () => apiClient.setCallbacks({ onSlowRequest: undefined, onRequestId: undefined });
  }, []);

  const value = useMemo(() => ({ waking, requestId }), [waking, requestId]);
  return <ServerStatusContext.Provider value={value}>{children}</ServerStatusContext.Provider>;
}

export function useServerStatus(): ServerStatusValue {
  return useContext(ServerStatusContext);
}
