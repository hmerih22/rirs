"use client";

import { Button } from "@/components/Button";
import { extendButtonLabel, extensionCountLabel } from "./extension";
import { useExtendLoan } from "./hooks";
import type { MyLoan } from "./types";

// US-08: podaljšanje izposoje po W-04; onemogočen gumb je samo prikaz,
// pravila ob kliku vedno preveri backend
export function ExtendButton({ loan }: { loan: MyLoan }) {
  const extend = useExtendLoan();
  const blocked = loan.extensionBlockedBy !== null;

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        size="sm"
        disabled={blocked || extend.isPending}
        onClick={() => extend.mutate(loan.id)}
      >
        {extendButtonLabel(loan.extensionBlockedBy)}
        {!blocked && (
          <span className="sr-only"> izposojo {loan.book.title}</span>
        )}
      </Button>
      <span className="text-xs text-zinc-600">{extensionCountLabel(loan)}</span>
      {extend.isSuccess && (
        <p role="status" className="text-right text-xs text-zinc-700">
          {extend.data.message}
        </p>
      )}
      {extend.error && (
        <p role="alert" className="text-right text-xs text-red-700">
          {extend.error.message}
        </p>
      )}
    </div>
  );
}
