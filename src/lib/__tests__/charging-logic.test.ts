import {
  calculateCost,
  roundEnergy,
  simulateEnergyKwh,
  generatePaymentRef,
  formatDuration,
  validateSessionStatus,
  validatePaymentStatus,
  getSessionStatusColor,
  getSessionStatusLabel,
  DEFAULT_RATE_PER_KWH,
  SIMULATION_KW,
} from '../charging-logic';

describe('calculateCost', () => {
  it('calculates cost correctly with default rate', () => {
    expect(calculateCost(10)).toBe(5.0);
    expect(calculateCost(1)).toBe(0.5);
    expect(calculateCost(0)).toBe(0);
  });

  it('calculates cost correctly with custom rate', () => {
    expect(calculateCost(10, 1.0)).toBe(10.0);
    expect(calculateCost(5, 0.25)).toBe(1.25);
  });

  it('rounds to 2 decimal places', () => {
    expect(calculateCost(0.123, 1)).toBe(0.12);
    expect(calculateCost(0.129, 1)).toBe(0.13);
    expect(calculateCost(3.333, 0.50)).toBe(1.67);
  });

  it('uses DEFAULT_RATE_PER_KWH when rate is omitted', () => {
    const result = calculateCost(2);
    expect(result).toBe(2 * DEFAULT_RATE_PER_KWH);
  });
});

describe('roundEnergy', () => {
  it('rounds to 1 decimal place', () => {
    expect(roundEnergy(12.34)).toBe(12.3);
    expect(roundEnergy(12.35)).toBe(12.4);
    expect(roundEnergy(7.0)).toBe(7.0);
    expect(roundEnergy(7.04)).toBe(7.0);
    expect(roundEnergy(7.05)).toBe(7.1);
  });

  it('handles zero', () => {
    expect(roundEnergy(0)).toBe(0);
  });
});

describe('simulateEnergyKwh', () => {
  it('returns 0 when no time has elapsed', () => {
    expect(simulateEnergyKwh(0)).toBe(0);
  });

  it('calculates energy for 1 hour at default power', () => {
    const result = simulateEnergyKwh(3600);
    expect(result).toBeCloseTo(SIMULATION_KW, 2);
  });

  it('calculates energy for 30 minutes at default power', () => {
    const result = simulateEnergyKwh(1800);
    expect(result).toBeCloseTo(SIMULATION_KW / 2, 2);
  });

  it('uses custom power when provided', () => {
    const result = simulateEnergyKwh(3600, 50);
    expect(result).toBe(50);
  });

  it('returns fractional values for partial seconds', () => {
    const result = simulateEnergyKwh(1);
    expect(result).toBeGreaterThan(0);
    expect(result).toBeLessThan(SIMULATION_KW);
  });
});

describe('generatePaymentRef', () => {
  it('starts with SIM- prefix', () => {
    const ref = generatePaymentRef();
    expect(ref).toMatch(/^SIM-/);
  });

  it('contains alphanumeric parts separated by dashes', () => {
    const ref = generatePaymentRef();
    const parts = ref.split('-');
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('SIM');
    expect(parts[1]).toMatch(/^[0-9A-Z]+$/);
    expect(parts[2]).toMatch(/^[0-9A-Z]+$/);
  });

  it('generates unique references', () => {
    const refs = new Set(Array.from({ length: 100 }, () => generatePaymentRef()));
    expect(refs.size).toBe(100);
  });
});

describe('formatDuration', () => {
  it('formats 0 seconds as 00:00', () => {
    expect(formatDuration(0)).toBe('00:00');
  });

  it('formats seconds correctly', () => {
    expect(formatDuration(5)).toBe('00:05');
    expect(formatDuration(59)).toBe('00:59');
    expect(formatDuration(60)).toBe('01:00');
    expect(formatDuration(61)).toBe('01:01');
    expect(formatDuration(3661)).toBe('61:01');
  });

  it('pads minutes and seconds with leading zeros', () => {
    expect(formatDuration(7)).toBe('00:07');
    expect(formatDuration(607)).toBe('10:07');
  });
});

describe('validateSessionStatus', () => {
  it('returns true for valid statuses', () => {
    expect(validateSessionStatus('started')).toBe(true);
    expect(validateSessionStatus('charging')).toBe(true);
    expect(validateSessionStatus('stopped')).toBe(true);
    expect(validateSessionStatus('completed')).toBe(true);
  });

  it('returns false for invalid statuses', () => {
    expect(validateSessionStatus('')).toBe(false);
    expect(validateSessionStatus('pending')).toBe(false);
    expect(validateSessionStatus('active')).toBe(false);
    expect(validateSessionStatus(undefined as any)).toBe(false);
  });
});

describe('validatePaymentStatus', () => {
  it('returns true for valid payment statuses', () => {
    expect(validatePaymentStatus('unpaid')).toBe(true);
    expect(validatePaymentStatus('paid')).toBe(true);
  });

  it('returns false for invalid payment statuses', () => {
    expect(validatePaymentStatus('')).toBe(false);
    expect(validatePaymentStatus('pending')).toBe(false);
    expect(validatePaymentStatus('failed')).toBe(false);
  });
});

describe('getSessionStatusColor', () => {
  it('returns green for paid sessions', () => {
    expect(getSessionStatusColor('stopped', 'paid')).toBe('#22c55e');
    expect(getSessionStatusColor('started', 'paid')).toBe('#22c55e');
  });

  it('returns amber for stopped unpaid sessions', () => {
    expect(getSessionStatusColor('stopped', 'unpaid')).toBe('#f59e0b');
  });

  it('returns blue for active sessions', () => {
    expect(getSessionStatusColor('started', 'unpaid')).toBe('#3b82f6');
    expect(getSessionStatusColor('charging', 'unpaid')).toBe('#3b82f6');
  });

  it('returns gray for unknown statuses', () => {
    expect(getSessionStatusColor('unknown', 'unpaid')).toBe('#6b7280');
  });
});

describe('getSessionStatusLabel', () => {
  it('returns Paid for paid sessions', () => {
    expect(getSessionStatusLabel('stopped', 'paid')).toBe('Paid');
    expect(getSessionStatusLabel('started', 'paid')).toBe('Paid');
  });

  it('returns Unpaid for stopped unpaid sessions', () => {
    expect(getSessionStatusLabel('stopped', 'unpaid')).toBe('Unpaid');
  });

  it('returns Active for started/charging sessions', () => {
    expect(getSessionStatusLabel('started', 'unpaid')).toBe('Active');
    expect(getSessionStatusLabel('charging', 'unpaid')).toBe('Active');
  });

  it('returns Unknown for unrecognized statuses', () => {
    expect(getSessionStatusLabel('unknown', 'unpaid')).toBe('Unknown');
  });
});
