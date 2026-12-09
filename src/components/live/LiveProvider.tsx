"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { LiveEvent, LiveSnapshot } from "@/lib/types";

interface LiveContextValue {
  snapshot: LiveSnapshot | null;
  connected: boolean;
  lastUpdate: number;
}

const LiveContext = createContext<LiveContextValue>({ snapshot: null, connected: false, lastUpdate: 0 });

export function LiveProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(0);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let source: EventSource | null = null;
    let cancelled = false;

    const apply = (payload: LiveSnapshot) => {
      if (cancelled) return;
      setSnapshot(payload);
      setLastUpdate(Date.now());
    };

    const connect = () => {
      if (cancelled) return;
      try {
        source = new EventSource("/api/live/stream");
        source.onopen = () => setConnected(true);
        const handleFrame = (event: MessageEvent) => {
          try {
            apply(JSON.parse(event.data) as LiveSnapshot);
            setConnected(true);
          } catch {
            /* ignore malformed frame */
          }
        };
        source.onmessage = handleFrame;
        source.addEventListener("live", handleFrame as EventListener);
        source.onerror = () => {
          setConnected(false);
          source?.close();
          retryRef.current = setTimeout(connect, 4000);
        };
      } catch {
        retryRef.current = setTimeout(connect, 5000);
      }
    };

    connect();

    return () => {
      cancelled = true;
      source?.close();
      if (retryRef.current) clearTimeout(retryRef.current);
    };
  }, []);

  const value = useMemo(() => ({ snapshot, connected, lastUpdate }), [snapshot, connected, lastUpdate]);

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLive() {
  return useContext(LiveContext);
}

export function useLiveEvent(fixtureId?: string): LiveEvent | null {
  const { snapshot } = useLive();
  return useMemo(() => {
    if (!snapshot || !fixtureId) return null;
    return snapshot.events.find((event) => event.fixtureId === fixtureId) ?? null;
  }, [snapshot, fixtureId]);
}
