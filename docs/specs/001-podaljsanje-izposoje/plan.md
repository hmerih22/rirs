# 001 – Podaljšanje izposoje: tehnični načrt

Vir zahtev: [`spec.md`](spec.md) (US-08). Načrt sledi skillom `nova-api-koncna-tocka`, `nova-stran` in `pisanje-testov`.

## Povzetek

- Nova končna točka `POST /me/loans/:id/extend` v obstoječem modulu `my-library` (bralec, prijavljen).
- Pravila podaljšanja v novem čistem razredu `ExtensionPolicy` (`backend/src/my-library/extension-policy.ts`), brez HTTP in baze, po vzorcu `LoanPolicy` / `ReservationPolicy`.
- Preverjanje in premik roka v eni transakciji z zaklepom vrstice izposoje (ADR 0011).
- `extension_days` in `max_extensions` se bereta prek `SettingsService` (ADR 0013).
- `GET /me/loans` dobi števec podaljšanj, največje število in razlog, zakaj podaljšanje ni mogoče, da frontend samo prikaže stanje gumba (ADR 0010).
- Brez spremembe sheme baze in brez novih paketov.

## 1. Datoteke

### Backend

| Datoteka | Sprememba |
|---|---|
| `src/settings/settings.service.ts` | `Settings` dobi `extensionDays` in `maxExtensions`, v `RULES` vnosa `extension_days` (`positiveInteger`) in `max_extensions` (celo število med 1 in 2, glej poglavje 7). |
| `src/settings/settings.service.spec.ts` | testa za nova ključa (glej poglavje 6). |
| `src/common/messages.ts` | nova skupina `extensions` (besedila v poglavju 2) in `loans.notFound`. |
| `src/my-library/extension-policy.ts` | **nova**: `ExtensionRule`, `ExtensionContext`, `ExtensionPolicy.violation()`. |
| `src/my-library/extension-policy.spec.ts` | **nova**: enotni testi pravil. |
| `src/my-library/my-library.service.ts` | nova metoda `extend(memberId, loanId)`; `loans()` doda polja podaljšanja. |
| `src/my-library/my-library.service.spec.ts` | testi za `extend()` in nova polja v `loans()`. |
| `src/my-library/my-library.controller.ts` | nova metoda `extend` (`POST loans/:id/extend`), `loanIdPipe` (`ParseUUIDPipe`, napaka → 404). |
| `src/my-library/my-library.module.ts` | provider `ExtensionPolicy`. |
| `src/my-library/dto/my-loan.dto.ts` | polja `extensionCount`, `maxExtensions`, `extensionBlockedBy`. |
| `src/my-library/dto/extension.dto.ts` | **nova**: izhod končne točke. |
| `test/factories.ts` | `createLoan` sprejme neobvezen `extensionCount` (privzeto 0). |
| `test/extensions.e2e-spec.ts` | **nova**: e2e za AC1–AC6. |
| `test/my-library.e2e-spec.ts` | preverjanje novih polj v `GET /me/loans`. |

Brez sprememb: `prisma/schema.prisma`, migracije, `prisma/seed-data.ts` (ključa `max_extensions: '2'` in `extension_days: '7'` že obstajata), `package.json`.

### Frontend

| Datoteka | Sprememba |
|---|---|
| `src/features/me/types.ts` | `MyLoan` dobi `extensionCount`, `maxExtensions`, `extensionBlockedBy`; nov tip `ExtensionResult`. |
| `src/features/me/hooks.ts` | `useExtendLoan()` (`useMutation`, invalidira `meKeys.all`). |
| `src/features/me/extension.ts` | **nova**: čiste funkcije za besedila (`extensionCountLabel`, `extendButtonLabel`, `extendedMessage`). |
| `src/features/me/ExtendButton.tsx` | **nova**: gumb, števec in sporočilo uspeha/napake za eno izposojo. |
| `src/features/me/LoanTable.tsx` | nov stolpec *Podaljšanje* po wireframu W-04. |
| `tests/extension.test.ts` | **nova**: testi funkcij iz `extension.ts`. |

Brez sprememb: `src/app/moja-knjiznica/page.tsx` (stran že obstaja), `Header.tsx`.

