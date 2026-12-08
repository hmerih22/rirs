// US-15: vrednosti so nizi, kot jih vrne GET /settings
export type SettingField =
  | "loanPeriodDays"
  | "finePerDay"
  | "maxActiveLoans"
  | "fineLimit"
  | "maxExtensions"
  | "extensionDays"
  | "pickupDays"
  | "maxActiveReservations";

export type SettingValues = Record<SettingField, string>;

export interface SettingChange {
  field: SettingField;
  previous: string;
  current: string;
}

export interface UpdateSettingsResult {
  message: string;
  values: SettingValues;
  changes: SettingChange[];
}
