# Librarium

Librarium je spletni sistem za upravljanje izposoje, rezervacij in zamudnin v lokalni knjižnici. Bralci iščejo po katalogu, vidijo, koliko izvodov je prostih, in rezervirajo izposojene knjige. Knjižničarji evidentirajo izposoje in vračila, sistem pa sam preverja pravila izposoje, vodi čakalno vrsto in računa zamudnine. Administrator nastavlja pravila izposoje in spremlja statistiko.

## Tehnologije

| Del sistema | Tehnologije |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, TanStack Query, Zustand |
| Backend | NestJS (TypeScript), `class-validator`, `@nestjs/schedule`, Swagger (OpenAPI) |
| Podatkovna baza | PostgreSQL (Supabase, lokalna kopija `postgres:18-alpine` v Dockerju), Prisma ORM |
| Avtentikacija | JWT z vlogo v žetonu, bcrypt, NestJS guardi |
| Testiranje | Jest, Supertest |
| Lokalni razvoj | Docker Compose, Mailpit, ESLint, Prettier |
| Zunanje storitve (niso del MVP) | OpenStreetMap z Leafletom, Open Library, e-pošta prek SMTP (Nodemailer) |

Zakaj smo izbrali posamezne tehnologije, je opisano v [arhitekturnih odločitvah](docs/decisions/README.md).

## Dokumentacija

| Dokument | Vsebina |
|---|---|
| [Zasnova rešitve](docs/01-zasnova-resitve.md) | namen, problem, ciljni uporabniki in kratek opis delovanja |
| [Funkcionalnost in obseg](docs/02-funkcionalnost-in-obseg.md) | uporabniške vloge, funkcionalnosti, MVP, kasnejše nadgradnje in kaj je izven obsega |
| [Podatkovni model](docs/03-podatkovni-model.md) | entitete, polja, povezave in ER diagram |
| [Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md) | deli sistema, komunikacija, avtentikacija, končne točke API in lokalni zagon |
| [Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md) | uporabniške zgodbe s kriteriji sprejemljivosti |
| [Wireframes](docs/05-wireframes.md) | wireframe-i glavnih zaslonov MVP in navodila za urejanje |
| [Arhitekturne odločitve (ADR)](docs/adr) | seznam odločitev v obliki MADR in postopek za nove odločitve |

## Razvoj

| Mapa | Vsebina |
|---|---|
| `backend/` | REST API: NestJS 12 (CommonJS), Jest, ESLint, Swagger |
| `frontend/` | Next.js 16 (App Router), React 19, Tailwind CSS 4 |

Predpogoj je Node.js 22 LTS (različica je v `.nvmrc`). Oba projekta uporabljata TypeScript `~6.0`.

1. Kopiraj `.env.example` v `.env` v korenu repozitorija in nastavi vrednosti. Backend in frontend bereta isto datoteko.
2. Backend: `cd backend && npm install && npm run start:dev`. API teče na <http://localhost:3001>, dokumentacija Swagger na <http://localhost:3001/docs>, stanje na `GET /health`.
3. Frontend: `cd frontend && npm install && npm run dev`. Aplikacija teče na <http://localhost:3000>.

| Namen | Backend | Frontend |
|---|---|---|
| razvojni strežnik | `npm run start:dev` | `npm run dev` |
| lint | `npm run lint` (`npm run lint:fix` popravi) | `npm run lint` |
| gradnja | `npm run build` | `npm run build` |
| enotni testi | `npm test` | – |
| e2e testi | `npm run test:e2e` | – |

### Spremenljivke okolja

| Spremenljivka | Uporablja | Pomen |
|---|---|---|
| `DATABASE_URL` | backend | povezava do PostgreSQL |
| `PORT` | backend | vrata API, privzeto `3001` |
| `JWT_SECRET` | backend | skrivnost za podpis žetonov JWT |
| `JWT_EXPIRES_IN` | backend | veljavnost žetona, npr. `1h` |
| `FRONTEND_ORIGIN` | backend | izvor frontenda, ki ga dovoli CORS, privzeto `http://localhost:3000` |
| `NEXT_PUBLIC_API_URL` | frontend | naslov API, kot ga vidi brskalnik, vgradi se ob gradnji |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seed | prvi administrator |

## Agentno programiranje

Projekt je pripravljen za delo z AI agentom **Claude Code** (Anthropic).

### Zagon

```bash
# namestitev (Windows PowerShell)
irm https://claude.ai/install.ps1 | iex

# zagon v korenu repozitorija
cd rirs
claude
```

Claude Code zaganjaj iz korena repozitorija, ker hooki uporabljajo relativne poti. Za MCP Playwright mora aplikacija teči (`docker compose up`).

### Datoteke za agenta

| Datoteka | Namen |
|---|---|
| `AGENTS.md` | glavna navodila: ukazi, struktura, dokumentacija, konvencije, pravila pred oddajo, zaščitene datoteke, varnostne omejitve |
| `CLAUDE.md` | za Claude Code, uvozi `AGENTS.md` (`@AGENTS.md`) |
| `.claude/settings.json` | dovoljenja (`deny`, `ask`) in hooki |
| `.claude/hooks/lint-changed.mjs` | po urejanju datoteke zažene ESLint `--fix` in vrne napake agentu |
| `.claude/hooks/guard-commands.mjs` | pred ukazom blokira nevarne ukaze (`rm -rf`, `git push --force`, `Remove-Item -Recurse -Force`, dostop do `.env`) |
| `.claude/skills/nova-api-koncna-tocka/` | postopek za novo REST končno točko |
| `.claude/skills/pisanje-testov/` | konvencije za enotne, e2e in frontend teste |
| `.claude/skills/nova-stran/` | postopek za novo stran ali komponento |
| `.claude/skills/nov-adr/` | postopek in predloga za nov ADR |
| `.mcp.json` | MCP strežnika: Playwright (brskalnik) in **librarium** (`mcp-server/`, agent uporablja aplikacijo kot bralec) |
| `mcp-server/` | lasten MCP strežnik z orodji za katalog, izposoje, podaljšanje in rezervacijo; navodila v `mcp-server/README.md` |
| `docs/specs/001-podaljsanje-izposoje/` | primer specifikacijskega toka: `spec.md`, `plan.md`, `tasks.md` |