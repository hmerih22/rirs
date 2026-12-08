# 001 – Podaljšanje izposoje: naloge

Vir: [`plan.md`](plan.md), [`spec.md`](spec.md). Naloge se izvajajo po vrsti, vsaka konča z zelenimi testi svojega dela in commitom.

1. [ ] **Nastavitvi `extension_days` in `max_extensions`**
   - Datoteke: `backend/src/settings/settings.service.ts`
   - Testi: `backend/src/settings/settings.service.spec.ts`: privzete vrednosti vsebujejo `extensionDays: 7`, `maxExtensions: 2`; `max_extensions` sprejme 1 in 2, zavrne 0, 3 in `abc`; `extension_days` zavrne 0.

2. [ ] **Sporočila in oblikovanje datuma**
   - Datoteke: `backend/src/common/messages.ts` (`loans.notFound`, skupina `extensions`), `backend/src/common/dates.ts` (`formatSlDate`)
   - Testi: `backend/src/common/dates.spec.ts`: `formatSlDate('2026-10-27')` → `27. 10. 2026`.

3. [ ] **Pravila podaljšanja `ExtensionPolicy`**
   - Datoteke: `backend/src/my-library/extension-policy.ts`, `backend/src/my-library/my-library.module.ts`
   - Testi: `backend/src/my-library/extension-policy.spec.ts`: AC1 (nov rok od trenutnega roka), AC2/AC3 (meja 1 in 2 iz nastavitev, besedilo s `plural()`), AC4a (čakajoča rezervacija), AC4b (rok včeraj zavrne, danes dovoli), vrstni red kršitev, `extension_days` iz nastavitev.

4. [ ] **Servis: `extend()` in polja podaljšanja v `loans()`**
   - Datoteke: `backend/src/my-library/my-library.service.ts`, `backend/src/my-library/dto/my-loan.dto.ts`, `backend/src/my-library/dto/extension.dto.ts`
   - Testi: `backend/src/my-library/my-library.service.spec.ts`: zaklep `FOR UPDATE` pred branjem in posodobitvijo (edini test sočasnosti), iskanje z `memberId` brez `RETURNED` → `NotFoundException` (AC5), štetje samo `WAITING` rezervacij drugih članov (AC4a), kršitev → `ConflictException` brez `update` (AC3, AC4), uspeh → nov rok in `increment: 1` (AC1), `loans()` vrne `extensionCount`, `maxExtensions`, `extensionBlockedBy`.

5. [ ] **Končna točka `POST /me/loans/:id/extend` in e2e**
   - Datoteke: `backend/src/my-library/my-library.controller.ts`, `backend/test/factories.ts` (`extensionCount` v `createLoan`), `docs/04-arhitektura-in-tehnoloski-sklad.md`
   - Testi: `backend/test/extensions.e2e-spec.ts`: AC1–AC6, meje iz nastavitev, nespremenjen rok ob zavrnitvi (brez testa sočasnosti); `backend/test/my-library.e2e-spec.ts`: nova polja v `GET /me/loans`.

6. [ ] **Frontend: tipi, hook in besedila**
   - Datoteke: `frontend/src/features/me/types.ts`, `frontend/src/features/me/hooks.ts` (`useExtendLoan`), `frontend/src/features/me/extension.ts`
   - Testi: `frontend/tests/extension.test.ts`: »Podaljšano N od M« (AC1, AC2), oznake gumba za vse razloge (AC3, AC4b).

7. [ ] **Frontend: gumb Podaljšaj v Moja knjižnica**
   - Datoteke: `frontend/src/features/me/ExtendButton.tsx`, `frontend/src/features/me/LoanTable.tsx`
   - Testi: brez novih (komponenta); preverjanje v nalogi 8.

8. [ ] **Končno preverjanje**
   - Backend: `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`
   - Frontend: `npm run lint`, `npm test`, `npm run build`
   - MCP Playwright: Moja knjižnica kot `maja.kovac@example.com`, gumb, števec, sporočilo, posnetek zaslona.
