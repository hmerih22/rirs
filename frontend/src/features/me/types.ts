import type { AuthorName } from "@/features/catalog/types";
import type { MyReservation } from "@/features/reservations/types";

export interface BookRef {
  id: string;
  title: string;
  authors: AuthorName[];
}

// zamujenost in zamudnino izračuna backend glede na današnji dan
export interface MyLoan {
  id: string;
  book: BookRef;
  loanedOn: string;
  dueDate: string;
  daysLeft: number;
  isOverdue: boolean;
  overdueDays: number;
  fine: string;
  dueSoon: boolean;
  // US-08: pravila podaljšanja preveri backend, frontend prikaže razlog
  extensionCount: number;
  maxExtensions: number;
  extensionBlockedBy: ExtensionRule | null;
}

export type ExtensionRule = "OVERDUE" | "MAX_EXTENSIONS" | "WAITING_RESERVATION";

// odgovor POST /me/loans/{id}/extend
export interface ExtensionResult {
  id: string;
  dueDate: string;
  extensionCount: number;
  maxExtensions: number;
  message: string;
}

export interface MyReservationItem extends MyReservation {
  book: BookRef;
  reservedOn: string;
}

export interface MySummary {
  today: string;
  activeLoans: number;
  maxActiveLoans: number;
  activeReservations: number;
  maxActiveReservations: number;
  unpaidFine: string;
  fineLimit: string;
  // zamudnina je nad mejo fine_limit
  borrowingBlocked: boolean;
}
