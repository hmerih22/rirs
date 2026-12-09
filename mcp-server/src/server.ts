import { readFile } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { ApiError, LibrariumApi } from "./api.js";

// tipi odgovorov backenda (samo polja, ki jih orodja uporabljajo)
interface Author {
  firstName: string;
  lastName: string;
}
interface BookListItem {
  id: string;
  title: string;
  genre: string;
  publicationYear: number | null;
  authors: Author[];
  availableCopies: number;
  totalCopies: number;
  queueLength: number;
  myReservation: { status: string; position: number | null } | null;
}
interface BookPage {
  items: BookListItem[];
  total: number;
  page: number;
  pageSize: number;
}
interface MyLoan {
  id: string;
  book: { id: string; title: string; authors: Author[] };
  dueDate: string;
  daysLeft: number;
  isOverdue: boolean;
  fine: string;
  extensionCount: number;
  maxExtensions: number;
  extensionBlockedBy: string | null;
}

const authors = (list: Author[]) =>
  list.map((a) => `${a.firstName} ${a.lastName}`.trim()).join(", ");

function ok(text: string, data: unknown): CallToolResult {
  return {
    content: [
      { type: "text", text },
      { type: "text", text: JSON.stringify(data, null, 2) },
    ],
  };
}

// napako backenda (npr. pravilo podaljšanja) vrne agentu kot rezultat orodja
async function run(action: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await action();
  } catch (error) {
    const message =
      error instanceof ApiError
        ? `${error.message}${
            Object.keys(error.fieldErrors).length
              ? ` (${Object.entries(error.fieldErrors)
                  .map(([field, msg]) => `${field}: ${msg}`)
                  .join("; ")})`
              : ""
          }`
        : String(error);
    return { isError: true, content: [{ type: "text", text: message }] };
  }
}

const uuid = (what: string) =>
  z.string().uuid({ message: `${what} mora biti UUID iz rezultata drugega orodja.` });

