---
name: nova-stran
description: Postopek za dodajanje nove strani ali komponente v frontendu (Next.js App Router, React, TanStack Query, Tailwind). Uporabi, kadar uporabnik želi novo stran, nov pogled, nov obrazec, novo komponento, nov vnos v meni ali prikaz podatkov iz API-ja v uporabniškem vmesniku.
---

# Nova stran ali komponenta (frontend)

Vzorci v projektu: stran `frontend/src/app/pult/page.tsx`, domena `frontend/src/features/members/` (`types.ts`, `keys.ts`, `hooks.ts`), komponenta `frontend/src/features/loans/ReturnPanel.tsx`.

## 1. Preberi zahteve

- Uporabniška zgodba in kriteriji v `docs/05-uporabniske-zgodbe.md`, ali specifikacija v `docs/specs/`, če obstaja.
- **Wireframe** v `docs/06-wireframes.md` in `docs/wireframes/`. Postavitev, besedila in vrstni red elementov naj sledijo wireframu.
- Če končna točka API še ne obstaja, jo najprej naredi s skillom `nova-api-koncna-tocka`.

## 2. Domena (`frontend/src/features/<domena>/`)

Ime domene je angleško in enako kot na backendu (`loans`, `members`, `catalog`).

- **`types.ts`**: tipi odgovorov API, natančno po izhodnem DTO-ju backenda (polja, `null`, datumi kot `string`).
- **`keys.ts`**: ključi za TanStack Query po vzorcu
  ```ts
  export const xKeys = {
    all: ["x"] as const,
    list: (q: string) => [...xKeys.all, "list", q] as const,
  };
  ```
- **`hooks.ts`**:
  - branje z `useQuery<T, ApiError>({ queryKey, queryFn: () => api<T>("/pot") })`,
  - pisanje z `useMutation`, ki v `onSettled` ali `onSuccess` invalidira vse prizadete ključe (`queryClient.invalidateQueries`),
  - API vedno prek `api()` iz `@/lib/api`, nikoli neposredno `fetch`. Žeton in napake (`ApiError`) uredi `api()` sam.

## 3. Komponente

- Datoteka v `PascalCase` (`OverdueList.tsx`) v mapi domene. Na vrhu `"use client"`, če uporablja hooke ali dogodke.
- Najprej uporabi skupne komponente iz `@/components/`: `Button`, `Input`, `Field`, `Select`, `Alert`, `Badge`, `PageHeader`, `Pagination`. Nove skupne komponente ne ustvarjaj, če obstoječa zadošča.
- Stanja: nalaganje, prazen seznam (besedilo iz wireframa), napaka (`<Alert>` z `error.message`). Napake po poljih obrazca dobiš s `formErrors` iz `@/lib/api`.
- Oblikovanje s Tailwind razredi, paleta `zinc`, kot v obstoječih komponentah. Brez novih CSS datotek in brez novih knjižnic.
- Datume in zneske prikaži s funkcijami iz `@/lib/format` (`formatDate`, `formatMoney`, `plural`).
- Vsa besedila za uporabnika so **slovenska**, uvozi z `@/`, dvojni narekovaji.
- Poslovnih pravil (rokov, omejitev, zamudnin) ne računaj v frontendu: prikaži, kar vrne backend (ADR 0010).

## 4. Stran (`frontend/src/app/<pot>/page.tsx`)

- Pot je **slovenska**, z malimi črkami in vezaji (`/moja-knjiznica`, `/zamudniki`).
- Stran je tanka: `metadata` z naslovom, ovoj `RequireRole` in komponente iz `features/`.
  ```tsx
  import type { Metadata } from "next";
  import { PageHeader } from "@/components/PageHeader";
  import { RequireRole } from "@/features/auth/RequireRole";
  import { STAFF_ROLES } from "@/features/auth/roles";

  export const metadata: Metadata = { title: "Naslov" };

  export default function XPage() {
    return (
      <RequireRole roles={STAFF_ROLES}>
        <PageHeader title="Naslov" description="Kratek opis." />
        {/* komponente iz features/ */}
      </RequireRole>
    );
  }
  ```
- `RequireRole` je samo prikaz. Dostop mora vedno preveriti tudi backend (ADR 0016).

## 5. Meni

Če mora biti stran v meniju, jo dodaj v `readerMenu` ali `staffMenu` v `frontend/src/components/Header.tsx`. Polje `match` naj vsebuje vse poti, pri katerih je vnos označen kot aktiven.

## 6. Testi

Čiste funkcije (oblikovanje, filtriranje, izračun prikaza) daj v `format.ts` ali drugo datoteko brez Reacta in jih pokrij s testi po skillu `pisanje-testov` (`frontend/tests/*.test.ts`).

## 7. Preverjanje

```bash
cd frontend
npm run lint
npm test
npm run build
```

Nato zaženi `npm run dev` (in backend), odpri stran v brskalniku in preveri vsa stanja: nalaganje, prazno, napako, napačno vlogo (stran »ne obstaja«) in odjavljenega uporabnika (preusmeritev na `/prijava`).