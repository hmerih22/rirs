---
name: nov-adr
description: Postopek za zapis nove arhitekturne odločitve (ADR) v formatu MADR. Uporabi, kadar uporabnik ali naloga zahteva izbiro med tehnologijami, knjižnicami, vzorci ali poslovnimi pravili, kadar spreminjaš obstoječo odločitev, ali kadar uporabnik reče »zapiši odločitev« ali »naredi ADR«.
---

# Nov ADR

ADR-ji so v `docs/adr/`, oštevilčeni in poimenovani `NNNN-kratek-opis.md`. Besedilo je **v slovenščini**, naslovi razdelkov pa so v angleščini (MADR), kot v obstoječih zapisih.

## 1. Preveri, ali odločitev že obstaja

Preglej naslove v `docs/adr/`. Če odločitev že obstaja:
- **ne spreminjaj** sprejetega ADR-ja,
- napiši nov ADR, ki ga nadomesti, in v razdelek *Context* zapiši »Nadomešča ADR NNNN«.

## 2. Številka in ime

Naslednja številka je za ena večja od največje v `docs/adr/` (za `0023` je `0024`). Ime datoteke je slovensko, z malimi črkami, brez šumnikov in z vezaji: `0024-kratek-opis-odlocitve.md`.

## 3. Vsebina

Skopiraj `predloga.md` iz te mape in jo izpolni. Pravila:

- **Naslov** pove odločitev, ne problema: »Parametri pravil izposoje so nastavitve v bazi«, ne »Kje hraniti parametre«.
- **Context and Problem Statement**: 2–4 stavki. Kaj je problem in zakaj ga je treba rešiti zdaj. Sklic na funkcionalnost ali zgodbo (»Funkcionalnost 15«, »US-07 AC3«).
- **Considered Options**: vsaj dve resnični možnosti, vključno z zavrnjenimi.
- **Decision Outcome**: »Izbrana možnost: »…«, ker …«. Utemelji, zakaj je boljša od drugih.
- **Consequences**: vsaj ena »Dobro, ker …« in vsaj ena »Slabo, ker …«. ADR brez slabih posledic ni iskren.

Dober zgled: `docs/adr/0013-pravila-izposoje-v-bazi.md`.

## 4. Povezave

- Dodaj vrstico v tabelo »Arhitekturne odločitve« v `docs/04-arhitektura-in-tehnoloski-sklad.md`.
- Če odločitev vpliva na delo agenta (nov ukaz, nova konvencija), posodobi `AGENTS.md`.

## 5. Preverjanje

- Datoteka je v `docs/adr/` in ima pravilno zaporedno številko.
- Vsi štirje razdelki so izpolnjeni, v besedilu ni ostankov predloge (`{…}`).
- Commit sporočilo: `ADR NNNN: <naslov>`. 