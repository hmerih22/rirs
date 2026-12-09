// Odjemalec za REST API backenda Librarium.
// Prijavi se z ločenim računom agenta (poverilnice iz okoljskih spremenljivk)
// in žeton ponovno pridobi, ko poteče.

export interface Config {
  apiUrl: string;
  email: string;
  password: string;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const apiUrl = (env.LIBRARIUM_API_URL ?? "http://localhost:3001").replace(/\/+$/, "");
  const email = env.LIBRARIUM_EMAIL ?? "";
  const password = env.LIBRARIUM_PASSWORD ?? "";
  return { apiUrl, email, password };
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

interface ErrorBody {
  message?: string | string[];
  errors?: Record<string, string>;
}

export class LibrariumApi {
  private token: string | null = null;

  constructor(private readonly config: Config) {}

  private async login(): Promise<string> {
    const { email, password, apiUrl } = this.config;
    if (!email || !password) {
      throw new ApiError(
        0,
        "Manjkata LIBRARIUM_EMAIL in LIBRARIUM_PASSWORD. Nastavi ju kot okoljski spremenljivki (glej mcp-server/README.md).",
      );
    }
    const res = await this.fetch(`${apiUrl}/auth/login`, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const body = (await res.json()) as { accessToken: string };
    this.token = body.accessToken;
    return this.token;
  }

  private async fetch(url: string, init: RequestInit): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(url, {
        ...init,
        headers: { "Content-Type": "application/json", ...init.headers },
      });
    } catch {
      throw new ApiError(
        0,
        `Backend na ${this.config.apiUrl} ni dosegljiv. Ali aplikacija teče?`,
      );
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as ErrorBody;
      const message = Array.isArray(body.message)
        ? body.message.join(", ")
        : (body.message ?? `Napaka ${res.status}`);
      throw new ApiError(res.status, message, body.errors);
    }
    return res;
  }

  // ob 401 (potekel žeton) se enkrat ponovno prijavi
  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const send = async (token: string) =>
      this.fetch(`${this.config.apiUrl}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${token}`, ...init.headers },
      });
    let res: Response;
    try {
      res = await send(this.token ?? (await this.login()));
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      res = await send(await this.login());
    }
    return (await res.json()) as T;
  }
}