### Dokumentacija

- `docs/04-arhitektura-in-tehnoloski-sklad.md`: vrstica `POST /izposoje/{id}/podaljsanje` → prava pot `POST /me/loans/{id}/extend`.
- Nov ADR ni potreben: odločitve sledijo ADR 0010, 0011, 0013 in 0016. Izjema je odprto vprašanje 2 spodaj.

## 2. Končna točka API

**`POST /me/loans/:id/extend`** v `MyLibraryController` (`@Controller('me')`, `@Roles(Role.READER)` že na razredu).

Pot je pod `/me`, ker bralec deluje nad svojimi podatki (kot `GET /me/loans`), `LoansController` pa je v celoti omejen na knjižničarja in administratorja.

| | |
|---|---|
| Metoda, pot | `POST /me/loans/{id}/extend`, `@HttpCode(200)` (ne ustvari novega zapisa) |
| Vloga | `READER`. Knjižničar in administrator → 404 (`Messages.access.notFound`, US-01 AC5), brez žetona → 401 (globalna guarda) |
| Vhod | samo `id` v poti, `ParseUUIDPipe` z `exceptionFactory` → 404 (vzorec `reservationIdPipe`). Telesa ni, zato ni vhodnega DTO-ja. Bralca določi žeton (`@CurrentUser()`). |
| Izhod 200 | `ExtensionDto` (glej spodaj) |
| Swagger | `@ApiOperation`, `@ApiOkResponse({ type: ExtensionDto })`, `@ApiNotFoundResponse`, `@ApiConflictResponse`, `@ApiUnauthorizedResponse` (že na razredu) |

**`ExtensionDto`**

```ts
{
  id: string;             // uuid izposoje
  dueDate: string;        // nov rok, YYYY-MM-DD
  extensionCount: number; // po podaljšanju
  maxExtensions: number;  // nastavitev max_extensions
  message: string;        // »Izposoja je podaljšana do 27. 10. 2026.«
}
```

Datum v `message` oblikuje backend (`D. M. LLLL`, kot `formatDate` na frontendu); za to doda pomožno funkcijo `formatSlDate` v `common/dates.ts` s testom v `dates.spec.ts`. Frontend sporočilo prikaže nespremenjeno.

**Napake**

| Status | Primer | Sporočilo (`Messages`) |
|---|---|---|
| 401 | ni žetona ali je neveljaven | `auth.unauthorized` |
| 404 | vloga ni `READER` | `access.notFound` |
| 404 | `id` ni UUID, izposoja ne obstaja, pripada drugemu članu (AC5) ali je že vrnjena | `loans.notFound`: »Izposoja ne obstaja.« |
| 409 | zamujena (AC4b) | `extensions.overdue`: »Zamujene izposoje ni mogoče podaljšati. Knjigo vrni v knjižnici.« |
| 409 | doseženo največ podaljšanj (AC3) | `extensions.maxExtensions(max)`: »Izposoje ni mogoče več podaljšati, dosežena sta 2 podaljšanji.« |
| 409 | čakajoča rezervacija drugega bralca (AC4a) | `extensions.waitingReservation`: »Izposoje ni mogoče podaljšati, ker naslov čaka drug bralec.« |

Tuja izposoja vrne **404**, ne 403 (zahteva 6), ker obstoja tuje izposoje ne razkrivamo. To se razlikuje od preklica rezervacije (`notOwner`, 403), kar je namerno po specifikaciji.

Besedilo uspeha `extensions.extended(date)`: »Izposoja je podaljšana do {datum}.«

`extensions.maxExtensions(max)` sestavi glagol in samostalnik s `plural()` iz `common/plural.ts` (vzorec `Messages.loans.maxLoans`), ker je meja nastavitev:

```ts
`Izposoje ni mogoče več podaljšati, ${plural(max, ['doseženo je', 'dosežena sta', 'dosežena so', 'doseženih je'])} ${max} ${plural(max, ['podaljšanje', 'podaljšanji', 'podaljšanja', 'podaljšanj'])}.`
```

