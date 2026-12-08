import { Injectable } from '@nestjs/common';
import { addDays } from '../common/dates';
import { Messages } from '../common/messages';
import { Settings } from '../settings/settings.service';

export enum ExtensionRule {
  OVERDUE = 'OVERDUE',
  MAX_EXTENSIONS = 'MAX_EXTENSIONS',
  WAITING_RESERVATION = 'WAITING_RESERVATION',
}

export interface ExtensionContext {
  // datumi so koledarski dnevi v Ljubljani (YYYY-MM-DD)
  dueDate: string;
  today: string;
  extensionCount: number;
  // rezervacije WAITING drugih bralcev za isti naslov
  waitingReservationsOfOthers: number;
}

// pravila podaljšanja (US-08) brez HTTP in baze; vrstni red je pomemben, ker
// bralec vidi razlog prvega kršenega pravila, zamuda je prva, ker je edina
// rešitev vračilo knjige
@Injectable()
export class ExtensionPolicy {
  violation(
    context: ExtensionContext,
    { maxExtensions }: Pick<Settings, 'maxExtensions'>,
  ): ExtensionRule | null {
    // rok danes še ni zamuda, enako kot loanDeadline
    if (context.dueDate < context.today) return ExtensionRule.OVERDUE;
    if (context.extensionCount >= maxExtensions) {
      return ExtensionRule.MAX_EXTENSIONS;
    }
    if (context.waitingReservationsOfOthers > 0) {
      return ExtensionRule.WAITING_RESERVATION;
    }
    return null;
  }

  message(
    rule: ExtensionRule,
    { maxExtensions }: Pick<Settings, 'maxExtensions'>,
  ): string {
    switch (rule) {
      case ExtensionRule.OVERDUE:
        return Messages.extensions.overdue;
      case ExtensionRule.MAX_EXTENSIONS:
        return Messages.extensions.maxExtensions(maxExtensions);
      case ExtensionRule.WAITING_RESERVATION:
        return Messages.extensions.waitingReservation;
    }
  }

  // US-08 AC1: od trenutnega roka, ne od današnjega dne
  newDueDate(
    dueDate: string,
    { extensionDays }: Pick<Settings, 'extensionDays'>,
  ): string {
    return addDays(dueDate, extensionDays);
  }
}
