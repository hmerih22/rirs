# AGENTS.md

Navodila za AI agente, ki delajo v tem repozitoriju. Projekt je **Librarium**: spletni sistem za izposojo, rezervacije in zamudnine v knjižnici.

## Ukazi

Predpogoj: Node.js 22 (`.nvmrc`), za enotne teste backenda Node 24.9+ (glej Testi). Docker za lokalno bazo.

```bash
cp .env.example .env            # enkrat; nastavi JWT_SECRET in ADMIN_PASSWORD
docker compose up -d db         # samo baza PostgreSQL v Dockerju
```

| Namen | Backend (`cd backend`) | Frontend (`cd frontend`) |
|---|---|---|
| namestitev | `npm ci` | `npm ci` |
| migracije baze | `npx prisma migrate deploy` | – |
| demo podatki | `npm run db:seed` | – |
| razvojni strežnik | `npm run start:dev` (:3001, Swagger na `/docs`) | `npm run dev` (:3000) |
| lint | `npm run lint` (`npm run lint:fix` popravi) | `npm run lint` |
| gradnja | `npm run build` | `npm run build` |
| enotni testi | `npm test` | `npm test` |
| testi s pokritostjo | `npm run test:cov` | `npm run test:cov` |
| e2e testi | `npm run test:e2e` | – |

Celoten sistem v Dockerju: `docker compose up --build`, nato `docker compose run --rm seed`.

### Testi

- Enotni testi backenda potrebujejo **Node 24.9+**, ker je NestJS 12 ES modul. Na Node 22 se 17 testnih datotek ne naloži (`Must use import to load ES Module`). CI jih poganja na Node 24.
- E2E testi praznijo tabele, zato tečejo **samo** na bazi, katere ime se konča z `_test`. V korenu ustvari `.env.test` z `DATABASE_URL=postgresql://librarium:librarium@localhost:5432/librarium_test?schema=librarium`.
- Testi frontenda so v `frontend/tests/*.test.ts` in tečejo z vgrajenim `node:test` (brez Jesta). Uvozi uporabljajo končnico `.ts`.

## Struktura

```
backend/                 NestJS 12 REST API
  src/<domena>/          modul na domeno: *.module.ts, *.controller.ts, *.service.ts, dto/, *.spec.ts
  src/common/            skupne pomožne funkcije, guardi, filtri, ura (ClockService)
  src/generated/prisma/  ustvarjen odjemalec Prisma (ni v gitu, ne urejaj)
  prisma/schema.prisma   podatkovni model
  prisma/migrations/     migracije baze
  prisma/seed*.ts        demo podatki
  test/                  e2e testi (*.e2e-spec.ts)
frontend/                Next.js 16 (App Router), React 19, Tailwind CSS 4
  src/app/               strani (katalog, knjige/[id], pult, moja-knjiznica, prijava)
  src/features/<domena>/ komponente, hooks.ts (TanStack Query), keys.ts, types.ts
  src/components/        skupne UI komponente (Button, Input, Alert …)
  src/lib/               api.ts (klici API), format.ts
  src/stores/            Zustand (auth-store.ts)
  tests/                 testi node:test
docs/                    dokumentacija projekta
db/init/                 SQL ob prvem zagonu baze v Dockerju
.github/workflows/       CI/CD (lint, build, test, deploy na Render)
```

## Dokumentacija: kdaj jo prebrati

| Dokument | Preberi, ko … |
|---|---|
| `docs/02-funkcionalnost-in-obseg.md` | dodajaš ali spreminjaš funkcionalnost (kaj je MVP, kaj ni v obsegu) |
| `docs/03-podatkovni-model.md` | spreminjaš entitete, polja ali povezave |
| `docs/04-arhitektura-in-tehnoloski-sklad.md` | dodajaš API končno točko ali spreminjaš komunikacijo med deli |
| `docs/05-uporabniske-zgodbe.md` | implementiraš uporabniško zgodbo; kriteriji sprejemljivosti so tam (npr. US-02 AC1) |
| `docs/06-wireframes.md`, `docs/wireframes/` | delaš na uporabniškem vmesniku |
| `docs/adr/` | odločitev se dotika arhitekture, poslovnih pravil ali tehnologije. Pred spremembo preveri, ali obstaja ADR. Nova odločitev → nov ADR po `docs/adr/adr-template.md` |
| `docs/07-pregled-projekta.md` | želiš znane pomanjkljivosti projekta |

Pomembni ADR-ji: `0010` poslovna pravila so v backendu, `0011` izposoja in vračilo v transakciji, `0013` pravila izposoje so v bazi (`settings`), `0016` nadzor dostopa po vlogah na backendu.

## Konvencije

