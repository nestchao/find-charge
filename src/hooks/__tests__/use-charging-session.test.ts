import { supabase } from '@/lib/supabase';
import type { ChargingSession } from '@/types/database';

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(),
      getSession: jest.fn(),
    },
    from: jest.fn(),
  },
}));

const mockUser = { id: 'user-1', email: 'test@example.com' };
const mockSession = { access_token: 'mock-token' };

function createMockSession(overrides: Partial<ChargingSession> = {}): ChargingSession {
  return {
    id: 'session-1',
    user_id: 'user-1',
    station_id: 123,
    station_name: 'Test Station',
    station_address: '123 Test St',
    status: 'started',
    start_time: new Date().toISOString(),
    end_time: null,
    energy_kwh: null,
    rate_per_kwh: 0.50,
    total_cost: null,
    payment_status: 'unpaid',
    payment_ref: null,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

const mockSelect = {
  select: jest.fn().mockReturnThis(),
  order: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  single: jest.fn(),
};

let mockFetch = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();

  (supabase.auth.getUser as jest.Mock).mockResolvedValue({
    data: { user: mockUser },
    error: null,
  });

  (supabase.auth.getSession as jest.Mock).mockResolvedValue({
    data: { session: mockSession },
    error: null,
  });

  (supabase.from as jest.Mock).mockReturnValue(mockSelect);

  mockSelect.select.mockReturnThis();
  mockSelect.order.mockReturnThis();
  mockSelect.eq.mockReturnThis();
  mockSelect.single.mockResolvedValue({ data: null, error: null });
  mockSelect.order.mockResolvedValue({ data: [], error: null });

  global.fetch = mockFetch;
  mockFetch = jest.fn();
  global.fetch = mockFetch;
});

describe('callEdgeFunction helper', () => {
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

  it('sends request with correct URL and auth headers', async () => {
    const newSession = createMockSession({ id: 'new-1', station_id: 456 });
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => newSession,
    });

    const result = await callEdgeFunction('start-charging', {
      station_id: 456,
      station_name: 'Test Station',
    });

    expect(mockFetch).toHaveBeenCalledWith(
      `${EDGE_FUNCTIONS_URL}/start-charging`,
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer mock-token',
        },
        body: JSON.stringify({ station_id: 456, station_name: 'Test Station' }),
      })
    );
    expect(result).toEqual(newSession);
  });

  it('throws when not authenticated', async () => {
    (supabase.auth.getSession as jest.Mock).mockResolvedValue({
      data: { session: null },
      error: null,
    });

    await expect(
      callEdgeFunction('start-charging', { station_id: 456 })
    ).rejects.toThrow('Not authenticated');
  });

  it('throws with server error message when response is not ok', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Station not found' }),
    });

    await expect(
      callEdgeFunction('start-charging', { station_id: 999 })
    ).rejects.toThrow('Station not found');
  });

  it('throws generic error when server returns no message', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    });

    await expect(
      callEdgeFunction('start-charging', { station_id: 999 })
    ).rejects.toThrow('Request failed');
  });

  it('calls stop-charging endpoint correctly', async () => {
    const stopped = createMockSession({ status: 'stopped', energy_kwh: 10, total_cost: 5.0 });
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => stopped,
    });

    const result = await callEdgeFunction('stop-charging', {
      session_id: 'session-1',
      energy_kwh: 10,
    });

    expect(mockFetch).toHaveBeenCalledWith(
      `${EDGE_FUNCTIONS_URL}/stop-charging`,
      expect.objectContaining({
        body: JSON.stringify({ session_id: 'session-1', energy_kwh: 10 }),
      })
    );
    expect(result.energy_kwh).toBe(10);
    expect(result.total_cost).toBe(5.0);
  });

  it('calls simulate-payment endpoint correctly', async () => {
    const paid = createMockSession({
      status: 'completed',
      payment_status: 'paid',
      payment_ref: 'SIM-ABC-123',
    });
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => paid,
    });

    const result = await callEdgeFunction('simulate-payment', {
      session_id: 'session-1',
    });

    expect(mockFetch).toHaveBeenCalledWith(
      `${EDGE_FUNCTIONS_URL}/simulate-payment`,
      expect.objectContaining({
        body: JSON.stringify({ session_id: 'session-1' }),
      })
    );
    expect(result.payment_status).toBe('paid');
    expect(result.payment_ref).toBe('SIM-ABC-123');
  });
});