Pri dovoljenih vrednostih (poglavje 4) da »… doseženo je 1 podaljšanje.« (meja 1) oziroma »… dosežena sta 2 podaljšanji.« (meja 2), kar je dobesedno besedilo iz specifikacije. Obliki za 3 in več sta v funkciji zaradi pravilne slovnice, če se meja kasneje razširi (US-15).

## 3. Pravila podaljšanja in transakcija

### `ExtensionPolicy` (`src/my-library/extension-policy.ts`)

```ts
export enum ExtensionRule {
  OVERDUE = 'OVERDUE',
  MAX_EXTENSIONS = 'MAX_EXTENSIONS',
  WAITING_RESERVATION = 'WAITING_RESERVATION',
}

export interface ExtensionContext {
  dueDate: string;               // YYYY-MM-DD
  today: string;                 // iz ClockService
  extensionCount: number;
  waitingReservationsOfOthers: number;
}

// vrne prvo kršeno pravilo ali null; brez HTTP in baze
violation(context, { maxExtensions }: Pick<Settings, 'maxExtensions'>): ExtensionRule | null
message(rule, settings): string   // besedilo iz Messages.extensions
newDueDate(dueDate, { extensionDays }): string  // addDays(dueDate, extensionDays)
```

Vrstni red preverjanja (prvo kršeno pravilo določi sporočilo):

1. **OVERDUE**: `dueDate < today` (enako kot `loanDeadline().isOverdue`; rok danes še ni zamuda).
2. **MAX_EXTENSIONS**: `extensionCount >= maxExtensions`.
3. **WAITING_RESERVATION**: `waitingReservationsOfOthers > 0`.

Zamuda je prva, ker bralcu pove edino možno dejanje (vrni knjigo); tako tudi wireframe pri zamujeni izposoji kaže »Ni mogoče: zamujena«.

Nov rok je **trenutni rok + `extensionDays`** (zahteva 2), ne današnji dan + `extensionDays`. Računa se z `addDays` iz `common/dates.ts`.

### `MyLibraryService.extend(memberId, loanId)`

```
prisma.$transaction(async (tx) => {
  1. SELECT id FROM loan WHERE id = $loanId::uuid FOR UPDATE
     // dve sočasni podaljšanji iste izposoje se izvedeta zaporedno,
     // zato extensionCount ne preskoči meje
  2. loan = tx.loan.findFirst({
       where: { id: loanId, memberId, status: { not: RETURNED } },
       include: { copy: { select: { bookId: true } } },
     })
     ni zapisa → NotFoundException(Messages.loans.notFound)   // AC5, vrnjena, neobstoječa
  3. settings = await this.settings.get()
     waiting = tx.reservation.count({
       where: { bookId: loan.copy.bookId, status: WAITING, memberId: { not: memberId } },
     })
  4. rule = policy.violation({ dueDate, today: clock.today(), extensionCount, waiting }, settings)
     rule → ConflictException(policy.message(rule, settings))   // rok ostane nespremenjen (rollback)
  5. tx.loan.update({
       where: { id: loanId },
       data: { dueDate: toDbDate(newDueDate), extensionCount: { increment: 1 } },
     })
  6. return ExtensionDto
})
```

- Ker so koraki 1–5 v isti transakciji in je vrstica zaklenjena, sta branje števca in zapis atomarna (ADR 0011).
- Pri kršitvi se izjema vrže pred `update`, zato se rok ne spremeni (AC3, AC4a, AC4b).
- Današnji datum iz `ClockService.today()`, nikoli `new Date()`.
- Status `OVERDUE` se v MVP ne nastavlja (glej `loans()`), zato filter `status: { not: RETURNED }` zajame vse odprte izposoje.
- **Znana omejitev:** ustvarjanje rezervacije zaklene samo člana, ne naslova. Če drug bralec rezervira naslov v istem trenutku, kot bralec podaljša, lahko podaljšanje uspe. Tveganje je majhno in sprejemljivo za MVP; popolna rešitev bi zahtevala zaklep knjige tudi v `ReservationsService.create`, kar je izven obsega.

### Podatki za prikaz v `GET /me/loans`

