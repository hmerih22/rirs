// en-CA oblikuje datum kot YYYY-MM-DD
export function dateInLjubljana(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Ljubljana',
  }).format(at);
}

export function todayInLjubljana(now: Date = new Date()): string {
  return dateInLjubljana(now);
}

// računamo v UTC, da premik ure ne vpliva na rezultat
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(later: string, earlier: string): number {
  return Math.round(
    (Date.parse(`${later}T00:00:00Z`) - Date.parse(`${earlier}T00:00:00Z`)) /
      86_400_000,
  );
}

// Prisma vrača in sprejema polja @db.Date kot Date ob polnoči UTC
export function toDbDate(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

export function fromDbDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// »2026-10-27« → »27. 10. 2026«, kot formatDate na frontendu
export function formatSlDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${day}. ${month}. ${year}`;
}