- **Jezik:** komentarji, sporočila za uporabnika, dokumentacija in commit sporočila so v **slovenščini**. Imena v kodi (spremenljivke, funkcije, razredi, poti API) so v **angleščini**.
- **Datoteke:** moduli TypeScript v `kebab-case` (`loan-policy.ts`), React komponente v `PascalCase` (`BookList.tsx`), testi kot `*.spec.ts` (backend), `*.e2e-spec.ts` (e2e) in `*.test.ts` (frontend).
- **Slog:** backend uporablja enojne narekovaje in vejice na koncu (Prettier, `backend/.prettierrc`), frontend dvojne narekovaje. Ne formatiraj ročno, poženi `npm run lint:fix` v backendu.
- **Poslovna pravila** (izposoja, zamudnine, čakalna vrsta) so samo v backendu, v ločenih razredih (`loan-policy.ts`, `fine-calculator.ts`, `reservation-policy.ts`). Frontend jih ne podvaja.
- **Datumi:** ne beri `new Date()` v domenski logiki, uporabi `ClockService` ali funkcije iz `src/common/dates.ts`, da jih testi lahko določijo.
- **Vhod API:** validacija z DTO in `class-validator`, dostop z `JwtAuthGuard` in `RolesGuard`.
- **Frontend podatki:** klici API prek `src/lib/api.ts`, stanje strežnika s TanStack Query (`hooks.ts`, ključi v `keys.ts`).
- **Novo poslovno pravilo ali storitev** dobi enotne teste ob kodi (`*.spec.ts`).
- **Delovna mapa:** ostani v korenu repozitorija. Ukaze za posamezen del poganjaj z `npm --prefix backend run lint` ali `(cd backend && npm test)`, ne s trajnim `cd`.
- **Urejanje datotek:** uporabljaj orodji Edit in Write, ne `sed` ali lastnih skript za popravke, da se sproži hook za ESLint. Formatter poganjaj samo na spremenjenih datotekah, ne na celi mapi.
- **Konci vrstic:** delovna kopija je na Windows (CRLF). Če `git status` v Linux lupini pokaže skoraj vse datoteke kot spremenjene, je vzrok konec vrstice: nastavi `git config core.autocrlf true`, ne commitaj teh sprememb.

## Preden oddaš spremembo

Vedno poženi in popravi, dokler ni vse zeleno:

```bash
cd backend && npm run lint && npm test && npm run build
cd frontend && npm run lint && npm test && npm run build
```

Če si spremenil API ali bazo, poženi še `npm run test:e2e` v backendu. Ne trdi, da je sprememba končana, če lint ali testi padejo. Opiši, kaj ne deluje.

Delo poteka v ločeni veji in gre v `main` prek pull requesta. Veja `main` je zaščitena: zahteva zelene jobe `lint`, `build` in `test`.

## Česa ne spreminjaj brez izrecne potrditve uporabnika

- `backend/prisma/migrations/`: obstoječih migracij nikoli ne urejaj. Nova migracija samo s `npx prisma migrate dev --name <ime>` in po potrditvi.
- `backend/prisma/schema.prisma`: sprememba modela zahteva migracijo.
- `.github/workflows/`: CI/CD in namestitev na produkcijo.
- `.env`, `.env.*`, `.env.example`, `docker-compose.yml`, `Dockerfile*`, `db/init/`: konfiguracija okolja in zagona.
- `package.json` odvisnosti in `package-lock.json`: brez dodajanja ali nadgrajevanja paketov.
- `docs/adr/` obstoječi ADR-ji: ne prepisuj sprejetih odločitev, napiši nov ADR.
- `src/generated/`: ustvarjena koda, se ne ureja ročno.

Nikoli ne zapisuj gesel, žetonov ali naslovov baze v kodo ali dokumentacijo.


## Varnostne omejitve in hooki

Nastavljene so v `.claude/settings.json` in veljajo za vse, ki delajo s Claude Code v tem repozitoriju.

- **Prepovedano** (`permissions.deny`): branje in urejanje `.env`, `.env.local`, `.env.test`, `.env.production`, branje zasebnih ključev (`*.pem`, `*.key`), `rm -rf`, `git push --force` / `-f` / `--force-with-lease` in `git reset --hard`.
- **Zahteva potrditev** (`permissions.ask`): `git push`, urejanje migracij, `schema.prisma`, `.github/workflows/`, `docker-compose.yml`, `Dockerfile*`, `.env.example`, `package.json` in obstoječih ADR-jev.
- **Hook pred ukazom** (`.claude/hooks/guard-commands.mjs`, `PreToolUse` za Bash in PowerShell): blokira nevarne ukaze tudi v drugačnem zapisu, npr. `rm -r -f`, `Remove-Item -Recurse -Force`, `git push origin +main`, `git clean -f` ali `Get-Content .env`.
- **Hook po urejanju** (`.claude/hooks/lint-changed.mjs`, `PostToolUse` za Edit in Write): za spremenjeno datoteko `.ts`/`.tsx`/`.js` v `backend/` ali `frontend/` zažene `eslint --fix` (v backendu tudi Prettier). Napake, ki jih ne popravi sam, vrne agentu, ki jih mora popraviti. Napak ne utišaj z `eslint-disable`.

Hooka ne nadomestita celotnega preverjanja: pred oddajo vseeno poženi ukaze iz poglavja »Preden oddaš spremembo«. Claude Code zaganjaj iz korena repozitorija, ker hooka uporabljata relativno pot.

## MCP

V `.mcp.json` je strežnik **Playwright** (brskalnik). Uporabi ga za preverjanje sprememb v frontendu: odpri `http://localhost:3000`, se prijavi z demo uporabnikom iz `LOKALNI-ZAGON.md` (geslo `librarium-demo`), preveri stanja in naredi posnetek. Aplikacija mora teči (`docker compose up` ali `npm run dev`). Strežnik ne potrebuje gesel ali žetonov.

Strežnik **librarium** (`mcp-server/`) je naš MCP strežnik: agent prek njega **uporablja** aplikacijo kot bralec (iskanje po katalogu, izposoje, podaljšanje, rezervacija; vira: podatkovni model in uporabniške zgodbe). Pred uporabo `cd mcp-server && npm ci && npm run build`. Prijavi se z ločenim računom agenta iz okoljskih spremenljivk `LIBRARIUM_EMAIL` in `LIBRARIUM_PASSWORD`; teh vrednosti nikoli ne zapisuj v repozitorij. Navodila so v `mcp-server/README.md`.
