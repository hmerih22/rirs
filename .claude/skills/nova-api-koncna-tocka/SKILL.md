---
name: nova-api-koncna-tocka
description: Postopek za dodajanje ali spreminjanje REST končne točke v backendu (NestJS). Uporabi, kadar uporabnik želi nov endpoint, novo akcijo v API-ju, nov modul na backendu ali spremembo obstoječega kontrolerja, DTO-ja ali servisa.
---

# Nova API končna točka (backend)

Sledi korakom po vrsti. Vzorec za vse korake je modul `backend/src/authors/` (kontroler, servis, DTO-ji, enotni testi) in `backend/test/authors.e2e-spec.ts` (e2e).

## 1. Preberi zahteve

- Poišči uporabniško zgodbo v `docs/05-uporabniske-zgodbe.md` in njene kriterije sprejemljivosti (npr. `US-07 AC3`). Na kriterije se sklicuj v komentarjih in imenih testov.
- Če obstaja specifikacija v `docs/specs/`, je ta glavni vir zahtev.
- Preveri `docs/adr/`, če se točka dotika poslovnih pravil (`0010`), transakcij (`0011`), nastavitev pravil (`0013`) ali vlog (`0016`).
- Če je potrebna sprememba baze (`schema.prisma`, migracija), se ustavi in vprašaj uporabnika.

## 2. Modul

Nova domena → nova mapa `backend/src/<domena>/` (angleško, množina, `kebab-case`):

```
<domena>/
  <domena>.module.ts
  <domena>.controller.ts
  <domena>.service.ts
  <domena>.service.spec.ts
  dto/
```

Modul registriraj v `backend/src/app.module.ts` (seznam `imports`). Obstoječa domena → dodaj metodo v obstoječi kontroler in servis.

## 3. DTO-ji (`dto/`)

- **Vhod** (`save-<x>.dto.ts`, `search-<x>.dto.ts`): `class-validator` za pravila, `@Transform(trim)` iz `common/transforms.ts` za besedila, `@ApiProperty` za Swagger.
- **Sporočila o napakah** dodaj v `backend/src/common/messages.ts` (slovensko, dobesedno po kriterijih sprejemljivosti). Nikoli jih ne piši neposredno v DTO ali servis.
- **Izhod** (`<x>.dto.ts`): razred z `@ApiProperty` in statično metodo `from(entiteta)`, ki pretvori zapis iz Prisme. Datume pretvori s `fromDbDate` / `toDbDate` iz `common/dates.ts`.

## 4. Kontroler

- `@ApiTags`, `@ApiOperation` in odzivi (`@ApiOkResponse`, `@ApiCreatedResponse`, `@ApiNotFoundResponse` …) za vsako metodo, da je Swagger (`/docs`) popoln.
- **Dostop:** vsaka pot je privzeto zaščitena z `JwtAuthGuard` in `RolesGuard` (globalna guarda v `app.module.ts`).
  - Omejitev na vloge: `@Roles(Role.LIBRARIAN, Role.ADMIN)` na razredu ali metodi.
  - Javna pot brez prijave: `@Public()`, samo če zgodba to izrecno zahteva.
  - Napačna vloga vrne **404** (`Messages.access.notFound`), ne 403 (US-01 AC5). Tega ne spreminjaj.
  - Prijavljenega uporabnika dobiš s `@CurrentUser()`.
- ID-je v poti preveri s `ParseUUIDPipe`, ki ob napaki vrne 404 (glej `authorIdPipe`).
- Kontroler nima logike, samo pokliče servis.

## 5. Servis

- Logika in poslovna pravila so v servisu ali v ločenem razredu pravil (`*-policy.ts`), nikoli v kontrolerju ali frontendu.
- Dostop do baze prek `PrismaService`. Več povezanih zapisov spreminjaj v transakciji (`this.prisma.$transaction`).
- Napake vhoda, ki jih odkrije šele servis, vrni kot 400 z napakami po poljih: `fieldError(polje, sporočilo)` za eno ali `fieldErrors({ ... })` za več (`common/validation.ts`), da jih frontend prikaže ob poljih.
- Napake Prisme pretvori v izjeme: `isPrismaError(error, 'P2025')` → `NotFoundException`, `'P2002'` → `ConflictException`.
- Današnji datum vzemi iz `ClockService`, ne iz `new Date()`.
- Parametre pravil (rok, zamudnina, omejitve) beri iz `SettingsService`, ne kot konstante.

## 6. Testi

Uporabi skill `pisanje-testov`. Na kratko:

- **Enotni** (`<domena>.service.spec.ts`): Prisma zamenjana z `jest.fn()`, za vsako pravilo in vsak napačen vhod svoj `it(...)`, opisan slovensko.
- **E2E** (`backend/test/<domena>.e2e-spec.ts`): uspešen odziv, napačen vhod (400), brez žetona (401), napačna vloga (404).

## 7. Dokumentacija

- Dodaj vrstico v tabelo »Končne točke API« v `docs/04-arhitektura-in-tehnoloski-sklad.md`. Tabela ima ponekod slovenske poti, prave poti v kodi so angleške (`/books`, `/loans`). Vpiši pravo pot.
- Nova arhitekturna odločitev → skill `nov-adr`.

## 8. Preverjanje

```bash
cd backend
npm run lint
npm test
npm run build
npm run test:e2e
```

Vse mora biti zeleno. Nato preveri točko v Swaggerju na <http://localhost:3001/docs>.