import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  extendButtonLabel,
  extensionCountLabel,
} from "../src/features/me/extension.ts";

describe("US-08 extensionCountLabel", () => {
  it("AC1, AC2: izpiše število opravljenih podaljšanj in mejo", () => {
    assert.equal(
      extensionCountLabel({ extensionCount: 0, maxExtensions: 2 }),
      "Podaljšano 0 od 2",
    );
    assert.equal(
      extensionCountLabel({ extensionCount: 1, maxExtensions: 2 }),
      "Podaljšano 1 od 2",
    );
    assert.equal(
      extensionCountLabel({ extensionCount: 2, maxExtensions: 2 }),
      "Podaljšano 2 od 2",
    );
  });
});

describe("US-08 extendButtonLabel", () => {
  it("brez ovire je gumb »Podaljšaj«", () => {
    assert.equal(extendButtonLabel(null), "Podaljšaj");
  });

  it("AC3: po zadnjem podaljšanju »Največ podaljšanj«", () => {
    assert.equal(extendButtonLabel("MAX_EXTENSIONS"), "Največ podaljšanj");
  });

  it("AC4: zamujena izposoja in čakajoča rezervacija imata razlog", () => {
    assert.equal(extendButtonLabel("OVERDUE"), "Ni mogoče: zamujena");
    assert.equal(
      extendButtonLabel("WAITING_RESERVATION"),
      "Ni mogoče: čakajoča rezervacija",
    );
  });
});
