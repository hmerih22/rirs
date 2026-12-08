import { ConflictException, NotFoundException } from '@nestjs/common';
import { toDbDate } from '../common/dates';
import { FineCalculator } from '../fines/fine-calculator';
import { MembersService } from '../members/members.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReservationQueueService } from '../reservations/reservation-queue.service';
import { Settings, SettingsService } from '../settings/settings.service';
import { ExtensionPolicy } from './extension-policy';
import { MyLibraryService } from './my-library.service';

const TODAY = '2026-10-12';
const MEMBER_ID = '6c1f2a3b-4d5e-4f6a-8b7c-9d0e1f2a3b4c';

const settings: Settings = {
  loanPeriodDays: 21,
  finePerDayCents: 10,
  maxActiveLoans: 5,
  fineLimitCents: 500,
  maxActiveReservations: 3,
  pickupDays: 3,
  extensionDays: 7,
  maxExtensions: 2,
};

const book = {
  id: '5a1d2c3b-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
  title: 'Alamut',
  authors: [
    {
      author: {
        id: '8e3f4a5b-6c7d-4e8f-9a0b-1c2d3e4f5a6b',
        firstName: 'Vladimir',
        lastName: 'Bartol',
      },
    },
  ],
};

function setup({
  dueDates = [] as string[],
  unpaidFineCents = 0,
  activeReservations = 0,
  finePerDayCents = settings.finePerDayCents,
} = {}) {
  const prisma = {
    loan: {
      findMany: jest.fn().mockResolvedValue(
        dueDates.map((dueDate, i) => ({
          id: `loan-${i}`,
          loanedOn: toDbDate('2026-09-16'),
          dueDate: toDbDate(dueDate),
          extensionCount: 0,
          copy: { bookId: book.id, book },
        })),
      ),
    },
    reservation: {
      count: jest.fn().mockResolvedValue(activeReservations),
      groupBy: jest.fn().mockResolvedValue([]),
    },
  };
  const members = {
    account: jest.fn().mockResolvedValue({
      activeLoans: dueDates.map((dueDate) => ({ bookId: book.id, dueDate })),
      unpaidFineCents,
    }),
  };
  const service = new MyLibraryService(
    prisma as unknown as PrismaService,
    {
      get: jest.fn().mockResolvedValue({ ...settings, finePerDayCents }),
    } as unknown as SettingsService,
    { today: () => TODAY },
    new FineCalculator(),
    members as unknown as MembersService,
    {} as ReservationQueueService,
    new ExtensionPolicy(),
  );
  return { service, prisma, members };
}

describe('US-06 MyLibraryService', () => {
  describe('loans', () => {
    it('AC1: vrne naslov, avtorje, datum izposoje, rok in preostale dni', async () => {
      const { service, prisma } = setup({ dueDates: ['2026-10-26'] });

      await expect(service.loans(MEMBER_ID)).resolves.toEqual([
        {
          id: 'loan-0',
          book: {
            id: book.id,
            title: 'Alamut',
            authors: [book.authors[0].author],
          },
          loanedOn: '2026-09-16',
          dueDate: '2026-10-26',
          daysLeft: 14,
          isOverdue: false,
          overdueDays: 0,
          fine: '0.00',
          dueSoon: false,
          extensionCount: 0,
          maxExtensions: 2,
          extensionBlockedBy: null,
        },
      ]);
      expect(prisma.loan.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { memberId: MEMBER_ID, status: { not: 'RETURNED' } },
          orderBy: [{ dueDate: 'asc' }, { loanedOn: 'asc' }, { id: 'asc' }],
        }),
      );
    });

    it('AC1: zamujena izposoja ima dni zamude in sprotno zamudnino iz nastavitev', async () => {
      const { service } = setup({
        dueDates: ['2026-10-07'],
        finePerDayCents: 25,
      });

      await expect(service.loans(MEMBER_ID)).resolves.toMatchObject([
        { isOverdue: true, overdueDays: 5, fine: '1.25', daysLeft: 0 },
      ]);
    });
  });

  describe('summary', () => {
    it('AC4: vrne števila z mejami, neplačano zamudnino in mejo iz nastavitev', async () => {
      const { service, members } = setup({
        dueDates: ['2026-10-07', '2026-10-26'],
        unpaidFineCents: 50,
        activeReservations: 2,
      });

      await expect(service.summary(MEMBER_ID)).resolves.toEqual({
        today: TODAY,
        activeLoans: 2,
        maxActiveLoans: 5,
        activeReservations: 2,
        maxActiveReservations: 3,
        unpaidFine: '0.50',
        fineLimit: '5.00',
        borrowingBlocked: false,
      });
      expect(members.account).toHaveBeenCalledWith(MEMBER_ID);
    });

    it('AC4: izposoja je onemogočena šele, ko je zamudnina nad mejo', async () => {
      for (const [unpaidFineCents, blocked] of [
        [500, false],
        [501, true],
      ] as const) {
        const { service } = setup({ unpaidFineCents });
        await expect(service.summary(MEMBER_ID)).resolves.toMatchObject({
          borrowingBlocked: blocked,
        });
      }
    });
  });
});

const LOAN_ID = '7d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';

interface LoanRow {
  id: string;
  dueDate: Date;
  extensionCount: number;
  copy: { bookId: string };
}