`loans()` za vse izposoje bralca z enim dodatnim poizvedovanjem prešteje čakajoče rezervacije drugih bralcev po naslovih (`reservation.groupBy({ by: ['bookId'], where: { bookId: { in }, status: WAITING, memberId: { not } } })`) in za vsako izposojo pokliče isti `policy.violation()`. Tako je pravilo zapisano enkrat, frontend pa dobi:

```ts
extensionCount: number;
maxExtensions: number;
extensionBlockedBy: 'OVERDUE' | 'MAX_EXTENSIONS' | 'WAITING_RESERVATION' | null;
```

## 4. Branje nastavitev `extension_days` in `max_extensions`

- `SettingsService` že bere vse ključe iz tabele `setting` in jih predpomni. V `Settings` dodamo `extensionDays` (`extension_days`, pravilo `positiveInteger`) in `maxExtensions` (`max_extensions`, novo pravilo `integerInRange(1, 2)`; vrednost `0`, `3` ali `abc` je neveljavna in `parseSettings` javi napako z opisom »celo število od 1 do 2«). Razlog za zgornjo mejo je v poglavju 7.
- Servis ju dobi s `this.settings.get()`, pravila pa jih prejmejo kot argument (`Pick<Settings, ...>`), zato v kodi ni konstant 7 in 2.
- Ključa sta v `DEFAULT_SETTINGS` (`prisma/seed-data.ts`). `setSettings()` v e2e ju zapiše samodejno in ju lahko nadomesti (npr. `{ max_extensions: '1' }`).
- **Posledica:** `parseSettings` zavrne nastavitve, če ključ manjka. Na bazi, kjer seed teh dveh ključev še ni zapisal, bi padla tudi izposoja in Moja knjižnica. Pred namestitvijo zato na vseh okoljih poženemo `npm run db:seed` (zapiše samo manjkajoče ključe). To zapišemo v opis pull requesta.

## 5. Uporabniški vmesnik Moja knjižnica

Po wireframu W-04 (`docs/wireframes/moja-knjiznica.png`) dobi tabela *Izposoje* zadnji stolpec **Podaljšanje**, poravnan desno.

**`ExtendButton.tsx`** (`"use client"`, ena vrstica, vzorec `ReservationRow`):

- Pod gumbom ali ob njem je števec iz `extensionCountLabel(loan)`: »Podaljšano 1 od 2« (zahteva 3). Pri 0 podaljšanjih »Podaljšano 0 od 2«.
- Gumb `Button variant="secondary" size="sm"`, besedilo iz `extendButtonLabel(loan.extensionBlockedBy)`:

  | `extensionBlockedBy` | gumb | stanje |
  |---|---|---|
  | `null` | »Podaljšaj« | aktiven |
  | `MAX_EXTENSIONS` | »Največ podaljšanj« | `disabled` (AC3) |
  | `OVERDUE` | »Ni mogoče: zamujena« | `disabled` (W-04) |
  | `WAITING_RESERVATION` | »Ni mogoče: čakajoča rezervacija« | `disabled` |

  `sr-only` dodatek »izposojo {naslov}« kot pri gumbu *Prekliči*. Med klicem `disabled={extend.isPending}`.
- Onemogočen gumb je samo prikaz; backend pravila preveri vedno znova (ADR 0010).
- Ob uspehu: `<p role="status">` s `data.message` (»Izposoja je podaljšana do 27. 10. 2026.«).
- Ob napaki (npr. medtem nastala rezervacija): `<p role="alert" className="mt-1 text-red-700">` z `error.message` iz backenda.
- `useExtendLoan()` v `onSettled` invalidira `meKeys.all`, da se osvežijo rok, »Še N dni«, števec in stanje gumba (tudi ob napaki, ker je zavrnitev lahko posledica zastarelih podatkov, kot pri rezervacijah).
- Na ozkem zaslonu ostane stolpec viden (brez `wide`), ker je gumb dejanje.

**`extension.ts`** vsebuje samo besedila in preslikavo razloga v oznako, ne pravil: nič se ne računa iz datumov ali nastavitev.

## 6. Testi po kriterijih sprejemljivosti

### Enotni: `src/my-library/extension-policy.spec.ts`

