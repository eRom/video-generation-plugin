import type { DetailedTask, Task, TaskStore } from "@modelcontextprotocol/server/ext/tasks";
import { checkJob, JOB_ID } from "./jobs.ts";
import type { ToolResult } from "./jobs.ts";
import type { Job, OpenRouterClient } from "./openrouter.ts";

const TTL_MS = 24 * 60 * 60_000;
const POLL_INTERVAL_MS = 5_000;

/** Lets clients that support MCP Tasks wait in the background. OpenRouter holds the state: a task id is a job id. */
export class JobTaskStore implements TaskStore {
  readonly #client: OpenRouterClient;
  readonly #deliver: (job: Job) => Promise<ToolResult>;

  constructor(client: OpenRouterClient, deliver: (job: Job) => Promise<ToolResult>) {
    this.#client = client;
    this.#deliver = deliver;
  }

  async create({ context }: { context?: Record<string, unknown> }): Promise<Task> {
    return { ...describe(context?.jobId as string), status: "working" };
  }

  async get(taskId: string): Promise<DetailedTask | undefined> {
    const state = JOB_ID.test(taskId) ? await checkJob(this.#client, taskId) : undefined;
    if (!state) return undefined;
    if (!state.done) return { ...describe(taskId), status: "working", statusMessage: state.message };
    return { ...describe(taskId), status: "completed", result: await this.#deliver(state.job) };
  }

  /** These tasks never ask for input. */
  async update(taskId: string): Promise<boolean> {
    return JOB_ID.test(taskId);
  }

  /** Acknowledged only: OpenRouter cannot cancel a job, so it still finishes and is billed. */
  async cancel(taskId: string): Promise<boolean> {
    return JOB_ID.test(taskId);
  }
}

function describe(taskId: string) {
  // Job ids read gen-vid-<seconds>-<random>.
  const seconds = Number(/^gen-vid-(\d{10})-/.exec(taskId)?.[1]);
  const now = new Date();
  return {
    taskId,
    createdAt: (seconds ? new Date(seconds * 1000) : now).toISOString(),
    lastUpdatedAt: now.toISOString(),
    ttlMs: TTL_MS,
    pollIntervalMs: POLL_INTERVAL_MS,
  };
}
