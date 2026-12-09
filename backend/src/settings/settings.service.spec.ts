import { Logger } from '@nestjs/common';
import { DEFAULT_SETTINGS } from '../../prisma/seed-data';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from './settings.service';

function rows(values: Record<string, string>) {
  return Object.entries(values).map(([key, value]) => ({ key, value }));
}

function setup(...results: Record<string, string>[]) {
  const findMany = jest.fn();
  for (const values of results) findMany.mockResolvedValueOnce(rows(values));
  const prisma = { setting: { findMany } } as unknown as PrismaService;
  return { service: new SettingsService(prisma), findMany };
}

describe('SettingsService', () => {
  it('privzete nastavitve iz seeda vrne kot cela števila in zneske v centih', async () => {
    const { service } = setup(DEFAULT_SETTINGS);

    await expect(service.get()).resolves.toEqual({
      loanPeriodDays: 21,
      finePerDayCents: 10,
      maxActiveLoans: 5,
      fineLimitCents: 500,
      maxActiveReservations: 3,
      pickupDays: 3,
      extensionDays: 7,
      maxExtensions: 2,
    });
  });

  it('max_extensions sprejme 1 in 2', async () => {
    const { service } = setup(
      { ...DEFAULT_SETTINGS, max_extensions: '1' },
      { ...DEFAULT_SETTINGS, max_extensions: '2' },
    );

    await expect(service.get()).resolves.toMatchObject({ maxExtensions: 1 });
    await expect(service.reload()).resolves.toMatchObject({ maxExtensions: 2 });
  });

  it.each(['0', '3', 'abc'])(
    'max_extensions = »%s« zavrne, ker baza dovoli največ 2 podaljšanji',
    async (value) => {
      const { service } = setup({ ...DEFAULT_SETTINGS, max_extensions: value });

      await expect(service.get()).rejects.toThrow(
        `max_extensions = »${value}« ni celo število od 1 do 2`,
      );
    },
  );

  it('extension_days mora biti pozitivno celo število', async () => {
    const { service } = setup({ ...DEFAULT_SETTINGS, extension_days: '0' });

    await expect(service.get()).rejects.toThrow(
      'extension_days = »0« ni pozitivno celo število',
    );
  });

  it('vrednosti prebere enkrat in jih nato vrača iz predpomnilnika', async () => {
    const { service, findMany } = setup(DEFAULT_SETTINGS);

    await service.get();
    await service.get();

    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('reload prebere spremenjene vrednosti', async () => {
    const { service } = setup(DEFAULT_SETTINGS, {
      ...DEFAULT_SETTINGS,
      loan_period_days: '30',
      fine_limit: '7.5',
    });

    await service.get();
    await service.reload();

    await expect(service.get()).resolves.toMatchObject({
      loanPeriodDays: 30,
      fineLimitCents: 750,
    });
  });

  it('dovoli zamudnino in mejo zamudnine 0', async () => {
    const { service } = setup({
      ...DEFAULT_SETTINGS,
      fine_per_day: '0',
      fine_limit: '0.00',
    });

    await expect(service.get()).resolves.toMatchObject({
      finePerDayCents: 0,
      fineLimitCents: 0,
    });
  });

  it('manjkajoč ključ konča z napako, ki ga navede', async () => {
    const missing = { ...DEFAULT_SETTINGS };
    delete missing.loan_period_days;
    const { service } = setup(missing);

    await expect(service.get()).rejects.toThrow(
      'Nastavitve pravil v tabeli setting niso veljavne: loan_period_days manjka. ' +
        'Manjkajoče privzete vrednosti zapiše seed (npm run db:seed).',
    );
  });

  it('neveljavne vrednosti navede vse hkrati', async () => {
    const { service } = setup({
      ...DEFAULT_SETTINGS,
      loan_period_days: '2.5',
      fine_per_day: '-0.10',
      max_active_loans: '0',
      fine_limit: '5,00',
      max_active_reservations: 'tri',
      pickup_days: '',
    });

    // seed neveljavnih vrednosti ne popravi, zato namiga zanj ni
    await expect(service.get()).rejects.toThrow(
      new Error(
        'Nastavitve pravil v tabeli setting niso veljavne: ' +
          [
            'loan_period_days = »2.5« ni pozitivno celo število',
            'fine_per_day = »-0.10« ni znesek ≥ 0 z največ dvema decimalkama, npr. 0.10',
            'max_active_loans = »0« ni pozitivno celo število',
            'fine_limit = »5,00« ni znesek ≥ 0 z največ dvema decimalkama, npr. 0.10',
            'max_active_reservations = »tri« ni pozitivno celo število',
            'pickup_days = »« ni pozitivno celo število',
          ].join('; ') +
          '.',
      ),
    );
  });

  it('po napaki ne predpomni ničesar in ob naslednjem klicu bere znova', async () => {
    const { service, findMany } = setup({}, DEFAULT_SETTINGS);

    await expect(service.get()).rejects.toThrow('loan_period_days manjka');
    await expect(service.get()).resolves.toMatchObject({ loanPeriodDays: 21 });
    expect(findMany).toHaveBeenCalledTimes(2);
  });

  it('check ob zagonu napako samo izpiše', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const { service } = setup({});

    await expect(service.check()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('loan_period_days manjka; fine_per_day manjka'),
    );
    error.mockRestore();
  });
});

describe('SettingsService: urejanje pravil (US-15)', () => {
  const values = {
    loanPeriodDays: '21',
    finePerDay: '0.10',
    maxActiveLoans: '5',
    fineLimit: '5.00',
    maxExtensions: '2',
    extensionDays: '7',
    pickupDays: '3',
    maxActiveReservations: '3',
  };

  function setupUpdate(stored: Record<string, string> = DEFAULT_SETTINGS) {
    const findMany = jest.fn().mockResolvedValue(rows(stored));
    const upsert = jest.fn().mockResolvedValue({});
    const tx = { setting: { findMany, upsert } };
    const $transaction = jest.fn((fn: (client: typeof tx) => unknown) =>
      fn(tx),
    );
    const prisma = {
      setting: { findMany },
      $transaction,
    } as unknown as PrismaService;
    return { service: new SettingsService(prisma), upsert, $transaction };
  }

  it('values vrne vseh 8 pravil kot nize (AC1)', async () => {
    const { service } = setupUpdate();

    await expect(service.values()).resolves.toEqual(values);
  });

  it('neveljavna vrednost vrže 400 z napako pri polju in ne zapiše ničesar (AC2)', async () => {
    const { service, upsert, $transaction } = setupUpdate();

    await expect(
      service.update({ ...values, loanPeriodDays: '0', maxExtensions: '3' }),
    ).rejects.toMatchObject({
      response: {
        statusCode: 400,
        errors: {
          loanPeriodDays: 'Vnesi pozitivno celo število.',
          maxExtensions: 'Največ podaljšanj je lahko 1 ali 2.',
        },
      },
    });
    expect($transaction).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it('v transakciji zapiše samo spremenjena pravila in vrne prejšnje in nove vrednosti (AC4)', async () => {
    const { service, upsert, $transaction } = setupUpdate();

    const result = await service.update({
      ...values,
      loanPeriodDays: '30',
      fineLimit: '6',
    });

    expect($transaction).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(upsert).toHaveBeenCalledWith({
      where: { key: 'loan_period_days' },
      create: { key: 'loan_period_days', value: '30' },
      update: { value: '30' },
    });
    expect(result).toEqual({
      message: 'Pravila so shranjena.',
      values: { ...values, loanPeriodDays: '30', fineLimit: '6.00' },
      changes: [
        { field: 'loanPeriodDays', previous: '21', current: '30' },
        { field: 'fineLimit', previous: '5.00', current: '6.00' },
      ],
    });
  });

  it('brez sprememb ne zapiše ničesar in to sporoči', async () => {
    const { service, upsert } = setupUpdate();

    await expect(service.update(values)).resolves.toMatchObject({
      message: 'Nobeno pravilo ni spremenjeno.',
      changes: [],
    });
    expect(upsert).not.toHaveBeenCalled();
  });

  it('po shranjevanju osveži predpomnilnik, da nova pravila veljajo takoj (AC6)', async () => {
    const { service } = setupUpdate();
    const reload = jest
      .spyOn(service, 'reload')
      .mockResolvedValue({} as Awaited<ReturnType<SettingsService['reload']>>);

    await service.update({ ...values, loanPeriodDays: '30' });

    expect(reload).toHaveBeenCalledTimes(1);
  });
});
