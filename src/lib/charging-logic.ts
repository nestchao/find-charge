export const DEFAULT_RATE_PER_KWH = 0.50;
export const SIMULATION_KW = 7.2;

export function calculateCost(energyKwh: number, ratePerKwh: number = DEFAULT_RATE_PER_KWH): number {
  return Math.round(energyKwh * ratePerKwh * 100) / 100;
}

export function roundEnergy(energyKwh: number): number {
  return Math.round(energyKwh * 10) / 10;
}

export function simulateEnergyKwh(elapsedSeconds: number, powerKw: number = SIMULATION_KW): number {
  return (elapsedSeconds / 3600) * powerKw;
}

export function generatePaymentRef(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `SIM-${ts}-${random}`;
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function validateSessionStatus(
  status: string
): status is 'started' | 'charging' | 'stopped' | 'completed' {
  return ['started', 'charging', 'stopped', 'completed'].includes(status);
}

export function validatePaymentStatus(status: string): status is 'unpaid' | 'paid' {
  return ['unpaid', 'paid'].includes(status);
}

export function getSessionStatusColor(status: string, paymentStatus: string): string {
  if (paymentStatus === 'paid') return '#22c55e';
  if (status === 'stopped') return '#f59e0b';
  if (status === 'started' || status === 'charging') return '#3b82f6';
  return '#6b7280';
}

export function getSessionStatusLabel(status: string, paymentStatus: string): string {
  if (paymentStatus === 'paid') return 'Paid';
  if (status === 'stopped') return 'Unpaid';
  if (status === 'started' || status === 'charging') return 'Active';
  return 'Unknown';
}
