# 002 – Nastavljanje pravil izposoje: tehnični načrt

Vir zahtev: [`spec.md`](spec.md) (US-15). Načrt sledi skillom `nova-api-koncna-tocka`, `nova-stran` in `pisanje-testov`.

## Povzetek

- Novi končni točki `GET /settings` in `PUT /settings` v obstoječem modulu `settings`, samo za administratorja.
- Validacija in izračun sprememb v čistih funkcijah `setting-values.ts` (brez HTTP in baze), po vzorcu `LoanPolicy`.
- Shranjevanje samo spremenjenih vrednosti v eni transakciji, nato `SettingsService.reload()`, da nova pravila veljajo takoj (AC6).
- Nova stran `/pravila` in vnos *Pravila* v meniju administratorja.
- Brez spremembe sheme baze in brez novih paketov. Tabela `setting` ostane ključ in vrednost (ADR 0013).

## 1. Datoteke

### Backend

| Datoteka | Sprememba |
|---|---|
| `src/settings/setting-values.ts` | **nova**: `SETTING_FIELDS` (polje API, ključ v bazi, vrsta), `normalizeSetting`, `validateSettingValues`, `settingValuesFromRows`, `settingChanges`, `settingKey` |
| `src/settings/setting-values.spec.ts` | **nova**: enotni testi validacije in sprememb |
| `src/settings/settings.service.ts` | metodi `values()` in `update()` |
| `src/settings/settings.service.spec.ts` | testi za `values()` in `update()` (Prisma kot `jest.fn()`) |
| `src/settings/settings.controller.ts` | **nova**: `GET /settings`, `PUT /settings`, `@Roles(Role.ADMIN)` |
| `src/settings/settings.module.ts` | registracija kontrolerja |
| `src/settings/dto/setting-values.dto.ts` | **nova**: vhod in izhod, 8 nizov |
| `src/settings/dto/update-settings-result.dto.ts` | **nova**: `message`, `values`, `changes` |
| `src/common/messages.ts` | skupina `settings` (besedila iz specifikacije) |
| `src/common/validation.ts` | `fieldErrors(errors)` za več napak ob poljih, ki jih odkrije servis |
| `test/settings.e2e-spec.ts` | **nova**: e2e za AC1–AC6 |

### Frontend

| Datoteka | Sprememba |
|---|---|
| `src/features/settings/types.ts`, `keys.ts`, `hooks.ts` | **nove**: `useSettings()`, `useUpdateSettings()` (po shranjevanju zapiše nove vrednosti v predpomnilnik) |
| `src/features/settings/labels.ts` | **nova**: oznake polj in `formatChange()` (»Rok izposoje (dni): 21 → 30«) |
| `src/features/settings/SettingsForm.tsx` | **nova**: obrazec z 8 polji, napake ob poljih iz backenda, potrditev s spremembami |
| `src/app/pravila/page.tsx` | **nova**: stran, `RequireRole roles={["ADMIN"]}` |
| `src/components/Header.tsx` | `adminMenu` = meni knjižničarja + *Pravila* |
| `tests/settings.test.ts` | **nova**: testi za `labels.ts` |

### Dokumentacija

- `docs/04-arhitektura-in-tehnoloski-sklad.md`: vrstica `PATCH /nastavitve` → `GET /settings`, `PUT /settings`.

## 2. Končni točki API

| | `GET /settings` | `PUT /settings` |
|---|---|---|
| Vloga | `ADMIN` (drugi 404, brez žetona 401) | `ADMIN` |
| Vhod | – | `SettingValuesDto`: vseh 8 polj kot nizi (številke se pretvorijo v niz) |
| Izhod 200 | `SettingValuesDto` | `UpdateSettingsResultDto` |
| Napake | 401, 404 | 400 z `errors` po poljih, 401, 404 |

`PUT` je namerno zamenjava celote: obrazec vedno pošlje vseh 8 vrednosti, zato je validacija »vse ali nič« preprosta (AC2).

## 3. Validacija in shranjevanje

- `normalizeSetting(kind, raw)`: `positiveInteger` (celo število ≥ 1, `021` → `21`), `amount` (`parseCents`, zapis z dvema decimalkama, `0` → `0.00`), `maxExtensions` (samo 1 ali 2 zaradi `CHECK` v bazi, glej 001).
- `validateSettingValues(input)`: vsako neveljavno ali manjkajoče polje dobi svojo napako; ob vsaj eni napaki servis vrže `fieldErrors()` (400) in ne odpre transakcije.
- `update()`: v `$transaction` prebere trenutne vrednosti, izračuna `settingChanges` in z `upsert` zapiše samo spremenjene. Nato `reload()`.
- Rok obstoječih izposoj je shranjen v vsaki izposoji, zato ga sprememba ne zadene (AC3, ADR 0013).

## 4. Uporabniški vmesnik

- Stran *Pravila* z 8 polji `Input` v dveh stolpcih, gumb *Shrani pravila*.
- Napake ob poljih iz `formErrors(save.error)`.
- Po uspehu `Alert tone="success"`: sporočilo in seznam sprememb; obrazec prevzame normalizirane vrednosti.
- Brez pravil v frontendu: vrsto vrednosti preveri backend (ADR 0010).

## 5. Testi po kriterijih

| AC | Enotni | E2E |
|---|---|---|
| AC1 | `settingValuesFromRows`, `values()` | administrator dobi 8 vrednosti |
| AC2a–d | `normalizeSetting`, `validateSettingValues`, `update()` brez transakcije ob napaki | 0, -1, abc; -0.10, 0.123; maxExtensions 3; ena napaka ne shrani ničesar; manjkajoče polje; finePerDay 0 |
| AC3, AC6 | `update()` kliče `reload()` | po spremembi roka na 30 nova izposoja dobi rok +30, obstoječa ostane |
| AC4 | `settingChanges`, `update()` zapiše samo 2 | odgovor vsebuje samo spremenjeni pravili; brez sprememb |
| AC5 | – | knjižničar in bralec 404, brez žetona 401 |

Frontend: `tests/settings.test.ts` (oznake, `formatChange`). Brskalnik: MCP Playwright kot administrator.

## 6. Odprta vprašanja

1. **Zgodovina sprememb** ni v obsegu; kdo in kdaj je spremenil pravilo, se ne beleži.
2. **Največ podaljšanj** ostane 1–2 do nove migracije, ki spremeni `CHECK` v bazi (izven obsega, potreben ADR).
