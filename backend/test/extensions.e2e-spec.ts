import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { ClockService } from '../src/common/clock.service';
import { fromDbDate } from '../src/common/dates';
import {
  LoanStatus,
  Member,
  ReservationStatus,
  Role,
} from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  TODAY,
  createBookWithCopies,
  createLoan,
  createUser,
  login,
  resetDatabase,
  setSettings,
} from './factories';

jest.setTimeout(30_000);

// TODAY je 2026-10-12
describe('US-08 Podaljšanje izposoje', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let librarian: Member;
  let maja: Member;
  let janez: Member;
  let tokens: { maja: string; janez: string; librarian: string; admin: string };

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
    const admin = await createUser(prisma, Role.ADMIN);
    maja = await createUser(prisma, Role.READER);
    janez = await createUser(prisma, Role.READER, {
      firstName: 'Janez',
      lastName: 'Novak',
    });
    tokens = {
      maja: await login(app, maja.email),
      janez: await login(app, janez.email),
      librarian: await login(app, librarian.email),
      admin: await login(app, admin.email),
    };
  });

  afterAll(async () => {
    await app.close();
  });

  const extend = (loanId: string, token: string | null = tokens.maja) => {
    const req = request(app.getHttpServer()).post(`/me/loans/${loanId}/extend`);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  async function addLoan(
    data: {
      memberId?: string;
      dueDate?: string;
      extensionCount?: number;
      status?: LoanStatus;
    } = {},
  ) {
    const book = await createBookWithCopies(prisma, 1);
    const loan = await createLoan(prisma, {
      memberId: maja.id,
      librarianId: librarian.id,
      copyId: book.copies[0].id,
      status: LoanStatus.ACTIVE,
      dueDate: '2026-10-20',
      ...data,
    });
    return { loan, bookId: book.id };
  }

  // ob zavrnitvi morata ostati rok in števec nespremenjena
  async function expectUnchanged(
    loanId: string,
    dueDate: string,
    extensionCount: number,
  ) {
    const loan = await prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    expect(fromDbDate(loan.dueDate)).toBe(dueDate);
    expect(loan.extensionCount).toBe(extensionCount);
  }

  describe('AC1: podaljšanje aktivne izposoje', () => {
    it('premakne rok 20. 10. na 27. 10. in zapiše 1 podaljšanje', async () => {
      const { loan } = await addLoan();

      const res = await extend(loan.id).expect(200);

      expect(res.body).toEqual({
        id: loan.id,
        dueDate: '2026-10-27',
        extensionCount: 1,
        maxExtensions: 2,
        message: 'Izposoja je podaljšana do 27. 10. 2026.',
      });
      await expectUnchanged(loan.id, '2026-10-27', 1);
    });

    it('število dni vzame iz nastavitve extension_days', async () => {
      await setSettings(app, { extension_days: '14' });
      const { loan } = await addLoan();

      const res = await extend(loan.id).expect(200);

      expect(res.body).toMatchObject({ dueDate: '2026-11-03' });
    });

    it('dovoli podaljšanje izposoje z rokom danes', async () => {
      const { loan } = await addLoan({ dueDate: TODAY });

      await extend(loan.id).expect(200);

      await expectUnchanged(loan.id, '2026-10-19', 1);
    });
  });

  describe('AC2: drugo podaljšanje', () => {
    it('izposojo z 1 podaljšanjem podaljša na 2 od 2', async () => {
      const { loan } = await addLoan({ extensionCount: 1 });

      const res = await extend(loan.id).expect(200);

      expect(res.body).toMatchObject({ extensionCount: 2, maxExtensions: 2 });
      await expectUnchanged(loan.id, '2026-10-27', 2);
    });
  });

  describe('AC3: največ podaljšanj', () => {
    it('izposojo z 2 podaljšanjema zavrne, rok se ne spremeni', async () => {
      const { loan } = await addLoan({ extensionCount: 2 });

      const res = await extend(loan.id).expect(409);

      expect(res.body).toMatchObject({
        message:
          'Izposoje ni mogoče več podaljšati, dosežena sta 2 podaljšanji.',
      });
      await expectUnchanged(loan.id, '2026-10-20', 2);
    });

    it('mejo vzame iz nastavitve max_extensions', async () => {
      await setSettings(app, { max_extensions: '1' });
      const { loan } = await addLoan({ extensionCount: 1 });

      const res = await extend(loan.id).expect(409);

      expect(res.body).toMatchObject({
        message:
          'Izposoje ni mogoče več podaljšati, doseženo je 1 podaljšanje.',
      });
      await expectUnchanged(loan.id, '2026-10-20', 1);
    });
  });

  describe('AC4a: čakajoča rezervacija drugega bralca', () => {
    it('zavrne podaljšanje z razlogom, rok se ne spremeni', async () => {
      const { loan, bookId } = await addLoan();
      await prisma.reservation.create({
        data: { memberId: janez.id, bookId },
      });

      const res = await extend(loan.id).expect(409);

      expect(res.body).toMatchObject({
        message: 'Izposoje ni mogoče podaljšati, ker naslov čaka drug bralec.',
      });
      await expectUnchanged(loan.id, '2026-10-20', 0);
    });

    it('ne upošteva preklicanih in poteklih rezervacij', async () => {
      const { loan, bookId } = await addLoan();
      for (const status of [
        ReservationStatus.CANCELLED,
        ReservationStatus.EXPIRED,
      ]) {
        await prisma.reservation.create({
          data: { memberId: janez.id, bookId, status },
        });
      }

      await extend(loan.id).expect(200);
    });
  });

  describe('AC4b: zamujena izposoja', () => {
    it('zavrne podaljšanje z razlogom, rok se ne spremeni', async () => {
      const { loan } = await addLoan({ dueDate: '2026-10-11' });

      const res = await extend(loan.id).expect(409);

      expect(res.body).toMatchObject({
        message:
          'Zamujene izposoje ni mogoče podaljšati. Knjigo vrni v knjižnici.',
      });
      await expectUnchanged(loan.id, '2026-10-11', 0);
    });
  });

  describe('AC5: samo lastna izposoja', () => {
    it('tuja izposoja vrne 404 in ostane nespremenjena', async () => {
      const { loan } = await addLoan({ memberId: janez.id });

      const res = await extend(loan.id).expect(404);

      expect(res.body).toMatchObject({ message: 'Izposoja ne obstaja.' });
      await expectUnchanged(loan.id, '2026-10-20', 0);
    });

    it('vrnjena izposoja, neobstoječ in neveljaven id vrnejo 404', async () => {
      // factories vrnjeni izposoji nastavi vračilo na 20. 9.
      const { loan } = await addLoan({
        status: LoanStatus.RETURNED,
        dueDate: '2026-09-22',
      });

      for (const id of [loan.id, randomUUID(), 'abc']) {
        const res = await extend(id).expect(404);
        expect(res.body).toMatchObject({ message: 'Izposoja ne obstaja.' });
      }
    });
  });

  describe('AC6: dostop', () => {
    it('knjižničar in administrator dobita 404 "Ta stran ne obstaja"', async () => {
      const { loan } = await addLoan();

      for (const token of [tokens.librarian, tokens.admin]) {
        const res = await extend(loan.id, token).expect(404);
        expect(res.body).toMatchObject({ message: 'Ta stran ne obstaja' });
      }
      await expectUnchanged(loan.id, '2026-10-20', 0);
    });

    it('brez prijave vrne 401', async () => {
      const { loan } = await addLoan();

      await extend(loan.id, null).expect(401);

      await expectUnchanged(loan.id, '2026-10-20', 0);
    });
  });
});