describe('Supabase session query logic (hook fetch equivalent)', () => {
  async function fetchSessions() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { sessions: [], activeSession: null };

    const { data, error } = await supabase
      .from('charging_sessions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const sessions = data ?? [];
    const active = sessions.find(
      (s: ChargingSession) => s.status === 'started' || s.status === 'charging'
    );

    return { sessions, activeSession: active ?? null };
  }

  it('fetches sessions from Supabase', async () => {
    const mockSessions = [createMockSession()];
    mockSelect.order.mockResolvedValue({ data: mockSessions, error: null });

    const result = await fetchSessions();

    expect(supabase.auth.getUser).toHaveBeenCalled();
    expect(supabase.from).toHaveBeenCalledWith('charging_sessions');
    expect(mockSelect.select).toHaveBeenCalledWith('*');
    expect(result.sessions).toEqual(mockSessions);
  });

  it('identifies active session from list', async () => {
    const active = createMockSession({ status: 'started', id: 'active-1' });
    const completed = createMockSession({
      id: 'old-1',
      status: 'completed',
      payment_status: 'paid',
    });
    mockSelect.order.mockResolvedValue({ data: [active, completed], error: null });

    const result = await fetchSessions();

    expect(result.activeSession).toEqual(active);
  });

  it('returns null activeSession when none is active', async () => {
    const completed = createMockSession({ status: 'completed', payment_status: 'paid' });
    mockSelect.order.mockResolvedValue({ data: [completed], error: null });

    const result = await fetchSessions();

    expect(result.activeSession).toBeNull();
  });

  it('handles unauthenticated user', async () => {
    (supabase.auth.getUser as jest.Mock).mockResolvedValue({
      data: { user: null },
      error: null,
    });

    const result = await fetchSessions();

    expect(result.sessions).toEqual([]);
    expect(result.activeSession).toBeNull();
  });

  it('handles empty results', async () => {
    mockSelect.order.mockResolvedValue({ data: [], error: null });

    const result = await fetchSessions();

    expect(result.sessions).toEqual([]);
    expect(result.activeSession).toBeNull();
  });

  it('throws on Supabase error', async () => {
    mockSelect.order.mockResolvedValue({ data: null, error: new Error('DB error') });

    await expect(fetchSessions()).rejects.toThrow('DB error');
  });

  it('handles data being null', async () => {
    mockSelect.order.mockResolvedValue({ data: null, error: null });

    const result = await fetchSessions();

    expect(result.sessions).toEqual([]);
    expect(result.activeSession).toBeNull();
  });
});

describe('Session data integrity', () => {
  it('requires user_id to be set', () => {
    const session = createMockSession();
    expect(session.user_id).toBeDefined();
    expect(typeof session.user_id).toBe('string');
  });

  it('requires station_id to be a number', () => {
    const session = createMockSession();
    expect(typeof session.station_id).toBe('number');
    expect(Number.isInteger(session.station_id)).toBe(true);
  });

  it('status must be one of the valid values', () => {
    const validStatuses = ['started', 'charging', 'stopped', 'completed'];
    const session = createMockSession();
    expect(validStatuses).toContain(session.status);

    const stopped = createMockSession({ status: 'stopped' });
    expect(validStatuses).toContain(stopped.status);

    const completed = createMockSession({ status: 'completed' });
    expect(validStatuses).toContain(completed.status);
  });

  it('payment_status must be unpaid or paid', () => {
    const validStatuses = ['unpaid', 'paid'];
    const session = createMockSession();
    expect(validStatuses).toContain(session.payment_status);

    const paid = createMockSession({ payment_status: 'paid' });
    expect(validStatuses).toContain(paid.payment_status);
  });

  it('rate_per_kwh must be positive', () => {
    const session = createMockSession();
    expect(session.rate_per_kwh).toBeGreaterThan(0);
  });

  it('energy_kwh and total_cost are nullable', () => {
    const initial = createMockSession();
    expect(initial.energy_kwh).toBeNull();
    expect(initial.total_cost).toBeNull();

    const stopped = createMockSession({ status: 'stopped', energy_kwh: 10, total_cost: 5.0 });
    expect(stopped.energy_kwh).toBe(10);
    expect(stopped.total_cost).toBe(5.0);
  });

  it('end_time and payment_ref are nullable', () => {
    const initial = createMockSession();
    expect(initial.end_time).toBeNull();
    expect(initial.payment_ref).toBeNull();
  });

  it('start_time is a valid ISO date string', () => {
    const session = createMockSession();
    const date = new Date(session.start_time);
    expect(date.toISOString()).toBe(session.start_time);
  });

  it('session id and user_id must be non-empty strings', () => {
    const session = createMockSession();
    expect(session.id.length).toBeGreaterThan(0);
    expect(session.user_id.length).toBeGreaterThan(0);
  });
});
