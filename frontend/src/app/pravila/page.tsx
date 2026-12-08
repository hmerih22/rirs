import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { RequireRole } from "@/features/auth/RequireRole";
import { SettingsForm } from "@/features/settings/SettingsForm";

export const metadata: Metadata = { title: "Pravila" };

// US-15: samo administrator; dostop preveri tudi backend (ADR 0016)
export default function RulesPage() {
  return (
    <RequireRole roles={["ADMIN"]}>
      <PageHeader
        title="Pravila"
        description="Pravila izposoje in rezervacij. Nova pravila veljajo za nove izposoje in rezervacije, roki obstoječih izposoj se ne spremenijo."
      />
      <SettingsForm />
    </RequireRole>
  );
}
