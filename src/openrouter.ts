import type { CatalogueModel } from "./models.ts";
import type { VideoRequest } from "./request.ts";

/** The answer of `POST /videos` and `GET /videos/{id}`. */
export interface Job {
  id: string;
  status: string;
  status_detail?: string;
  progress?: number;
  error?: unknown;
  /** Seconds. When the signed `urls` stop working. */
  expires_at?: number;
  /** Signed: anyone holding one can download the video. Absent when OpenRouter keeps no copy. */
  urls?: string[];
  /** Need the API key. */
  unsigned_urls?: string[];
  usage?: { cost?: number | null };
}

export class OpenRouterError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const HINTS: Record<number, string> = {
  401: "The OpenRouter API key is missing or invalid.",
  402: "The balance may still be positive: OpenRouter holds the estimated cost of running jobs against it. Let them finish, try a shorter clip or a lower resolution, or ask the user to check https://openrouter.ai/credits",
  403: "The key may be disabled or at its spending limit, or the content refused.",
  413: "The images sent are too heavy. Reduce them, or pass public HTTPS links.",
  429: "OpenRouter is rate limiting this key. Wait a moment before retrying.",
};

const READ_TIMEOUT_MS = 30_000;
const SUBMIT_TIMEOUT_MS = 180_000;
const CATALOGUE_TTL_MS = 10 * 60_000;

export class OpenRouterClient {
  readonly #apiKey: string;
  readonly #baseUrl: string;
  #catalogue: { models: CatalogueModel[]; readAt: number } | undefined;

  constructor(apiKey: string, baseUrl = "https://openrouter.ai/api/v1") {
    this.#apiKey = apiKey;
    this.#baseUrl = baseUrl;
  }

  async models(): Promise<CatalogueModel[]> {
    if (!this.#catalogue || Date.now() - this.#catalogue.readAt > CATALOGUE_TTL_MS) {
      const { data } = await this.#call<{ data: CatalogueModel[] }>("/videos/models").catch((error: unknown) => {
        throw error instanceof OpenRouterError ? error : new Error(`OpenRouter cannot be reached (${errorText(error)}). Nothing was generated or billed.`);
      });
      this.#catalogue = { models: data, readAt: Date.now() };
    }
    return this.#catalogue.models;
  }

  /** Never retried: a repeated submission would be billed twice. */
  async submit(request: VideoRequest): Promise<Job> {
    if (!this.#apiKey) throw new OpenRouterError(401, "No OpenRouter API key. The user can set one in the plugin's settings, or in the OPENROUTER_API_KEY variable.");
    try {
      return await this.#call<Job>("/videos", request);
    } catch (error) {
      if (error instanceof OpenRouterError) throw error;
      throw new Error(`The request was sent but no answer came back (${errorText(error)}). The video may be rendering and billed: ask the user to check https://openrouter.ai/activity before trying again.`);
    }
  }

  /** `undefined` when OpenRouter does not know the job, or no longer keeps it. */
  async job(id: string): Promise<Job | undefined> {
    try {
      return await this.#call<Job>(`/videos/${encodeURIComponent(id)}`);
    } catch (error) {
      if (error instanceof OpenRouterError && error.status === 404) return undefined;
      throw error;
    }
  }

  async download(job: Job, index: number): Promise<Response> {
    const signed = job.urls?.[index];
    const unsigned = job.unsigned_urls?.[index];
    if (!signed && !unsigned) throw new Error("OpenRouter gave no download link");
    // The key only ever goes to OpenRouter.
    if (!signed && !this.#isOpenRouter(unsigned!)) throw new Error("the download link does not point to OpenRouter");
    const response = await fetch(signed ?? unsigned!, signed ? {} : { headers: this.#headers() });
    if (!response.ok || !response.body) throw new Error(`the download failed with HTTP ${response.status}`);
    return response;
  }

  #isOpenRouter(link: string): boolean {
    const { origin, protocol, hostname } = new URL(link);
    return origin === new URL(this.#baseUrl).origin || (protocol === "https:" && (hostname === "openrouter.ai" || hostname.endsWith(".openrouter.ai")));
  }

  #headers(): Record<string, string> {
    return { "X-OpenRouter-Title": "video-generation-plugin", ...(this.#apiKey ? { Authorization: `Bearer ${this.#apiKey}` } : {}) };
  }

  async #call<Result>(path: string, body?: unknown): Promise<Result> {
    const response = await fetch(this.#baseUrl + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { ...this.#headers(), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? null : JSON.stringify(body),
      signal: AbortSignal.timeout(body === undefined ? READ_TIMEOUT_MS : SUBMIT_TIMEOUT_MS),
    });
    if (response.ok) return (await response.json()) as Result;
    const message = apiMessage(await response.text()) || `HTTP ${response.status}`;
    throw new OpenRouterError(response.status, [message, HINTS[response.status]].filter(Boolean).join(" - "));
  }
}

/** The readable part of an error: a string, a JSON string, or nested `error` and `message` fields. */
export function apiMessage(value: unknown): string {
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === "object") return apiMessage(parsed);
    } catch {
      // Plain text.
    }
    return value.slice(0, 500);
  }
  if (value && typeof value === "object") {
    if ("error" in value) return apiMessage(value.error);
    if ("message" in value) return apiMessage(value.message);
  }
  return "";
}

export function errorText(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  return error.cause instanceof Error && error.cause.message ? `${error.message}: ${error.cause.message}` : error.message;
}
