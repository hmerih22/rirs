import type { SettingChange, SettingField } from "./types";

// vrstni red in oznake s strani Pravila (US-15 AC1)
export const SETTING_LABELS: { field: SettingField; label: string; unit?: string }[] = [
  { field: "loanPeriodDays", label: "Rok izposoje (dni)" },
  { field: "finePerDay", label: "Zamudnina na dan (€)", unit: "€" },
  { field: "maxActiveLoans", label: "Največ aktivnih izposoj" },
  { field: "fineLimit", label: "Meja zamudnine za zavrnitev izposoje (€)", unit: "€" },
  { field: "maxExtensions", label: "Največ podaljšanj" },
  { field: "extensionDays", label: "Dni podaljšanja" },
  { field: "pickupDays", label: "Rok prevzema rezervacije (dni)" },
  { field: "maxActiveReservations", label: "Največ aktivnih rezervacij" },
];

export function settingLabel(field: SettingField): string {
  return SETTING_LABELS.find((setting) => setting.field === field)?.label ?? field;
}

// US-15 AC4: »Rok izposoje (dni): 21 → 30«
export function formatChange(change: SettingChange): string {
  return `${settingLabel(change.field)}: ${change.previous || "–"} → ${change.current}`;
}
