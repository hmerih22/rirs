# 001 – Podaljšanje izposoje

## Uporabniška zgodba

**US-08**: Kot bralec želim sam podaljšati izposojo, da lahko knjigo dokončam brez obiska knjižnice.

Vir: `docs/05-uporabniske-zgodbe.md` (US-08), funkcionalnost 8 v `docs/02-funkcionalnost-in-obseg.md`.

## Obseg

**V obsegu:**
- bralec podaljša svojo aktivno izposojo na strani *Moja knjižnica*,
- backend preveri pravila in premakne rok vrnitve,
- prikaz števila opravljenih podaljšanj.

**Izven obsega:**
- podaljšanje s strani knjižničarja na pultu,
- obvestila (e-pošta) ob podaljšanju,
- spreminjanje števila dni in največjega števila podaljšanj v vmesniku (to je US-15).

## Zahteve

1. Pri vsaki **aktivni** izposoji v tabeli *Moja knjižnica* je gumb **Podaljšaj**.
2. Podaljšanje premakne rok vrnitve za **7 dni od trenutnega roka** (ne od današnjega dne).
3. Pri izposoji je izpisano število podaljšanj, npr. »Podaljšano 1 od 2«.
4. Izposojo je mogoče podaljšati **največ 2-krat**. Po drugem podaljšanju gumb ni aktiven in prikaže »Največ podaljšanj«.
5. Podaljšanje **ni mogoče**, če:
   - ima naslov knjige **čakajoče rezervacije** drugih bralcev, ali
   - je izposoja **zamujena** (rok vrnitve je pred današnjim dnem).

   V obeh primerih sistem izpiše razlog, rok ostane nespremenjen.
6. Bralec lahko podaljša samo **svojo** izposojo. Izposoja drugega člana se obnaša, kot da ne obstaja (404).
7. Število dni (7) in največje število podaljšanj (2) sta nastavitvi v bazi (`extension_days`, `max_extensions`), ne konstanti v kodi (ADR 0013).

## Kriteriji sprejemljivosti

| # | Pogoj | Pričakovan rezultat |
|---|---|---|
| AC1 | aktivna izposoja z rokom 20. 10., 0 podaljšanj | po podaljšanju rok 27. 10., »Podaljšano 1 od 2« |
| AC2 | izposoja z 1 podaljšanjem | po podaljšanju »Podaljšano 2 od 2« |
| AC3 | izposoja z 2 podaljšanjema | gumb ni aktiven, napis »Največ podaljšanj«; klic API vrne napako, rok se ne spremeni |
| AC4a | naslov ima čakajočo rezervacijo drugega bralca | napaka z razlogom, rok se ne spremeni |
| AC4b | izposoja je zamujena | napaka z razlogom, rok se ne spremeni |
| AC5 | bralec poskusi podaljšati tujo izposojo | 404 |
| AC6 | knjižničar ali neprijavljen uporabnik kliče končno točko | 404 oziroma 401 |

## Sporočila za uporabnika

| Primer | Besedilo |
|---|---|
| uspeh | »Izposoja je podaljšana do {datum}.« |
| največ podaljšanj | »Izposoje ni mogoče več podaljšati, dosežena sta 2 podaljšanja.« |
| čakajoča rezervacija | »Izposoje ni mogoče podaljšati, ker naslov čaka drug bralec.« |
| zamujena izposoja | »Zamujene izposoje ni mogoče podaljšati. Knjigo vrni v knjižnici.« |

## Nefunkcionalne zahteve

- Pravila se preverjajo **samo na backendu** (ADR 0010). Frontend gumb onemogoči samo za prikaz.
- Preverjanje in sprememba roka se izvedeta v **transakciji** (ADR 0011).
- Današnji datum iz `ClockService`.
- Brez spremembe sheme baze. Polje `extensionCount` v tabeli izposoj že obstaja.

## Testi

- enotni testi za pravila podaljšanja (vsak pogoj iz zahteve 5 in meja 2 podaljšanj),
- e2e testi za vse kriterije sprejemljivosti,
- preverjanje v brskalniku prek MCP Playwright (gumb, napis, sporočila).