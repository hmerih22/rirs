import { DEFAULT_SETTINGS } from '../../prisma/seed-data';
import {
  normalizeSetting,
  SettingValues,
  settingChanges,
  settingKey,
  settingValuesFromRows,
  validateSettingValues,
} from './setting-values';

const values: SettingValues = {
  loanPeriodDays: '21',
  finePerDay: '0.10',
  maxActiveLoans: '5',
  fineLimit: '5.00',
  maxExtensions: '2',
  extensionDays: '7',
  pickupDays: '3',
  maxActiveReservations: '3',
};

function rows(settings: Record<string, string>) {
  return Object.entries(settings).map(([key, value]) => ({ key, value }));
}

describe('setting-values', () => {
  describe('normalizeSetting', () => {
    it('pozitivno celo število normalizira in zavrne 0, negativna in nečisla (AC2a)', () => {
      expect(normalizeSetting('positiveInteger', '021')).toBe('21');
      expect(normalizeSetting('positiveInteger', ' 30 ')).toBe('30');
      for (const value of ['0', '-1', 'abc', '1.5', '']) {
        expect(normalizeSetting('positiveInteger', value)).toBeNull();
      }
    });

    it('znesek zapiše z dvema decimalkama, dovoli 0 in zavrne negativne in tri decimalke (AC2b, AC2d)', () => {
      expect(normalizeSetting('amount', '0')).toBe('0.00');
      expect(normalizeSetting('amount', '0.1')).toBe('0.10');
      expect(normalizeSetting('amount', '5.00')).toBe('5.00');
      expect(normalizeSetting('amount', '-0.10')).toBeNull();
      expect(normalizeSetting('amount', '0.123')).toBeNull();
      expect(normalizeSetting('amount', '1,50')).toBeNull();
    });

    it('največ podaljšanj sprejme samo 1 in 2 (AC2c)', () => {
      expect(normalizeSetting('maxExtensions', '1')).toBe('1');
      expect(normalizeSetting('maxExtensions', '2')).toBe('2');
      expect(normalizeSetting('maxExtensions', '0')).toBeNull();
      expect(normalizeSetting('maxExtensions', '3')).toBeNull();
    });
  });

  describe('validateSettingValues', () => {
    it('veljavne vrednosti vrne normalizirane', () => {
      expect(
        validateSettingValues({
          ...values,
          loanPeriodDays: '030',
          finePerDay: '0',
        }),
      ).toEqual({
        values: { ...values, loanPeriodDays: '30', finePerDay: '0.00' },
      });
    });

    it('vsako neveljavno polje dobi svojo napako (AC2)', () => {
      expect(
        validateSettingValues({
          ...values,
          loanPeriodDays: '0',
          finePerDay: '-0.10',
          maxExtensions: '3',
        }),
      ).toEqual({
        errors: {
          loanPeriodDays: 'Vnesi pozitivno celo število.',
          finePerDay: 'Vnesi znesek ≥ 0 z največ dvema decimalkama.',
          maxExtensions: 'Največ podaljšanj je lahko 1 ali 2.',
        },
      });
    });

    it('manjkajoča ali prazna vrednost zahteva vnos', () => {
      const input: Partial<SettingValues> = { ...values, fineLimit: '  ' };
      delete input.pickupDays;
      expect(validateSettingValues(input)).toEqual({
        errors: { fineLimit: 'Vnesi vrednost.', pickupDays: 'Vnesi vrednost.' },
      });
    });
  });

  describe('settingValuesFromRows', () => {
    it('privzete nastavitve iz seeda preslika v polja API', () => {
      expect(settingValuesFromRows(rows(DEFAULT_SETTINGS))).toEqual(values);
    });

    it('manjkajoč ključ vrne prazen niz, neznane ključe izpusti', () => {
      const result = settingValuesFromRows(
        rows({ loan_period_days: '21', other: 'x' }),
      );
      expect(result.loanPeriodDays).toBe('21');
      expect(result.finePerDay).toBe('');
      expect(Object.keys(result)).toHaveLength(8);
    });
  });

  describe('settingChanges', () => {
    it('vrne samo spremenjena pravila s prejšnjo in novo vrednostjo (AC4)', () => {
      expect(
        settingChanges(values, {
          ...values,
          loanPeriodDays: '30',
          fineLimit: '6.00',
        }),
      ).toEqual([
        { field: 'loanPeriodDays', previous: '21', current: '30' },
        { field: 'fineLimit', previous: '5.00', current: '6.00' },
      ]);
    });

    it('drugače zapisana enaka vrednost ni sprememba', () => {
      expect(settingChanges({ ...values, finePerDay: '0.1' }, values)).toEqual(
        [],
      );
    });
  });

  it('settingKey vrne ključ v bazi', () => {
    expect(settingKey('finePerDay')).toBe('fine_per_day');
    expect(settingKey('maxActiveReservations')).toBe('max_active_reservations');
  });
});