function extendSetup({
  loan = {
    id: LOAN_ID,
    dueDate: toDbDate('2026-10-20'),
    extensionCount: 0,
    copy: { bookId: book.id },
  },
  waiting = 0,
}: { loan?: LoanRow | null; waiting?: number } = {}) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    loan: {
      findFirst: jest.fn().mockResolvedValue(loan),
      update: jest.fn(({ data }: { data: { dueDate: Date } }) =>
        Promise.resolve({
          id: LOAN_ID,
          dueDate: data.dueDate,
          extensionCount: 1,
        }),
      ),
    },
    reservation: { count: jest.fn().mockResolvedValue(waiting) },
  };
  const prisma = {
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const service = new MyLibraryService(
    prisma as unknown as PrismaService,
    {
      get: jest.fn().mockResolvedValue(settings),
    } as unknown as SettingsService,
    { today: () => TODAY },
    new FineCalculator(),
    {} as MembersService,
    {} as ReservationQueueService,
    new ExtensionPolicy(),
  );
  return { service, prisma, tx };
}

describe('US-08 MyLibraryService', () => {
  describe('extend', () => {
    it('zaklene vrstico izposoje pred branjem in posodobitvijo v transakciji', async () => {
      const { service, prisma, tx } = extendSetup();

      await service.extend(MEMBER_ID, LOAN_ID);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      const [strings, id] = tx.$queryRaw.mock.calls[0] as [
        TemplateStringsArray,
        string,
      ];
      expect(strings.join('?')).toMatch(
        /FROM loan WHERE id = \?::uuid FOR UPDATE/,
      );
      expect(id).toBe(LOAN_ID);
      const lock = tx.$queryRaw.mock.invocationCallOrder[0];
      expect(lock).toBeLessThan(tx.loan.findFirst.mock.invocationCallOrder[0]);
      expect(lock).toBeLessThan(tx.loan.update.mock.invocationCallOrder[0]);
    });

    it('AC1: premakne rok za 7 dni od trenutnega roka in poveča števec', async () => {
      const { service, tx } = extendSetup();

      await expect(service.extend(MEMBER_ID, LOAN_ID)).resolves.toEqual({
        id: LOAN_ID,
        dueDate: '2026-10-27',
        extensionCount: 1,
        maxExtensions: 2,
        message: 'Izposoja je podaljšana do 27. 10. 2026.',
      });
      expect(tx.loan.update).toHaveBeenCalledWith({
        where: { id: LOAN_ID },
        data: {
          dueDate: toDbDate('2026-10-27'),
          extensionCount: { increment: 1 },
        },
      });
    });

    it('AC5: išče samo neprevzeto izposojo prijavljenega bralca, sicer 404', async () => {
      const { service, tx } = extendSetup({ loan: null });

      await expect(service.extend(MEMBER_ID, LOAN_ID)).rejects.toThrow(
        new NotFoundException('Izposoja ne obstaja.'),
      );
      expect(tx.loan.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: LOAN_ID,
            memberId: MEMBER_ID,
            status: { not: 'RETURNED' },
          },
        }),
      );
      expect(tx.loan.update).not.toHaveBeenCalled();
    });

    it('AC4a: šteje samo čakajoče rezervacije drugih bralcev za isti naslov', async () => {
      const { service, tx } = extendSetup({ waiting: 1 });

      await expect(service.extend(MEMBER_ID, LOAN_ID)).rejects.toThrow(
        new ConflictException(
          'Izposoje ni mogoče podaljšati, ker naslov čaka drug bralec.',
        ),
      );
      expect(tx.reservation.count).toHaveBeenCalledWith({
        where: {
          bookId: book.id,
          status: 'WAITING',
          memberId: { not: MEMBER_ID },
        },
      });
      expect(tx.loan.update).not.toHaveBeenCalled();
    });

    it('AC3: pri 2 podaljšanjih vrne 409 in roka ne spremeni', async () => {
      const { service, tx } = extendSetup({
        loan: {
          id: LOAN_ID,
          dueDate: toDbDate('2026-10-20'),
          extensionCount: 2,
          copy: { bookId: book.id },
        },
      });

      await expect(service.extend(MEMBER_ID, LOAN_ID)).rejects.toThrow(
        new ConflictException(
          'Izposoje ni mogoče več podaljšati, dosežena sta 2 podaljšanji.',
        ),
      );
      expect(tx.loan.update).not.toHaveBeenCalled();
    });

    it('AC4b: zamujena izposoja vrne 409 in roka ne spremeni', async () => {
      const { service, tx } = extendSetup({
        loan: {
          id: LOAN_ID,
          dueDate: toDbDate('2026-10-11'),
          extensionCount: 0,
          copy: { bookId: book.id },
        },
      });

      await expect(service.extend(MEMBER_ID, LOAN_ID)).rejects.toThrow(
        new ConflictException(
          'Zamujene izposoje ni mogoče podaljšati. Knjigo vrni v knjižnici.',
        ),
      );
      expect(tx.loan.update).not.toHaveBeenCalled();
    });
  });

  describe('loans', () => {
    it('vrne števec, mejo in razlog, zakaj podaljšanje ni mogoče', async () => {
      const { service, prisma } = setup({
        dueDates: ['2026-10-07', '2026-10-20'],
      });
      prisma.reservation.groupBy.mockResolvedValue([
        { bookId: book.id, _count: { _all: 1 } },
      ]);

      await expect(service.loans(MEMBER_ID)).resolves.toMatchObject([
        { extensionCount: 0, maxExtensions: 2, extensionBlockedBy: 'OVERDUE' },
        {
          extensionCount: 0,
          maxExtensions: 2,
          extensionBlockedBy: 'WAITING_RESERVATION',
        },
      ]);
      expect(prisma.reservation.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            bookId: { in: [book.id, book.id] },
            status: 'WAITING',
            memberId: { not: MEMBER_ID },
          },
        }),
      );
    });

    it('brez izposoj ne sprašuje po rezervacijah', async () => {
      const { service, prisma } = setup();

      await expect(service.loans(MEMBER_ID)).resolves.toEqual([]);
      expect(prisma.reservation.groupBy).not.toHaveBeenCalled();
    });
  });
});
