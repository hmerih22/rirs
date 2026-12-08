---
name: pisanje-testov
description: Navodila za pisanje testov po konvencijah projekta (enotni in e2e testi backenda z Jestom, testi frontenda z node:test). Uporabi, kadar pišeš ali popravljaš teste, dodajaš novo funkcionalnost ali poslovno pravilo, ali kadar uporabnik reče »dodaj teste«, »pokrij s testi« ali »test pada«.
---

# Pisanje testov

## Katero vrsto testa napisati

| Kaj testiraš | Vrsta | Kje |
|---|---|---|
| poslovno pravilo, izračun, pomožna funkcija (backend) | enotni | `backend/src/<domena>/<ime>.spec.ts`, ob kodi |
| servis z dostopom do baze | enotni z mockom Prisme | `backend/src/<domena>/<domena>.service.spec.ts` |
| končna točka API, vloge, validacija, transakcije | e2e | `backend/test/<domena>.e2e-spec.ts` |
| funkcija brez React komponente (frontend) | `node:test` | `frontend/tests/<ime>.test.ts` |

Vsak kriterij sprejemljivosti (`US-xx ACy`) ima vsaj en test.

## Splošna pravila

- Opisi `describe` in `it` so **v slovenščini** in povedo pričakovano vedenje: `it('zavrne izposojo, če ima član 5 izposoj', ...)`.
- E2E `describe` se začne z uporabniško zgodbo: `describe('US-07 Upravljanje kataloga: avtorji', ...)`, gnezdeni `describe` s kriterijem: `describe('AC4: brisanje avtorja', ...)`.
- **Nikoli** ne uporabljaj trenutnega datuma (`new Date()`, `Date.now()`). V e2e uporabi `TODAY` iz `test/factories.ts`, v enotnih testih določen datum ali mock `ClockService`.
- Sporočila o napakah preverjaj **dobesedno** (tako kot so v `backend/src/common/messages.ts`).
- En test preverja eno stvar. Brez `it.only`, `describe.only` in `it.skip` v commitu.
- Test, ki pada, popravi tako, da popraviš kodo, ne tako, da spremeniš pričakovanje, razen če je napačno pričakovanje. To vedno povej uporabniku.

## Enotni testi backenda (Jest)

**Čista pravila** (vzorec `src/loans/loan-policy.spec.ts`):
- pripravi en veljaven osnovni kontekst (`const context = {...}`),
- pomožna funkcija spremeni samo podatek, ki ga test preverja: `check(rule, { activeLoans: 5 })`,
- preveri tako uspešen kot neuspešen primer in mejne vrednosti (npr. 4, 5 in 6 izposoj).

**Servisi** (vzorec `src/authors/authors.service.spec.ts`):
- Prisma je zamenjana z objektom `jest.fn()`, servis se ustvari ročno: `new AuthorsService(prisma as unknown as PrismaService)`,
- napake baze simuliraš z `Prisma.PrismaClientKnownRequestError` (kode `P2025`, `P2002`) in preveriš pravo izjemo Nest (`NotFoundException`, `ConflictException`),
- preveri tudi, s kakšnimi argumenti je bila Prisma poklicana (`mock.calls`).

## E2E testi backenda (Jest + Supertest)

Vzorec: `test/authors.e2e-spec.ts`.

- `beforeAll`: `Test.createTestingModule({ imports: [AppModule] })`, `configureApp(app)`, `app.init()`. Če je pomemben datum: `.overrideProvider(ClockService).useValue({ today: () => TODAY })`.
- `beforeEach`: `resetDatabase(prisma)` in nato podatki s funkcijami iz `test/factories.ts` (`createUser`, `login`, `createBookWithCopies`, `createLoan`, `setSettings`). Ne vstavljaj podatkov ročno, če obstaja funkcija.
- `afterAll`: `app.close()`.
- Za vsako končno točko preveri:
  - uspešen odziv (200/201/204) in **stanje v bazi** po klicu (`prisma.<model>.count(...)`),
  - napačen vhod → 400 z dobesednim sporočilom,
  - brez žetona → 401,
  - napačna vloga → **404** (ne 403, US-01 AC5),
  - neobstoječ ID → 404.
- `resetDatabase` izbriše vse tabele in teče samo na bazi `*_test`. Nikoli ga ne kliči drugje in ne spreminjaj preverjanja imena baze.
- Ko v e2e testu ustvarjaš izposojo prek `POST /loans`, pazi na pravila izposoje: član ne sme imeti istega naslova dvakrat, zato za ločeni izposoji uporabi dva klica `createBookWithCopies`.
- Ne piši e2e testov sočasnosti (hkratni klici). V CI so nestabilni. Zaklepe in transakcije preveri z enotnim testom.

## Testi frontenda (node:test)

Vzorec: `frontend/tests/format.test.ts`.

```ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatDate } from "../src/lib/format.ts";
```

- Brez Jesta in brez `@testing-library`. Testiraj čiste funkcije iz `src/lib/` in `src/features/**/` (`format.ts`, `search.ts` …).
- Uvozi imajo končnico **`.ts`** in relativne poti (`../src/...`), ne `@/`.
- Slog frontenda: dvojni narekovaji.

## Zagon

```bash
cd backend && npm test              # enotni (zahteva Node 24.9+)
cd backend && npm run test:e2e      # e2e (zahteva bazo librarium_test in .env.test)
cd frontend && npm test             # frontend
```

S pokritostjo: `npm run test:cov` v obeh mapah. Pred oddajo morajo biti vsi zeleni (glej `AGENTS.md`).