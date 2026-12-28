import { saveVideo } from "./files.ts";
import { apiMessage, errorText, OpenRouterError } from "./openrouter.ts";
import type { Job, OpenRouterClient } from "./openrouter.ts";

/** Job ids end up in a URL and in a file name: nothing that could leave either. */
export const JOB_ID = /^[\w-]{1,128}$/;

export interface ToolResult {
  [key: string]: unknown;
  content: { type: "text"; text: string }[];
  isError?: boolean;
}

export type JobState = { done: false; message: string } | { done: true; job: Job };

const STEPS: Record<string, string> = {
  submitting: "Sending to the provider",
  queued_at_provider: "Queued at the provider",
  generating: "Rendering",
  finalizing: "Finalizing",
};

/** `undefined` when the job is unknown. A hiccup while asking is not an answer: the job is still running. */
export async function checkJob(client: OpenRouterClient, id: string): Promise<JobState | undefined> {
  let job: Job | undefined;
  try {
    job = await client.job(id);
  } catch (error) {
    if (error instanceof OpenRouterError && error.status !== 429 && error.status < 500) throw error;
    return { done: false, message: `OpenRouter did not answer (${errorText(error)}), asking again` };
  }
  if (!job) return undefined;
  if (["completed", "failed", "cancelled", "expired"].includes(job.status)) return { done: true, job };
  const step = STEPS[job.status_detail ?? ""] ?? "Rendering";
  return { done: false, message: job.progress === undefined ? step : `${step}, ${Math.round(job.progress)}%` };
}

/** Saves the videos of a finished job and tells what came out of it. */
export async function deliver(client: OpenRouterClient, job: Job, directory: string): Promise<ToolResult> {
  const cost = job.usage?.cost;
  const footer = [...(cost == null ? [] : [`Cost: $${Number(cost.toFixed(4))}`]), `Job id: ${job.id}`];
  if (job.status !== "completed") {
    return toolError([`No video was generated (${job.status}). ${apiMessage(job.error)}`.trim(), ...footer].join("\n"));
  }
  const count = Math.max(job.urls?.length ?? 0, job.unsigned_urls?.length ?? 0);
  if (count === 0) return toolError(["The video is finished, but OpenRouter gives no download link for it: it expired, or this key may not download it.", ...footer].join("\n"));

  const lines: string[] = [];
  let failed = false;
  for (let index = 0; index < count; index++) {
    try {
      lines.push(`Saved: ${await saveVideo(client, job, index, directory)}`);
    } catch (error) {
      failed = true;
      lines.push(`The video is finished and paid for, but could not be saved: ${errorText(error)}. Do not generate it again: call get_video_result with job_id "${job.id}".`);
    }
  }
  const links = job.urls ?? [];
  if (links.length > 0) {
    const until = job.expires_at ? ` until ${new Date(job.expires_at * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC` : "";
    lines.push(`Temporary link, to edit or extend this clip${until} (whoever has it can download the video): ${links.join(" ")}`);
  }
  return { content: [{ type: "text", text: [...lines, ...footer].join("\n") }], ...(failed && { isError: true }) };
}

export function toolError(text: string): ToolResult {
  return { isError: true, content: [{ type: "text", text }] };
}
