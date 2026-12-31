'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  COLLECTOR_BASE_URL,
  COLLECTOR_MAX_BUFFER,
  POLL_INTERVAL_MS,
  POLL_TIMEOUT_MS,
  type LiveStreamEvent,
  buildSimulatedPayload,
  createInitialDemoEvents,
  createLocalDemoEvent,
  isLocalHttpOrigin,
  parseCollectorEventsPayload,
} from '@/lib/live-stream';

export type LiveConnectionStatus =
  | 'connected'
  | 'disconnected'
  | 'paused'
  | 'hosted-demo';

function subscribeNoop(): () => void {
  return () => {};
}

function getLocalOriginSnapshot(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return isLocalHttpOrigin(window.location.protocol, window.location.hostname);
}

function getServerOriginSnapshot(): boolean {
  return false;
}

export function useLiveStream(enabled: boolean) {
  const isLocalEnvironment = useSyncExternalStore(
    subscribeNoop,
    getLocalOriginSnapshot,
    getServerOriginSnapshot
  );

  const [paused, setPaused] = useState(false);
  const [collectorOnline, setCollectorOnline] = useState(false);
  const [collectorEvents, setCollectorEvents] = useState<LiveStreamEvent[]>([]);
  const [demoEvents, setDemoEvents] = useState<LiveStreamEvent[]>(() =>
    createInitialDemoEvents()
  );
  const [maxBuffer, setMaxBuffer] = useState(COLLECTOR_MAX_BUFFER);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  const demoSeqRef = useRef(3);
  const simIndexRef = useRef(0);
  const generationRef = useRef(0);
  const activePollControllerRef = useRef<AbortController | null>(null);

  const pollOnce = useCallback(async (signal?: AbortSignal) => {
    const reqGen = generationRef.current;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      POLL_TIMEOUT_MS
    );

    const onParentAbort = () => controller.abort();
    signal?.addEventListener('abort', onParentAbort);

    try {
      const res = await fetch(
        `${COLLECTOR_BASE_URL}/api/events?limit=${COLLECTOR_MAX_BUFFER}`,
        {
          signal: controller.signal,
          cache: 'no-store',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        }
      );

      if (signal?.aborted || generationRef.current !== reqGen) {
        return false;
      }

      if (!res.ok) {
        setCollectorOnline(false);
        return false;
      }

      const raw: unknown = await res.json();
      if (signal?.aborted || generationRef.current !== reqGen) {
        return false;
      }

      const parsed = parseCollectorEventsPayload(raw);
      if (!parsed) {
        setCollectorOnline(false);
        return false;
      }

      setCollectorOnline(true);
      setCollectorEvents(parsed.events);
      setMaxBuffer(parsed.maxBuffer);
      setLastUpdatedAt(parsed.updatedAt);
      return true;
    } catch {
      if (!signal?.aborted && generationRef.current === reqGen) {
        setCollectorOnline(false);
      }
      return false;
    } finally {
      window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onParentAbort);
    }
  }, []);

  useEffect(() => {
    generationRef.current += 1;

    if (!enabled || !isLocalEnvironment || paused) {
      activePollControllerRef.current?.abort();
      activePollControllerRef.current = null;
      return;
    }

    let active = true;
    let inFlight = false;

    const runPoll = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      const controller = new AbortController();
      activePollControllerRef.current = controller;
      try {
        await pollOnce(controller.signal);
      } finally {
        if (activePollControllerRef.current === controller) {
          activePollControllerRef.current = null;
        }
        inFlight = false;
      }
    };

    void runPoll();
    const intervalId = window.setInterval(() => {
      void runPoll();
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      generationRef.current += 1;
      activePollControllerRef.current?.abort();
      activePollControllerRef.current = null;
      window.clearInterval(intervalId);
    };
  }, [enabled, isLocalEnvironment, paused, pollOnce]);

  const simulate = useCallback(async () => {
    if (paused || simulating) return;
    setSimulating(true);
    const payload = buildSimulatedPayload(simIndexRef.current);
    simIndexRef.current += 1;

    const appendDemoEvent = () => {
      demoSeqRef.current += 1;
      const nextSeq = demoSeqRef.current;
      setDemoEvents((prev) => {
        const nextEvent = createLocalDemoEvent(payload, nextSeq, prev);
        return [nextEvent, ...prev].slice(0, COLLECTOR_MAX_BUFFER);
      });
      setLastUpdatedAt(new Date().toISOString());
    };

    try {
      if (isLocalEnvironment && collectorOnline) {
        const res = await fetch(`${COLLECTOR_BASE_URL}/api/ingest`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          cache: 'no-store',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        });
        if (res.ok) {
          const controller = new AbortController();
          activePollControllerRef.current = controller;
          await pollOnce(controller.signal);
          return;
        }
        setCollectorOnline(false);
      }

      appendDemoEvent();
    } catch {
      if (isLocalEnvironment) {
        setCollectorOnline(false);
      }
      appendDemoEvent();
    } finally {
      setSimulating(false);
    }
  }, [collectorOnline, isLocalEnvironment, paused, pollOnce, simulating]);

  const clear = useCallback(async () => {
    generationRef.current += 1;
    activePollControllerRef.current?.abort();
    activePollControllerRef.current = null;

    if (isLocalEnvironment && collectorOnline) {
      try {
        await fetch(`${COLLECTOR_BASE_URL}/api/events`, {
          method: 'DELETE',
          cache: 'no-store',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        });
        setCollectorEvents([]);
        setLastUpdatedAt(new Date().toISOString());
        return;
      } catch {
        setCollectorOnline(false);
      }
    }
    setDemoEvents([]);
    setLastUpdatedAt(new Date().toISOString());
  }, [collectorOnline, isLocalEnvironment]);

  const connectionStatus: LiveConnectionStatus = !isLocalEnvironment
    ? 'hosted-demo'
    : paused
      ? 'paused'
      : collectorOnline
        ? 'connected'
        : 'disconnected';

  const events = isLocalEnvironment && collectorOnline ? collectorEvents : demoEvents;

  return {
    isLocalEnvironment,
    connectionStatus,
    events,
    maxBuffer,
    paused,
    setPaused,
    simulate,
    clear,
    simulating,
    lastUpdatedAt,
  };
}
