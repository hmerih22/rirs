# 002 – Nastavljanje pravil izposoje: naloge

Vir: [`plan.md`](plan.md).

1. [x] **Sporočila in pomožna funkcija za napake**
   - Datoteke: `backend/src/common/messages.ts`, `backend/src/common/validation.ts`
2. [x] **Čiste funkcije za pravila**
   - Datoteke: `backend/src/settings/setting-values.ts`
   - Testi: `backend/src/settings/setting-values.spec.ts`: normalizacija (AC2a–d), validacija vseh polj, preslikava iz baze (AC1), spremembe (AC4)
3. [x] **Servis: `values()` in `update()`**
   - Datoteke: `backend/src/settings/settings.service.ts`
   - Testi: `backend/src/settings/settings.service.spec.ts`: 8 vrednosti (AC1), napaka brez transakcije (AC2), zapis samo sprememb (AC4), `reload()` (AC6)
4. [x] **Kontroler in DTO-ji**
   - Datoteke: `backend/src/settings/settings.controller.ts`, `settings.module.ts`, `dto/setting-values.dto.ts`, `dto/update-settings-result.dto.ts`
5. [x] **E2E testi**
   - Datoteke: `backend/test/settings.e2e-spec.ts` (AC1–AC6)
6. [x] **Frontend: podatki in oznake**
   - Datoteke: `frontend/src/features/settings/types.ts`, `keys.ts`, `hooks.ts`, `labels.ts`
   - Testi: `frontend/tests/settings.test.ts`
7. [x] **Frontend: obrazec, stran in meni**
   - Datoteke: `frontend/src/features/settings/SettingsForm.tsx`, `frontend/src/app/pravila/page.tsx`, `frontend/src/components/Header.tsx`
8. [x] **Dokumentacija**
   - Datoteke: `docs/04-arhitektura-in-tehnoloski-sklad.md`
9. [ ] **Preverjanje**: lint, testi, build (backend in frontend), e2e v CI, brskalnik (MCP Playwright)