Osnovni kontekst: `{ dueDate: '2026-10-20', today: '2026-10-12', extensionCount: 0, waitingReservationsOfOthers: 0 }`, nastavitve `{ maxExtensions: 2, extensionDays: 7 }`, pomožna `check(overrides)`.

| Test (`it`) | AC |
|---|---|
| dovoli podaljšanje aktivne izposoje brez podaljšanj | AC1 |
| nov rok je trenutni rok plus 7 dni (20. 10. → 27. 10.), ne današnji dan plus 7 | AC1, zahteva 2 |
| število dni vzame iz nastavitev (`extensionDays: 10` → 30. 10.) | zahteva 7 |
| dovoli 1 podaljšanje, zavrne 2 pri meji 2 (meja 1, 2) | AC2, AC3 |
| mejo vzame iz nastavitev (`maxExtensions: 1` zavrne že 1 podaljšanje) in jo izpiše v sporočilu | AC3, zahteva 7 |
| sporočilo o meji je v pravilni obliki: »doseženo je 1 podaljšanje«, »dosežena sta 2 podaljšanji« | AC3 |
| zavrne izposojo z rokom včeraj, dovoli z rokom danes | AC4b |
| zavrne ob čakajoči rezervaciji drugega bralca | AC4a |
| pri več kršitvah vrne najprej OVERDUE, nato MAX_EXTENSIONS | vrstni red |
| `message()` vrne dobesedna besedila iz specifikacije | sporočila |

### Enotni: `src/my-library/my-library.service.spec.ts` (Prisma kot `jest.fn()`)

| Test | AC |
|---|---|
| `extend` zaklene vrstico izposoje (`$queryRaw` s `FOR UPDATE`) pred branjem in posodobitvijo (vrstni red klicev v `mock.invocationCallOrder`); edini test sočasnosti, e2e ga nima | ADR 0011 |
| `extend` išče izposojo z `memberId` iz žetona in brez `RETURNED`; brez zapisa vrže `NotFoundException` | AC5 |
| `extend` šteje samo rezervacije `WAITING` drugih članov za isti naslov (argumenti `count`) | AC4a |
| ob kršitvi vrže `ConflictException` in ne kliče `loan.update` | AC3, AC4 |
| ob uspehu kliče `update` z novim rokom in `extensionCount: { increment: 1 }` | AC1 |
| `loans()` vrne `extensionCount`, `maxExtensions` in `extensionBlockedBy` | zahteva 3, 4 |

### Enotni: `src/settings/settings.service.spec.ts`, `src/common/dates.spec.ts`

- prebere `extension_days` in `max_extensions` kot števili; zavrne `0`, `-1` in `abc`; javi manjkajoč ključ.
- `max_extensions` sprejme `1` in `2`, zavrne `3` (znana omejitev, poglavje 7).
- `formatSlDate('2026-10-27')` → `27. 10. 2026`.

### E2E: `test/extensions.e2e-spec.ts`

`describe('US-08 Podaljšanje izposoje')`, `ClockService` nadomeščen s `TODAY = '2026-10-12'`, v `beforeEach` `resetDatabase`, `setSettings`, `createUser`, `createBookWithCopies`, `createLoan` (z novim `extensionCount`). Za vsak primer zavrnitve preverimo tudi, da sta `dueDate` in `extensionCount` v bazi nespremenjena.

