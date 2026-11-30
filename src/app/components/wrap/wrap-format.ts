export type WrapValue =
  | { kind: 'count'; amount: number; one: string; many: string }
  | { kind: 'money'; amount: number; currency: string }
  | { kind: 'days'; amount: number }
  | { kind: 'percent'; amount: number };

export function formatNumber(amount: number): string {
  return new Intl.NumberFormat('de-DE').format(amount);
}

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCount(amount: number, one: string, many: string): string {
  return `${formatNumber(amount)} ${amount === 1 ? one : many}`;
}

export function formatDays(days: number): string {
  if (days < 1) return 'unter 1 Tag';
  const maximumFractionDigits = days < 20 ? 1 : 0;
  const formatted = new Intl.NumberFormat('de-DE', { maximumFractionDigits }).format(days);
  return `${formatted} ${days === 1 ? 'Tag' : 'Tage'}`;
}

export function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' }).format(
    new Date(`${isoDate}T12:00:00`)
  );
}

/** @param progress share of the final amount between 0 and 1, used to count up */
export function formatWrapValue(value: WrapValue, progress = 1): string {
  const amount = value.amount * progress;
  switch (value.kind) {
    case 'count':
      return formatCount(Math.round(amount), value.one, value.many);
    case 'money':
      return formatMoney(amount, value.currency);
    case 'days':
      return formatDays(progress < 1 ? Math.max(1, Math.round(amount)) : amount);
    case 'percent':
      return new Intl.NumberFormat('de-DE', {
        style: 'percent',
        maximumFractionDigits: 0,
        signDisplay: 'exceptZero',
      }).format(amount / 100);
  }
}
