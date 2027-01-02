'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  COLLECTOR_BASE_URL,
  COLLECTOR_MAX_BUFFER,
  POLL_INTERVAL_MS,
  POLL_TIMEOUT_MS,
  type LiveStreamEvent,
  buildSimulatedPayload,
  canPollLocalCollector,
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

function getCanPollSnapshot(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return canPollLocalCollector(
    window.location.protocol,
    window.location.hostname
  );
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
  const canPoll = useSyncExternalStore(
    subscribeNoop,
    getCanPollSnapshot,
    getServerOriginSnapshot
  );

  const [paused, setPaused] = useState(false);
  const [collectorOnline, setCollectorOnline] = useState(false);
  const [collectorEvents, setCollectorEvents] = useState<LiveStreamEvent[]>([]);
  const [demoEvents, setDemoEvents] = useState<LiveStreamEvent[]>(() =>
    createInitialDemoEvents()
  );
  const [maxBuffer, setMaxBuffer] = useState(COLLECTOR_MAX_BUFFER);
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

    if (!enabled || !canPoll || paused) {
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
  }, [enabled, canPoll, paused, pollOnce]);

  const simulate = useCallback(async () => {
    if (paused || simulating) return;
    const reqGen = generationRef.current;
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
    };

    try {
      if (canPoll && collectorOnline) {
        const ingestController = new AbortController();
        const ingestTimer = window.setTimeout(
          () => ingestController.abort(),
          POLL_TIMEOUT_MS
        );
        let res: Response;
        try {
          res = await fetch(`${COLLECTOR_BASE_URL}/api/ingest`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: ingestController.signal,
            cache: 'no-store',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
          });
        } finally {
          window.clearTimeout(ingestTimer);
        }

        if (generationRef.current !== reqGen) {
          return;
        }

        if (res.ok) {
          activePollControllerRef.current?.abort();
          const controller = new AbortController();
          activePollControllerRef.current = controller;
          try {
            await pollOnce(controller.signal);
          } finally {
            if (activePollControllerRef.current === controller) {
              activePollControllerRef.current = null;
            }
          }
          return;
        }
        setCollectorOnline(false);
      }

      if (generationRef.current === reqGen) {
        appendDemoEvent();
      }
    } catch {
      if (generationRef.current !== reqGen) {
        return;
      }
      if (canPoll) {
        setCollectorOnline(false);
      }
      appendDemoEvent();
    } finally {
      setSimulating(false);
    }
  }, [canPoll, collectorOnline, paused, pollOnce, simulating]);

  const clear = useCallback(async () => {
    generationRef.current += 1;
    activePollControllerRef.current?.abort();
    activePollControllerRef.current = null;

    if (canPoll && collectorOnline) {
      const clearController = new AbortController();
      const clearTimer = window.setTimeout(
        () => clearController.abort(),
        POLL_TIMEOUT_MS
      );
      try {
        const res = await fetch(`${COLLECTOR_BASE_URL}/api/events`, {
          method: 'DELETE',
          signal: clearController.signal,
          cache: 'no-store',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        });
        generationRef.current += 1;
        if (res.ok) {
          setCollectorEvents([]);
          return;
        }
        setCollectorOnline(false);
      } catch {
        setCollectorOnline(false);
      } finally {
        window.clearTimeout(clearTimer);
      }
    }
    setDemoEvents([]);
  }, [canPoll, collectorOnline]);

  const connectionStatus: LiveConnectionStatus = paused
    ? 'paused'
    : collectorOnline
      ? 'connected'
      : isLocalEnvironment
        ? 'disconnected'
        : 'hosted-demo';

  const events = canPoll && collectorOnline ? collectorEvents : demoEvents;

  return {
    connectionStatus,
    events,
    maxBuffer,
    paused,
    setPaused,
    simulate,
    clear,
    simulating,
  };
}
