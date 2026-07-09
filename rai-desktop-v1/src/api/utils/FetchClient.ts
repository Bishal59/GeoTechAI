import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import { isTauri } from "@/utils/env";

interface FetchClientOptions {
  baseURL?: string;
  headers?: Record<string, string>;
}

class FetchClient {
  private baseURL: string;
  private defaultHeaders: Record<string, string>;

  private constructor(options?: FetchClientOptions) {
    const isTauriEnv = isTauri();

    this.baseURL =
      options?.baseURL ?? (isTauriEnv ? "http://localhost:4000/api" : "/api");
    this.defaultHeaders = options?.headers ?? {};
  }

  static create(options?: FetchClientOptions): FetchClient {
    return new FetchClient(options);
  }

  static createMediaClient(options?: FetchClientOptions): FetchClient {
    const isTauriEnv = isTauri();

    const baseURL =
      options?.baseURL ?? (isTauriEnv ? "http://localhost:4000" : "");
    return new FetchClient({ ...options, baseURL });
  }

  private async handleError(response: Response): Promise<never> {
    let message = "Something went wrong. Please try again.";

    try {
      const data = await response.clone().json();

      message =
        data?.error || data?.message || data?.detail || JSON.stringify(data);
    } catch {
      try {
        const text = await response.text();
        if (text) {
          message = text;
        }
      } catch {}
    }

    throw new Error(message);
  }

  private async internalFetch(url: string, options: any): Promise<Response> {
    let response: Response;
    if (isTauri()) {
      response = (await tauriFetch(url, options)) as unknown as Response;
    } else {
      response = await fetch(url, options);
    }

    if (response.status === 403) {
      try {
        const clone = response.clone();
        const body = await clone.json();
        if (
          body &&
          body.credits === 0 &&
          body.error === "Insufficient credits"
        ) {
          window.dispatchEvent(new CustomEvent("insufficient-credits"));
        }
      } catch {
        // ignore
      }
    }

    return response;
  }

  private buildUrl(url: string): string {
    const token = localStorage.getItem("token");
    if (token) {
      this.defaultHeaders.Authorization = `Bearer ${token}`;
    }
    if (url.startsWith("http://") || url.startsWith("https://")) {
      return url;
    }
    // Combine baseURL and url properly
    return this.baseURL.replace(/\/$/, "") + "/" + url.replace(/^\//, "");
  }

  async get(url: string, headers?: Record<string, string>): Promise<any> {
    const urlVal = this.buildUrl(url);
    const response = await this.internalFetch(urlVal, {
      method: "GET",
      headers: { ...this.defaultHeaders, ...headers },
    });
    if (!response.ok) {
      return this.handleError(response);
    }
    return response;
  }

  async post(
    url: string,
    body?: any,
    headers?: Record<string, string>,
  ): Promise<any> {
    const urlVal = this.buildUrl(url);
    const response = await this.internalFetch(urlVal, {
      method: "POST",
      body,
      headers: { ...this.defaultHeaders, ...headers },
    });

    if (!response.ok) {
      return this.handleError(response);
    }

    return response;
  }

  async patch(
    url: string,
    body?: any,
    headers?: Record<string, string>,
  ): Promise<any> {
    const urlVal = this.buildUrl(url);

    const response = await this.internalFetch(urlVal, {
      method: "PATCH",
      body,
      headers: { ...this.defaultHeaders, ...headers },
    });

    if (!response.ok) {
      return this.handleError(response);
    }

    return response;
  }

  async put(
    url: string,
    body?: any,
    headers?: Record<string, string>,
  ): Promise<any> {
    const urlVal = this.buildUrl(url);

    const response = await this.internalFetch(urlVal, {
      method: "PUT",
      body,
      headers: { ...this.defaultHeaders, ...headers },
    });

    if (!response.ok) {
      return this.handleError(response);
    }

    return response;
  }
  async delete(url: string, headers?: Record<string, string>): Promise<any> {
    const urlVal = this.buildUrl(url);

    const response = await this.internalFetch(urlVal, {
      method: "DELETE",
      headers: { ...this.defaultHeaders, ...headers },
    });

    if (!response.ok) {
      return this.handleError(response);
    }

    return response;
  }

  async getBlob(url: string, headers?: Record<string, string>): Promise<Blob> {
    const urlVal = this.buildUrl(url);

    const response = await this.internalFetch(urlVal, {
      method: "GET",
      headers: { ...this.defaultHeaders, ...headers },
    });

    if (!response.ok) {
      return this.handleError(response);
    }

    return await response.blob();
  }
}

export default FetchClient;
