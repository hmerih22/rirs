import {
  ExtensionContext,
  ExtensionPolicy,
  ExtensionRule,
} from './extension-policy';

const settings = { extensionDays: 7, maxExtensions: 2 };

const context: ExtensionContext = {
  dueDate: '2026-10-20',
  today: '2026-10-12',
  extensionCount: 0,
  waitingReservationsOfOthers: 0,
};

const policy = new ExtensionPolicy();

function check(
  overrides: Partial<ExtensionContext>,
  rules: { maxExtensions: number } = settings,
) {
  return policy.violation({ ...context, ...overrides }, rules);
}

describe('ExtensionPolicy', () => {
  describe('AC1: podaljšanje aktivne izposoje', () => {
    it('dovoli podaljšanje aktivne izposoje brez podaljšanj', () => {
      expect(check({})).toBeNull();
    });

    it('nov rok je trenutni rok plus 7 dni, ne današnji dan plus 7', () => {
      expect(policy.newDueDate('2026-10-20', settings)).toBe('2026-10-27');
    });

    it('število dni vzame iz nastavitev', () => {
      expect(policy.newDueDate('2026-10-20', { extensionDays: 10 })).toBe(
        '2026-10-30',
      );
    });
  });

  describe('AC2, AC3: največ podaljšanj', () => {
    it('dovoli 1 podaljšanje in zavrne 2 pri meji 2', () => {
      expect(check({ extensionCount: 1 })).toBeNull();
      expect(check({ extensionCount: 2 })).toBe(ExtensionRule.MAX_EXTENSIONS);
    });

    it('mejo vzame iz nastavitev: pri meji 1 zavrne že 1 podaljšanje', () => {
      expect(check({ extensionCount: 1 }, { maxExtensions: 1 })).toBe(
        ExtensionRule.MAX_EXTENSIONS,
      );
    });

    it('sporočilo o meji je v pravilni slovnični obliki', () => {
      expect(
        policy.message(ExtensionRule.MAX_EXTENSIONS, { maxExtensions: 2 }),
      ).toBe('Izposoje ni mogoče več podaljšati, dosežena sta 2 podaljšanji.');
      expect(
        policy.message(ExtensionRule.MAX_EXTENSIONS, { maxExtensions: 1 }),
      ).toBe('Izposoje ni mogoče več podaljšati, doseženo je 1 podaljšanje.');
    });
  });

  describe('AC4a: čakajoča rezervacija', () => {
    it('zavrne podaljšanje, če naslov čaka drug bralec', () => {
      expect(check({ waitingReservationsOfOthers: 1 })).toBe(
        ExtensionRule.WAITING_RESERVATION,
      );
    });

    it('vrne dobesedno sporočilo', () => {
      expect(policy.message(ExtensionRule.WAITING_RESERVATION, settings)).toBe(
        'Izposoje ni mogoče podaljšati, ker naslov čaka drug bralec.',
      );
    });
  });

  describe('AC4b: zamujena izposoja', () => {
    it('zavrne izposojo z rokom včeraj', () => {
      expect(check({ dueDate: '2026-10-11' })).toBe(ExtensionRule.OVERDUE);
    });

    it('dovoli izposojo z rokom danes', () => {
      expect(check({ dueDate: '2026-10-12' })).toBeNull();
    });

    it('vrne dobesedno sporočilo', () => {
      expect(policy.message(ExtensionRule.OVERDUE, settings)).toBe(
        'Zamujene izposoje ni mogoče podaljšati. Knjigo vrni v knjižnici.',
      );
    });
  });

  it('pri več kršitvah vrne najprej zamudo, nato mejo podaljšanj', () => {
    expect(
      check({
        dueDate: '2026-10-11',
        extensionCount: 2,
        waitingReservationsOfOthers: 1,
      }),
    ).toBe(ExtensionRule.OVERDUE);
    expect(check({ extensionCount: 2, waitingReservationsOfOthers: 1 })).toBe(
      ExtensionRule.MAX_EXTENSIONS,
    );
  });
});