export function createServer(api: LibrariumApi, docsDir: URL): McpServer {
  const server = new McpServer({ name: "librarium", version: "1.0.0" });

  // ---------- orodja za branje ----------

  server.registerTool(
    "isci_katalog",
    {
      title: "Iskanje po katalogu",
      description:
        "Poišče knjige v katalogu knjižnice Librarium po naslovu, avtorju ali ISBN. Vrne id knjige, naslov, avtorje, število prostih in vseh izvodov, dolžino čakalne vrste in mojo rezervacijo. Id knjige uporabi za orodji podrobnosti_knjige in rezerviraj_knjigo.",
      inputSchema: {
        iskanje: z
          .string()
          .trim()
          .min(3, { message: "Iskalni niz mora imeti vsaj 3 znake." })
          .max(100, { message: "Iskalni niz ima lahko največ 100 znakov." })
          .describe("Del naslova, ime ali priimek avtorja ali ISBN, vsaj 3 znaki"),
        zanr: z.string().trim().max(100).optional().describe("Žanr, npr. roman"),
        stran: z.number().int().min(1).default(1).describe("Stran rezultatov, po 20 knjig"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ iskanje, zanr, stran }) =>
      run(async () => {
        const params = new URLSearchParams({ q: iskanje, page: String(stran) });
        if (zanr) params.set("genre", zanr);
        const page = await api.request<BookPage>(`/books?${params}`);
        const lines = page.items.map(
          (b) =>
            `- ${b.title} (${authors(b.authors)}), prosti izvodi ${b.availableCopies}/${b.totalCopies}, v vrsti ${b.queueLength}${
              b.myReservation ? `, moja rezervacija: ${b.myReservation.status}` : ""
            } [id ${b.id}]`,
        );
        return ok(
          `Najdenih ${page.total} knjig (stran ${page.page}).\n${lines.join("\n")}`,
          page.items,
        );
      }),
  );

  server.registerTool(
    "podrobnosti_knjige",
    {
      title: "Podrobnosti knjige",
      description:
        "Vrne podrobnosti ene knjige: avtorje, žanr, leto, izvode, razpoložljivost, čakalno vrsto in mojo rezervacijo.",
      inputSchema: { knjigaId: uuid("knjigaId").describe("Id knjige iz orodja isci_katalog") },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ knjigaId }) =>
      run(async () => {
        const book = await api.request<BookListItem>(`/books/${knjigaId}`);
        return ok(`${book.title} (${authors(book.authors)})`, book);
      }),
  );

  server.registerTool(
    "moje_izposoje",
    {
      title: "Moje izposoje",
      description:
        "Vrne aktivne izposoje prijavljenega bralca (računa agenta): naslov, rok vrnitve, zamudo, zamudnino, število podaljšanj in razlog, zakaj podaljšanje ni mogoče (extensionBlockedBy). Id izposoje uporabi za orodje podaljsaj_izposojo.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () =>
      run(async () => {
        const loans = await api.request<MyLoan[]>("/me/loans");
        const lines = loans.map(
          (l) =>
            `- ${l.book.title}: rok ${l.dueDate}${l.isOverdue ? " (zamujena)" : ""}, podaljšano ${l.extensionCount} od ${l.maxExtensions}${
              l.extensionBlockedBy ? `, podaljšanje ni mogoče: ${l.extensionBlockedBy}` : ", lahko se podaljša"
            } [id ${l.id}]`,
        );
        return ok(
          loans.length ? `Aktivne izposoje (${loans.length}):\n${lines.join("\n")}` : "Ni aktivnih izposoj.",
          loans,
        );
      }),
  );

  // ---------- orodja za pisanje ----------

  server.registerTool(
    "podaljsaj_izposojo",
    {
      title: "Podaljšaj izposojo",
      description:
        "Podaljša eno aktivno izposojo prijavljenega bralca za število dni iz pravil knjižnice (privzeto 7 od trenutnega roka). Ni mogoče, če je izposoja zamujena, je dosežena meja podaljšanj ali naslov čaka drug bralec; takrat vrne razlog. Spremeni podatke v knjižnici.",
      inputSchema: { izposojaId: uuid("izposojaId").describe("Id izposoje iz orodja moje_izposoje") },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    ({ izposojaId }) =>
      run(async () => {
        const result = await api.request<{ message: string; dueDate: string }>(
          `/me/loans/${izposojaId}/extend`,
          { method: "POST" },
        );
        return ok(result.message, result);
      }),
  );

  server.registerTool(
    "rezerviraj_knjigo",
    {
      title: "Rezerviraj knjigo",
      description:
        "Rezervira knjigo za prijavljenega bralca in ga uvrsti v čakalno vrsto. Mogoče je samo, če knjiga nima prostega izvoda; veljajo pravila knjižnice (največ aktivnih rezervacij, brez podvojenih). Spremeni podatke v knjižnici.",
      inputSchema: { knjigaId: uuid("knjigaId").describe("Id knjige iz orodja isci_katalog") },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    ({ knjigaId }) =>
      run(async () => {
        const reservation = await api.request<unknown>("/reservations", {
          method: "POST",
          body: JSON.stringify({ bookId: knjigaId }),
        });
        return ok("Rezervacija je ustvarjena.", reservation);
      }),
  );

  // ---------- viri ----------

  const doc = (file: string) => readFile(new URL(file, docsDir), "utf8");

  server.registerResource(
    "podatkovni-model",
    "librarium://docs/podatkovni-model",
    {
      title: "Podatkovni model Librarium",
      description:
        "Entitete (član, knjiga, avtor, izvod, izposoja, rezervacija, nastavitev), njihova polja, povezave in stanja. Preberi pred delom z orodji.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/markdown", text: await doc("03-podatkovni-model.md") }],
    }),
  );

  server.registerResource(
    "uporabniske-zgodbe",
    "librarium://docs/uporabniske-zgodbe",
    {
      title: "Uporabniške zgodbe in pravila",
      description:
        "Uporabniške zgodbe s kriteriji sprejemljivosti, npr. pravila izposoje, rezervacij in podaljšanja (US-03, US-05, US-08).",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/markdown", text: await doc("05-uporabniske-zgodbe.md") }],
    }),
  );

  return server;
}
