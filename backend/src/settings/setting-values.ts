import { Messages } from '../common/messages';
import { formatCents, parseCents } from '../common/money';
import type { FieldErrors } from '../common/validation';

// US-15: pravila, ki jih administrator ureja na strani Pravila (specifikacija 002)
// Vrednosti so nizi, kot so shranjeni v tabeli setting.

export type SettingKind = 'positiveInteger' | 'amount' | 'maxExtensions';

export const SETTING_FIELDS = [
  { field: 'loanPeriodDays', key: 'loan_period_days', kind: 'positiveInteger' },
  { field: 'finePerDay', key: 'fine_per_day', kind: 'amount' },
  { field: 'maxActiveLoans', key: 'max_active_loans', kind: 'positiveInteger' },
  { field: 'fineLimit', key: 'fine_limit', kind: 'amount' },
  { field: 'maxExtensions', key: 'max_extensions', kind: 'maxExtensions' },
  { field: 'extensionDays', key: 'extension_days', kind: 'positiveInteger' },
  { field: 'pickupDays', key: 'pickup_days', kind: 'positiveInteger' },
  {
    field: 'maxActiveReservations',
    key: 'max_active_reservations',
    kind: 'positiveInteger',
  },
] as const satisfies readonly {
  field: string;
  key: string;
  kind: SettingKind;
}[];

export type SettingField = (typeof SETTING_FIELDS)[number]['field'];
export type SettingValues = Record<SettingField, string>;

export interface SettingChange {
  field: SettingField;
  previous: string;
  current: string;
}

const ERRORS: Record<SettingKind, string> = {
  positiveInteger: Messages.settings.positiveInteger,
  amount: Messages.settings.amount,
  // omejitev baze dovoli največ 2 podaljšanji (specifikacija 001)
  maxExtensions: Messages.settings.maxExtensions,
};

function integer(value: string): number | null {
  const n = /^\d+$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(n) ? n : null;
}

// normalizirana vrednost za shranjevanje ('021' -> '21', '0.1' -> '0.10') ali null
export function normalizeSetting(
  kind: SettingKind,
  raw: string,
): string | null {
  const value = raw.trim();
  if (kind === 'amount') {
    const cents = parseCents(value);
    return cents === null ? null : formatCents(cents);
  }
  const n = integer(value);
  if (n === null || n < 1) return null;
  if (kind === 'maxExtensions' && n > 2) return null;
  return String(n);
}

// US-15 AC2: vse ali nič; vsako neveljavno polje dobi svojo napako
export function validateSettingValues(
  input: Partial<Record<SettingField, unknown>>,
): { values: SettingValues } | { errors: FieldErrors } {
  const values: Partial<SettingValues> = {};
  const errors: FieldErrors = {};
  for (const { field, kind } of SETTING_FIELDS) {
    const raw = input[field];
    if (typeof raw !== 'string' || raw.trim() === '') {
      errors[field] = Messages.settings.required;
      continue;
    }
    const normalized = normalizeSetting(kind, raw);
    if (normalized === null) errors[field] = ERRORS[kind];
    else values[field] = normalized;
  }
  return Object.keys(errors).length > 0
    ? { errors }
    : { values: values as SettingValues };
}

// manjkajoč ključ v bazi vrne prazen niz, da ga administrator lahko vpiše
export function settingValuesFromRows(
  rows: { key: string; value: string }[],
): SettingValues {
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  const values = {} as SettingValues;
  for (const { field, key } of SETTING_FIELDS) {
    values[field] = byKey.get(key) ?? '';
  }
  return values;
}

// US-15 AC4: samo spremenjena pravila, v vrstnem redu s strani Pravila
export function settingChanges(
  previous: SettingValues,
  next: SettingValues,
): SettingChange[] {
  const changes: SettingChange[] = [];
  for (const { field, kind } of SETTING_FIELDS) {
    const before = normalizeSetting(kind, previous[field]) ?? previous[field];
    if (before !== next[field]) {
      changes.push({ field, previous: previous[field], current: next[field] });
    }
  }
  return changes;
}

const KEYS = new Map<SettingField, string>(
  SETTING_FIELDS.map(({ field, key }) => [field, key]),
);

export function settingKey(field: SettingField): string {
  return KEYS.get(field) ?? field;
}
