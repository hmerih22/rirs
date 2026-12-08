import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DEFAULT_SETTINGS } from '../prisma/seed-data';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { ClockService } from '../src/common/clock.service';
import { fromDbDate } from '../src/common/dates';
import { LoanStatus, Member, Role } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  createBookWithCopies,
  createLoan,
  createUser,
  login,
  resetDatabase,
  setSettings,
  TODAY,
} from './factories';

jest.setTimeout(30_000);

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

describe('US-15 Nastavljanje pravil izposoje', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let librarian: Member;
  let reader: Member;
  let tokens: Record<Role, string>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ClockService)
      .useValue({ today: () => TODAY })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    await setSettings(app);
    librarian = await createUser(prisma, Role.LIBRARIAN);
    reader = await createUser(prisma, Role.READER);
    const admin = await createUser(prisma, Role.ADMIN);
    tokens = {
      ADMIN: await login(app, admin.email),
      LIBRARIAN: await login(app, librarian.email),
      READER: await login(app, reader.email),
    };
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const get = (role: Role = Role.ADMIN) =>
    http().get('/settings').set('Authorization', `Bearer ${tokens[role]}`);
  const put = (body: object, role: Role = Role.ADMIN) =>
    http()
      .put('/settings')
      .set('Authorization', `Bearer ${tokens[role]}`)
      .send(body);
  const errorsOf = (res: request.Response) =>
    (res.body as { errors?: Record<string, string> }).errors;
  const messageOf = (res: request.Response) =>
    (res.body as { message?: string }).message;
  const stored = async (key: string) =>
    (await prisma.setting.findUniqueOrThrow({ where: { key } })).value;

  describe('AC1: pregled pravil', () => {
    it('administrator dobi vseh 8 pravil s trenutnimi vrednostmi', async () => {
      const res = await get().expect(200);

      expect(res.body).toEqual(values);
    });
  });

  describe('AC2: validacija', () => {
    it.each(['0', '-1', 'abc'])(
      'loanPeriodDays = »%s« vrne 400 z napako pri polju',
      async (value) => {
        const res = await put({ ...values, loanPeriodDays: value }).expect(400);

        expect(res.body).toMatchObject({
          statusCode: 400,
          errors: { loanPeriodDays: 'Vnesi pozitivno celo število.' },
        });
        expect(await stored('loan_period_days')).toBe('21');
      },
    );

    it.each(['-0.10', '0.123'])(
      'finePerDay = »%s« vrne 400 z napako pri polju',
      async (value) => {
        const res = await put({ ...values, finePerDay: value }).expect(400);

        expect(errorsOf(res)).toEqual({
          finePerDay: 'Vnesi znesek ≥ 0 z največ dvema decimalkama.',
        });
      },
    );

    it('maxExtensions = 3 vrne 400, ker baza dovoli največ 2 podaljšanji', async () => {
      const res = await put({ ...values, maxExtensions: '3' }).expect(400);

      expect(errorsOf(res)).toEqual({
        maxExtensions: 'Največ podaljšanj je lahko 1 ali 2.',
      });
    });

    it('ena neveljavna vrednost prepreči shranjevanje vseh', async () => {
      await put({ ...values, loanPeriodDays: '30', pickupDays: '0' }).expect(
        400,
      );

      expect(await stored('loan_period_days')).toBe('21');
      expect(await stored('pickup_days')).toBe('3');
    });

    it('manjkajoče polje zahteva vrednost', async () => {
      const body: Record<string, string> = { ...values };
      delete body.fineLimit;

      const res = await put(body).expect(400);

      expect(errorsOf(res)).toEqual({ fineLimit: 'Vnesi vrednost.' });
    });

    it('finePerDay = 0 je dovoljen (AC2d)', async () => {
      await put({ ...values, finePerDay: '0' }).expect(200);

      expect(await stored('fine_per_day')).toBe('0.00');
    });
  });

  describe('AC3 in AC6: nova pravila veljajo takoj za nove izposoje', () => {
    it('nova izposoja ima rok 30 dni, obstoječa izposoja ostane nespremenjena', async () => {
      // različna naslova, ker član istega naslova ne sme imeti dvakrat
      const [first] = (await createBookWithCopies(prisma)).copies;
      const [second] = (await createBookWithCopies(prisma)).copies;
      const existing = await createLoan(prisma, {
        memberId: reader.id,
        librarianId: librarian.id,
        copyId: first.id,
        status: LoanStatus.ACTIVE,
        dueDate: '2026-11-02',
      });

      await put({ ...values, loanPeriodDays: '30' }).expect(200);

      const res = await http()
        .post('/loans')
        .set('Authorization', `Bearer ${tokens.LIBRARIAN}`)
        .send({ memberId: reader.id, inventoryNumber: second.inventoryNumber })
        .expect(201);
      const created = await prisma.loan.findFirstOrThrow({
        where: { copyId: second.id },
      });

      expect(res.status).toBe(201);
      // TODAY = 2026-10-12, + 30 dni
      expect(fromDbDate(created.dueDate)).toBe('2026-11-11');
      const unchanged = await prisma.loan.findUniqueOrThrow({
        where: { id: existing.id },
      });
      expect(fromDbDate(unchanged.dueDate)).toBe('2026-11-02');
    });
  });

  describe('AC4: potrditev s prejšnjo in novo vrednostjo', () => {
    it('vrne samo spremenjeni pravili', async () => {
      const res = await put({
        ...values,
        loanPeriodDays: '30',
        fineLimit: '6',
      }).expect(200);

      expect(res.body).toEqual({
        message: 'Pravila so shranjena.',
        values: { ...values, loanPeriodDays: '30', fineLimit: '6.00' },
        changes: [
          { field: 'loanPeriodDays', previous: '21', current: '30' },
          { field: 'fineLimit', previous: '5.00', current: '6.00' },
        ],
      });
      expect(await stored('fine_limit')).toBe('6.00');
    });

    it('brez sprememb sporoči, da nobeno pravilo ni spremenjeno', async () => {
      const res = await put(values).expect(200);

      expect(res.body).toMatchObject({
        message: 'Nobeno pravilo ni spremenjeno.',
        changes: [],
      });
    });
  });

  describe('AC5: dostop samo za administratorja', () => {
    it.each([Role.LIBRARIAN, Role.READER])(
      '%s dobi 404 pri branju in shranjevanju',
      async (role) => {
        await get(role).expect(404);
        const res = await put({ ...values, loanPeriodDays: '30' }, role).expect(
          404,
        );

        expect(messageOf(res)).toBe('Ta stran ne obstaja');
        expect(await stored('loan_period_days')).toBe(
          DEFAULT_SETTINGS.loan_period_days,
        );
      },
    );

    it('brez žetona vrne 401', async () => {
      await http().get('/settings').expect(401);
      await http().put('/settings').send(values).expect(401);
    });
  });
});
