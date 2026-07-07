export type TacoOSClientOptions = {
  baseUrl: string;
  token?: string;
};

export class TacoOSClient {
  private baseUrl: string;
  private token?: string;

  constructor(options: TacoOSClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.token = options.token;
  }

  setToken(token: string) {
    this.token = token;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
        ...init.headers
      }
    });
    if (!response.ok) throw new Error((await response.json()).error ?? "request_failed");
    return response.json();
  }

  setupStatus() {
    return this.request<{ needsBootstrap: boolean }>("/api/v1/setup/status");
  }

  login(email: string, password: string) {
    return this.request<{ token: string; organizationId: string; branchId: string }>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
  }

  tables() {
    return this.request<unknown[]>("/api/v1/tables");
  }

  products() {
    return this.request<unknown[]>("/api/v1/products");
  }

  orders() {
    return this.request<unknown[]>("/api/v1/orders");
  }
}
