# 002 – Nastavljanje pravil izposoje

## Uporabniška zgodba

**US-15**: Kot administrator želim spreminjati pravila izposoje brez posega v kodo, da lahko knjižnica hitro prilagodi pravilnik, npr. daljši rok izposoje med poletjem.

Vir: `docs/05-uporabniske-zgodbe.md` (US-15), ADR 0013 (parametri pravil so nastavitve v bazi).

## Obseg

**V obsegu:**
- stran *Pravila* za administratorja z vsemi osmimi pravili,
- branje in shranjevanje pravil prek API,
- validacija in potrditev s prejšnjo in novo vrednostjo.

**Izven obsega:**
- zgodovina sprememb pravil,
- dodajanje novih vrst pravil,
- sprememba omejitve v bazi za število podaljšanj (`CHECK extension_count BETWEEN 0 AND 2`).

## Pravila

| Ključ v bazi | Polje v API | Oznaka v vmesniku | Vrsta |
|---|---|---|---|
| `loan_period_days` | `loanPeriodDays` | Rok izposoje (dni) | pozitivno celo število |
| `fine_per_day` | `finePerDay` | Zamudnina na dan (€) | znesek ≥ 0 |
| `max_active_loans` | `maxActiveLoans` | Največ aktivnih izposoj | pozitivno celo število |
| `fine_limit` | `fineLimit` | Meja zamudnine za zavrnitev izposoje (€) | znesek ≥ 0 |
| `max_extensions` | `maxExtensions` | Največ podaljšanj | celo število **1 ali 2** (omejitev baze, glej 001) |
| `extension_days` | `extensionDays` | Dni podaljšanja | pozitivno celo število |
| `pickup_days` | `pickupDays` | Rok prevzema rezervacije (dni) | pozitivno celo število |
| `max_active_reservations` | `maxActiveReservations` | Največ aktivnih rezervacij | pozitivno celo število |

## Zahteve

1. Na strani *Pravila* administrator vidi vseh 8 pravil s trenutnimi vrednostmi in jih lahko spremeni.
2. Vrednosti morajo ustrezati vrsti iz tabele. Neveljavna vrednost se ne shrani, polje izpiše napako. Če je katera vrednost neveljavna, se ne shrani nobena.
3. Nova pravila veljajo za nove izposoje in rezervacije. Rok obstoječih izposoj se ne spremeni.
4. Po shranjevanju se izpiše potrditev s prejšnjo in novo vrednostjo vsakega **spremenjenega** pravila.
5. Knjižničar in bralec do strani in API nimata dostopa (404), neprijavljen uporabnik dobi 401.
6. Po shranjevanju veljajo nova pravila takoj, brez ponovnega zagona (predpomnilnik `SettingsService` se osveži).

## Kriteriji sprejemljivosti

| # | Pogoj | Pričakovan rezultat |
|---|---|---|
| AC1 | administrator odpre *Pravila* | vidi 8 polj s trenutnimi vrednostmi |
| AC2a | `loanPeriodDays = 0`, `-1` ali `abc` | 400, napaka pri polju, nič se ne shrani |
| AC2b | `finePerDay = -0.10` ali `0.123` | 400, napaka pri polju |
| AC2c | `maxExtensions = 3` | 400, napaka pri polju |
| AC2d | `finePerDay = 0` | dovoljeno |
| AC3 | `loanPeriodDays` 21 → 30, nato nova izposoja | nova izposoja ima rok 30 dni, obstoječe izposoje imajo nespremenjen rok |
| AC4 | spremenjeni 2 pravili od 8 | potrditev navede samo ti dve, npr. »Rok izposoje (dni): 21 → 30« |
| AC5 | knjižničar ali bralec | 404; brez žetona 401 |
| AC6 | po shranjevanju takoj nova izposoja | uporabi novo vrednost brez ponovnega zagona |

## Sporočila

| Primer | Besedilo |
|---|---|
| uspeh | »Pravila so shranjena.« in seznam »{oznaka}: {prej} → {zdaj}« |
| brez sprememb | »Nobeno pravilo ni spremenjeno.« |
| manjkajoča vrednost | »Vnesi vrednost.« |
| pozitivno celo število | »Vnesi pozitivno celo število.« |
| znesek | »Vnesi znesek ≥ 0 z največ dvema decimalkama.« |
| največ podaljšanj | »Največ podaljšanj je lahko 1 ali 2.« |

## Nefunkcionalne zahteve

- Brez spremembe sheme baze, uporabi obstoječo tabelo `setting` in `SettingsService`.
- Validacija je na backendu (ADR 0010). Frontend pokaže napake, ki jih vrne backend.
- Shranjevanje vseh vrednosti v eni transakciji.
- Stran je v meniju administratorja.

## Testi

- enotni testi za validacijo in izračun sprememb,
- e2e testi za vse kriterije sprejemljivosti,
- frontend testi za čiste funkcije (oznake, oblikovanje vrstice »prej → zdaj«),
- preverjanje v brskalniku prek MCP Playwright kot administrator.
