import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { formatChange, SETTING_LABELS, settingLabel } from "../src/features/settings/labels.ts";

describe("SETTING_LABELS", () => {
  it("vsebuje vseh 8 pravil v vrstnem redu iz specifikacije (US-15 AC1)", () => {
    assert.deepEqual(
      SETTING_LABELS.map(({ field }) => field),
      [
        "loanPeriodDays",
        "finePerDay",
        "maxActiveLoans",
        "fineLimit",
        "maxExtensions",
        "extensionDays",
        "pickupDays",
        "maxActiveReservations",
      ],
    );
  });

  it("vrne oznako polja", () => {
    assert.equal(settingLabel("pickupDays"), "Rok prevzema rezervacije (dni)");
  });
});

describe("formatChange", () => {
  it("zapiše prejšnjo in novo vrednost (US-15 AC4)", () => {
    assert.equal(
      formatChange({ field: "loanPeriodDays", previous: "21", current: "30" }),
      "Rok izposoje (dni): 21 → 30",
    );
  });

  it("manjkajočo prejšnjo vrednost prikaže kot pomišljaj", () => {
    assert.equal(
      formatChange({ field: "maxExtensions", previous: "", current: "2" }),
      "Največ podaljšanj: – → 2",
    );
  });
});
