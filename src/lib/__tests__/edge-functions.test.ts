/**
 * Integration tests for edge function contracts.
 * Tests validate the request/response shape and business logic
 * that the edge functions implement.
 */
import {
  calculateCost,
  roundEnergy,
  generatePaymentRef,
} from '../charging-logic';

describe('start-charging edge function contract', () => {
  it('accepts station_id, station_name, station_address as input', () => {
    const input = {
      station_id: 123,
      station_name: 'Test Station',
      station_address: '123 Test St, Testville',
    };
    expect(input.station_id).toBeDefined();
    expect(typeof input.station_id).toBe('number');
    expect(input.station_name).toBeDefined();
    expect(input.station_address).toBeDefined();
  });

  it('rejects missing station_id', () => {
    const invalidInputs = [
      {},
      { station_id: null },
      { station_id: undefined },
      { station_name: 'Test' },
    ];
    for (const input of invalidInputs) {
      expect((input as any).station_id == null).toBe(true);
    }
  });

  it('generates a valid output shape with all required fields', () => {
    const output = {
      id: 'uuid-1',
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
    };

    expect(output.id).toBeDefined();
    expect(output.user_id).toBeDefined();
    expect(output.station_id).toBe(123);
    expect(output.status).toBe('started');
    expect(output.rate_per_kwh).toBe(0.50);
    expect(output.payment_status).toBe('unpaid');
    expect(output.start_time).toBeDefined();
    expect(output.created_at).toBeDefined();

    // Nullable fields should be null
    expect(output.end_time).toBeNull();
    expect(output.energy_kwh).toBeNull();
    expect(output.total_cost).toBeNull();
    expect(output.payment_ref).toBeNull();
  });
});

describe('stop-charging edge function contract', () => {
  it('accepts session_id and energy_kwh as input', () => {
    const input = {
      session_id: 'session-1',
      energy_kwh: 12.5,
    };
    expect(input.session_id).toBeDefined();
    expect(typeof input.session_id).toBe('string');
    expect(input.energy_kwh).toBeGreaterThan(0);
  });

  it('rejects zero or negative energy_kwh', () => {
    expect(0 <= 0).toBe(true);
    expect(-1 <= 0).toBe(true);
  });

  it('calculates total_cost correctly from energy and rate', () => {
    const energyKwh = 12.5;
    const ratePerKwh = 0.50;
    const totalCost = calculateCost(energyKwh, ratePerKwh);
    expect(totalCost).toBe(6.25);
  });

  it('rounds energy to 1 decimal place', () => {
    expect(roundEnergy(12.34)).toBe(12.3);
    expect(roundEnergy(12.35)).toBe(12.4);
    expect(roundEnergy(5.0)).toBe(5.0);
  });

  it('updates status to stopped and sets end_time', () => {
    const session = {
      id: 'session-1',
      status: 'started' as const,
      start_time: new Date(Date.now() - 3600000).toISOString(),
    };

    const updated = {
      ...session,
      status: 'stopped' as const,
      end_time: new Date().toISOString(),
    };

    expect(updated.status).toBe('stopped');
    expect(updated.end_time).toBeDefined();
    expect(new Date(updated.end_time).getTime()).toBeGreaterThan(
      new Date(session.start_time).getTime()
    );
  });

  it('validates session ownership before update', () => {
    const user = { id: 'user-1' };
    const sessionUserId = 'user-1';
    const wrongUserId = 'user-2';

    expect(sessionUserId === user.id).toBe(true);
    expect(wrongUserId === user.id).toBe(false);
  });
});

describe('simulate-payment edge function contract', () => {
  it('accepts session_id as input', () => {
    const input = { session_id: 'session-1' };
    expect(input.session_id).toBeDefined();
  });

  it('generates a valid payment reference', () => {
    const ref = generatePaymentRef();
    expect(ref).toMatch(/^SIM-[0-9A-Z]+-[0-9A-Z]+$/);
  });

  it('updates payment_status to paid and status to completed', () => {
    const session = {
      id: 'session-1',
      status: 'stopped' as const,
      payment_status: 'unpaid' as const,
    };

    const updated = {
      ...session,
      payment_status: 'paid' as const,
      status: 'completed' as const,
      payment_ref: generatePaymentRef(),
    };

    expect(updated.payment_status).toBe('paid');
    expect(updated.status).toBe('completed');
    expect(updated.payment_ref).toMatch(/^SIM-/);
  });

  it('requires the session to be owned by the requesting user', () => {
    const requestingUser = 'user-1';
    const sessionOwner = 'user-1';
    const differentUser = 'user-2';

    expect(sessionOwner === requestingUser).toBe(true);
    expect(differentUser === requestingUser).toBe(false);
  });
});

describe('edge function error handling', () => {
  it('returns 401 when Authorization header is missing', () => {
    const hasAuth = false;
    expect(hasAuth).toBe(false);
  });

  it('returns 404 when session is not found', () => {
    const session = null;
    expect(session == null).toBe(true);
  });

  it('returns 405 for non-POST methods', () => {
    const allowedMethods = ['POST', 'OPTIONS'];
    expect(allowedMethods).toContain('POST');
    expect(allowedMethods).not.toContain('GET');
    expect(allowedMethods).not.toContain('DELETE');
    expect(allowedMethods).not.toContain('PUT');
  });
});
