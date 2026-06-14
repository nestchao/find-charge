import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { ChargingSession } from '@/types/database';

const EDGE_FUNCTIONS_URL = 'https://afevyzxbqnzvqyrvhuhm.supabase.co/functions/v1';

async function callEdgeFunction(name: string, body: Record<string, unknown>) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error('Not authenticated');

  const res = await fetch(`${EDGE_FUNCTIONS_URL}/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Request failed');
  return data as ChargingSession;
}

export function useChargingSession() {
  const [activeSession, setActiveSession] = useState<ChargingSession | null>(null);
  const [sessions, setSessions] = useState<ChargingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetch = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSessions([]);
      return;
    }

    const { data, error } = await supabase
      .from('charging_sessions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    setSessions(data ?? []);

    const active = (data ?? []).find(
      (s) => s.status === 'started' || s.status === 'charging'
    );
    setActiveSession(active ?? null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetch().catch((err: any) => {
      console.error('Failed to load sessions:', err.message);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [fetch]);

  const startCharging = useCallback(
    async (stationId: number, stationName?: string, stationAddress?: string) => {
      setSubmitting(true);
      try {
        const session = await callEdgeFunction('start-charging', {
          station_id: stationId,
          station_name: stationName ?? null,
          station_address: stationAddress ?? null,
        });
        setActiveSession(session);
        setSessions((prev) => [session, ...prev]);
        return session;
      } finally {
        setSubmitting(false);
      }
    },
    []
  );

  const stopCharging = useCallback(
    async (sessionId: string, energyKwh: number) => {
      setSubmitting(true);
      try {
        const session = await callEdgeFunction('stop-charging', {
          session_id: sessionId,
          energy_kwh: energyKwh,
        });
        setActiveSession(null);
        setSessions((prev) =>
          prev.map((s) => (s.id === sessionId ? session : s))
        );
        return session;
      } finally {
        setSubmitting(false);
      }
    },
    []
  );

  const simulatePayment = useCallback(async (sessionId: string) => {
    setSubmitting(true);
    try {
      const session = await callEdgeFunction('simulate-payment', {
        session_id: sessionId,
      });
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? session : s))
      );
      return session;
    } finally {
      setSubmitting(false);
    }
  }, []);

  return {
    sessions,
    activeSession,
    loading,
    submitting,
    startCharging,
    stopCharging,
    simulatePayment,
    refresh: fetch,
  };
}
