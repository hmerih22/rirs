import type { ExtensionRule } from "./types";

// US-08: samo besedila za prikaz; ali je podaljšanje mogoče, odloči backend

// »Podaljšano 1 od 2«
export function extensionCountLabel({
  extensionCount,
  maxExtensions,
}: {
  extensionCount: number;
  maxExtensions: number;
}) {
  return `Podaljšano ${extensionCount} od ${maxExtensions}`;
}

const blockedLabels: Record<ExtensionRule, string> = {
  OVERDUE: "Ni mogoče: zamujena",
  MAX_EXTENSIONS: "Največ podaljšanj",
  WAITING_RESERVATION: "Ni mogoče: čakajoča rezervacija",
};

// besedilo gumba: »Podaljšaj« ali razlog, zakaj ni aktiven
export function extendButtonLabel(blockedBy: ExtensionRule | null) {
  return blockedBy ? blockedLabels[blockedBy] : "Podaljšaj";
}
