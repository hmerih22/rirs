# MCP strežnik Librarium

MCP strežnik, prek katerega kodirni agent (npr. Claude Code) **uporablja** knjižnico Librarium: išče po katalogu, pregleda izposoje, podaljša izposojo in rezervira knjigo. Strežnik ne dostopa do baze, ampak kliče obstoječi REST API backenda, zato veljajo vsa pravila in vloge backenda.

- Uradni SDK: [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk) (TypeScript), validacija argumentov z `zod`.
- Prenos: `stdio`, strežnik teče lokalno ob agentu.
- Prijava: ločen uporabniški račun agenta (vloga bralec) prek obstoječe prijave `POST /auth/login`. Žeton se ob poteku samodejno obnovi.

## Zagon

### 1. Backend mora teči

```bash
docker compose up        # v korenu repozitorija, API na http://localhost:3001
```

Lahko pa uporabiš nameščeni backend, npr. `https://librarium-api.onrender.com`.

### 2. Račun za agenta

Agent ima svoj račun, ločen od tvojega. Ustvari ga enkrat z registracijo (vloga bralec):

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3001/auth/register `
  -ContentType "application/json" `
  -Body '{"firstName":"Agent","lastName":"MCP","email":"agent@librarium.local","password":"<geslo-za-agenta>"}'
```

### 3. Poverilnice v okoljskih spremenljivkah

Poverilnice **niso** v repozitoriju. Strežnik jih prebere iz okolja:

| Spremenljivka | Pomen | Privzeto |
|---|---|---|
| `LIBRARIUM_API_URL` | naslov backenda | `http://localhost:3001` |
| `LIBRARIUM_EMAIL` | e-pošta računa agenta | – (obvezno) |
| `LIBRARIUM_PASSWORD` | geslo računa agenta | – (obvezno) |

Windows (trajno za uporabnika, nato odpri nov terminal):

```powershell
setx LIBRARIUM_EMAIL "agent@librarium.local"
setx LIBRARIUM_PASSWORD "<geslo-za-agenta>"
```

Linux/macOS: `export LIBRARIUM_EMAIL=...` in `export LIBRARIUM_PASSWORD=...`.

### 4. Gradnja

```bash
cd mcp-server
npm ci
npm run build      # TypeScript -> dist/
```

### 5. Povezava z agentom

Strežnik je že dodan v `.mcp.json` v korenu repozitorija:

```json
"librarium": {
  "type": "stdio",
  "command": "node",
  "args": ["mcp-server/dist/index.js"],
  "env": {
    "LIBRARIUM_API_URL": "${LIBRARIUM_API_URL:-http://localhost:3001}",
    "LIBRARIUM_EMAIL": "${LIBRARIUM_EMAIL}",
    "LIBRARIUM_PASSWORD": "${LIBRARIUM_PASSWORD}"
  }
}
```

Claude Code vrednosti `${...}` vzame iz okolja, zato v datoteki ni gesel. Zaženi `claude` v korenu repozitorija in z ukazom `/mcp` preveri, da je strežnik `librarium` povezan.

## Orodja

| Orodje | Vrsta | Argumenti (validacija) | Klic API |
|---|---|---|---|
| `isci_katalog` | branje | `iskanje` (niz, 3–100 znakov), `zanr` (neobvezno, ≤ 100), `stran` (celo število ≥ 1, privzeto 1) | `GET /books?q=&genre=&page=` |
| `podrobnosti_knjige` | branje | `knjigaId` (UUID) | `GET /books/{id}` |
| `moje_izposoje` | branje | – | `GET /me/loans` |
| `podaljsaj_izposojo` | pisanje | `izposojaId` (UUID) | `POST /me/loans/{id}/extend` |
| `rezerviraj_knjigo` | pisanje | `knjigaId` (UUID) | `POST /reservations` |

- Neveljavni argumenti se zavrnejo, preden strežnik pokliče API (npr. »Iskalni niz mora imeti vsaj 3 znake.«).
- Napako backenda (npr. »Zamujene izposoje ni mogoče podaljšati.«) strežnik vrne agentu kot rezultat orodja z `isError`, da lahko agent razloži razlog ali poskusi drugače.
- Orodja za branje imajo oznako `readOnlyHint`, orodja za pisanje ne, zato jih agent jasno loči.

## Viri

| URI | Vsebina |
|---|---|
| `librarium://docs/podatkovni-model` | `docs/03-podatkovni-model.md`: entitete, polja, povezave in stanja |
| `librarium://docs/uporabniske-zgodbe` | `docs/05-uporabniske-zgodbe.md`: pravila izposoje, rezervacij in podaljšanja |

## Primer uporabe z agentom

Poziv v Claude Code:

```
Z MCP strežnikom librarium preveri moje izposoje in podaljšaj vse, ki jih je mogoče podaljšati. Nato poišči knjigo »Alamut« in jo rezerviraj, če nima prostega izvoda.
```

Agent pri tem pokliče več orodij zapored:

1. `moje_izposoje`: dobi izposoje in polje `extensionBlockedBy`,
2. `podaljsaj_izposojo` za vsako izposojo, ki se lahko podaljša,
3. `isci_katalog` z `iskanje: "Alamut"`,
4. `rezerviraj_knjigo` z `knjigaId` iz prejšnjega koraka, če je `availableCopies` 0.

Za demo izposoje lahko na pultu (knjižničarka `ana.horvat@example.com`) izposodiš knjigo računu agenta.

## Struktura

```
mcp-server/
  src/index.ts    zagon (stdio), dnevnik na stderr
  src/server.ts   orodja in viri
  src/api.ts      odjemalec REST API, prijava z računom agenta
```
