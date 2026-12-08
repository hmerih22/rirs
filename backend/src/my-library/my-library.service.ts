import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { bookWithAuthors } from '../books/dto/book.dto';
import { ClockService } from '../common/clock.service';
import { dateInLjubljana, fromDbDate, toDbDate } from '../common/dates';
import { Messages } from '../common/messages';
import { formatCents } from '../common/money';
import { FineCalculator } from '../fines/fine-calculator';
import { LoanStatus, ReservationStatus } from '../generated/prisma/client';
import { MembersService } from '../members/members.service';
import { PrismaService } from '../prisma/prisma.service';
import { MyReservationDto } from '../reservations/dto/reservation.dto';
import { ACTIVE_RESERVATION } from '../reservations/reservation-policy';
import { ReservationQueueService } from '../reservations/reservation-queue.service';
import { SettingsService } from '../settings/settings.service';
import { BookRefDto } from './dto/book-ref.dto';
import { ExtensionDto } from './dto/extension.dto';
import { MyLoanDto } from './dto/my-loan.dto';
import { MyReservationItemDto } from './dto/my-reservation-item.dto';
import { MySummaryDto } from './dto/my-summary.dto';
import { ExtensionPolicy } from './extension-policy';
import { loanDeadline } from './loan-deadline';

// US-06 AC5: člana vedno določi žeton, zato podatkov drugih članov ni mogoče zahtevati
@Injectable()
export class MyLibraryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly clock: ClockService,
    private readonly fines: FineCalculator,
    private readonly members: MembersService,
    private readonly queue: ReservationQueueService,
    private readonly extensions: ExtensionPolicy,
  ) {}

  async loans(memberId: string): Promise<MyLoanDto[]> {
    const [settings, loans] = await Promise.all([
      this.settings.get(),
      this.prisma.loan.findMany({
        where: { memberId, status: { not: LoanStatus.RETURNED } },
        include: { copy: { include: { book: { include: bookWithAuthors } } } },
        orderBy: [{ dueDate: 'asc' }, { loanedOn: 'asc' }, { id: 'asc' }],
      }),
    ]);

    const waiting = await this.waitingReservationsOfOthers(
      memberId,
      loans.map((loan) => loan.copy.bookId),
    );

    // zamujenost se v MVP izračuna ob branju, status OVERDUE se ne nastavlja
    const today = this.clock.today();
    return loans.map((loan) => {
      const dueDate = fromDbDate(loan.dueDate);
      const fine = this.fines.calculate(dueDate, today, settings);
      return {
        id: loan.id,
        book: BookRefDto.from(loan.copy.book),
        loanedOn: fromDbDate(loan.loanedOn),
        dueDate,
        ...loanDeadline(dueDate, today),
        overdueDays: fine.overdueDays,
        fine: formatCents(fine.fineCents),
        extensionCount: loan.extensionCount,
        maxExtensions: settings.maxExtensions,
        // ista pravila kot pri podaljšanju, frontend samo prikaže razlog
        extensionBlockedBy: this.extensions.violation(
          {
            dueDate,
            today,
            extensionCount: loan.extensionCount,
            waitingReservationsOfOthers: waiting.get(loan.copy.bookId) ?? 0,
          },
          settings,
        ),
      };
    });
  }

  // US-08: preverjanje in premik roka v eni transakciji (ADR 0011)
  async extend(memberId: string, loanId: string): Promise<ExtensionDto> {
    return this.prisma.$transaction(async (tx) => {
      // dve sočasni podaljšanji iste izposoje se izvedeta zaporedno,
      // zato števec podaljšanj ne preskoči meje
      await tx.$queryRaw`SELECT id FROM loan WHERE id = ${loanId}::uuid FOR UPDATE`;

      // US-08 AC5: tuja ali vrnjena izposoja se obnaša, kot da ne obstaja
      const loan = await tx.loan.findFirst({
        where: { id: loanId, memberId, status: { not: LoanStatus.RETURNED } },
        include: { copy: { select: { bookId: true } } },
      });
      if (!loan) throw new NotFoundException(Messages.loans.notFound);

      const [settings, waiting] = await Promise.all([
        this.settings.get(),
        tx.reservation.count({
          where: {
            bookId: loan.copy.bookId,
            status: ReservationStatus.WAITING,
            memberId: { not: memberId },
          },
        }),
      ]);
      const dueDate = fromDbDate(loan.dueDate);
      const rule = this.extensions.violation(
        {
          dueDate,
          today: this.clock.today(),
          extensionCount: loan.extensionCount,
          waitingReservationsOfOthers: waiting,
        },
        settings,
      );
      // izjema prekine transakcijo, rok ostane nespremenjen
      if (rule) {
        throw new ConflictException(this.extensions.message(rule, settings));
      }

      const updated = await tx.loan.update({
        where: { id: loanId },
        data: {
          dueDate: toDbDate(this.extensions.newDueDate(dueDate, settings)),
          extensionCount: { increment: 1 },
        },
      });
      return ExtensionDto.from(updated, settings.maxExtensions);
    });
  }

  // število čakajočih rezervacij drugih bralcev po naslovih
  private async waitingReservationsOfOthers(
    memberId: string,
    bookIds: string[],
  ): Promise<Map<string, number>> {
    if (bookIds.length === 0) return new Map();
    const groups = await this.prisma.reservation.groupBy({
      by: ['bookId'],
      where: {
        bookId: { in: bookIds },
        status: ReservationStatus.WAITING,
        memberId: { not: memberId },
      },
      _count: { _all: true },
    });
    return new Map(groups.map((group) => [group.bookId, group._count._all]));
  }

  async reservations(memberId: string): Promise<MyReservationItemDto[]> {
    const reservations = await this.prisma.reservation.findMany({
      where: { memberId, status: { in: ACTIVE_RESERVATION } },
      include: { book: { include: bookWithAuthors } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const positions = await this.queue.positions(
      this.prisma,
      reservations.map((reservation) => reservation.id),
    );
    return reservations.map((reservation) => ({
      ...MyReservationDto.from(reservation, positions),
      book: BookRefDto.from(reservation.book),
      reservedOn: dateInLjubljana(reservation.createdAt),
    }));
  }

  async summary(memberId: string): Promise<MySummaryDto> {
    const [settings, account, activeReservations] = await Promise.all([
      this.settings.get(),
      this.members.account(memberId),
      this.prisma.reservation.count({
        where: { memberId, status: { in: ACTIVE_RESERVATION } },
      }),
    ]);
    return {
      today: this.clock.today(),
      activeLoans: account.activeLoans.length,
      maxActiveLoans: settings.maxActiveLoans,
      activeReservations,
      maxActiveReservations: settings.maxActiveReservations,
      unpaidFine: formatCents(account.unpaidFineCents),
      fineLimit: formatCents(settings.fineLimitCents),
      // enako kot pri izposoji: ovira je samo zamudnina, višja od meje
      borrowingBlocked: account.unpaidFineCents > settings.fineLimitCents,
    };
  }
}