| `describe` / `it` | Pričakovano |
|---|---|
| **AC1** podaljša izposojo z rokom 20. 10. in 0 podaljšanji | 200, `dueDate: '2026-10-27'`, `extensionCount: 1`, `message` dobesedno; v bazi rok 27. 10., števec 1 |
| **AC2** podaljša izposojo z 1 podaljšanjem | 200, `extensionCount: 2`; `GET /me/loans` vrne `extensionCount: 2`, `extensionBlockedBy: 'MAX_EXTENSIONS'` |
| **AC3** zavrne izposojo z 2 podaljšanjema | 409, sporočilo o največ podaljšanjih; rok v bazi nespremenjen |
| AC3 meja iz nastavitev: pri `max_extensions = '1'` zavrne drugo podaljšanje | 409 |
| zahteva 7: pri `extension_days = '14'` rok 20. 10. → 3. 11. | 200 |
| **AC4a** zavrne, če naslov čaka drug bralec (`WAITING`) | 409, sporočilo o rezervaciji; rok nespremenjen |
| AC4a ne upošteva preklicane ali potekle rezervacije | 200 |
| **AC4b** zavrne zamujeno izposojo (rok 11. 10.) | 409, sporočilo o zamudi; rok nespremenjen |
| AC4b dovoli izposojo z rokom danes (12. 10.) | 200 |
| **AC5** tuja izposoja | 404 `Izposoja ne obstaja.`; tuja izposoja nespremenjena |
| AC5 vrnjena izposoja, neobstoječ UUID, neveljaven id (`abc`) | 404 |
| **AC6** knjižničar | 404 `Ta stran ne obstaja` |
| AC6 administrator | 404 |
| AC6 brez žetona | 401 |

### E2E: `test/my-library.e2e-spec.ts`

- `GET /me/loans` vrne `extensionCount`, `maxExtensions` in pravilen `extensionBlockedBy` za aktivno, zamujeno, izčrpano in rezervirano izposojo.

### Frontend: `tests/extension.test.ts` (`node:test`)

| Test | AC |
|---|---|
| `extensionCountLabel` vrne »Podaljšano 0 od 2«, »Podaljšano 1 od 2«, »Podaljšano 2 od 2« | AC1, AC2 |
| `extendButtonLabel(null)` → »Podaljšaj«, `MAX_EXTENSIONS` → »Največ podaljšanj«, `OVERDUE` → »Ni mogoče: zamujena« | AC3, AC4b |

### Brskalnik (MCP Playwright)

Z demo bralcem na `http://localhost:3000/moja-knjiznica`: klik *Podaljšaj* (nov rok in »Podaljšano 1 od 2«), drugo podaljšanje (gumb »Največ podaljšanj«, onemogočen), zamujena izposoja (»Ni mogoče: zamujena«), posnetek zaslona. Če demo podatki nimajo primernih izposoj, jih pripravimo v lokalni bazi, ne v seedu.

### Zagon pred oddajo

```bash
cd backend && npm run lint && npm test && npm run build && npm run test:e2e
cd frontend && npm run lint && npm test && npm run build
```

## 7. Odločitve in znane omejitve

Potrjeno z uporabnikom 8. 12. 2026.

### Odločitve

1. **Besedilo o največ podaljšanjih:** sporočilo se sestavi s `plural()` (poglavje 2). Specifikacija je popravljena na slovnično pravilno »dosežena sta 2 podaljšanji«.
2. **Meja `max_extensions`:** `SettingsService` sprejme samo celo število med 1 in 2 (poglavje 4).
3. **Gumb pri čakajoči rezervaciji:** onemogočen z oznako »Ni mogoče: čakajoča rezervacija« (poglavje 5).
4. **Brez e2e testa sočasnosti:** dva hkratna klica bi bila v CI lahko nestabilna. Zaklep vrstice izposoje pokriva enotni test v `my-library.service.spec.ts` (poglavje 6).

### Znane omejitve

- **`max_extensions` največ 2.** Migracija `20261030184006_add_loan_check_constraints` ima `CHECK (extension_count BETWEEN 0 AND 2)`. Če bi nastavitev dovolila več kot 2, bi tretje podaljšanje padlo v bazi (500 namesto 409). Zato `SettingsService` zavrne `max_extensions` zunaj 1–2, in nastavitev je v resnici nastavljiva samo v tem razponu (zahteva 7 je izpolnjena delno). Razširitev zahteva novo migracijo in ADR ter sodi k US-15.
- **Sočasna rezervacija:** podaljšanje in nastanek rezervacije drugega bralca v istem trenutku nista zaporedna (poglavje 3), zato lahko podaljšanje uspe kljub rezervaciji. Sprejemljivo za MVP.
- **Zaklep vrstice izposoje** ni preverjen v e2e, samo z enotnim testom (vrstni red klicev). Pravilnost pod obremenitvijo se zanaša na semantiko `SELECT … FOR UPDATE` v PostgreSQL.
