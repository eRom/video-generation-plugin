import { setTimeout as delay } from "node:timers/promises";
import { McpServer } from "@modelcontextprotocol/server";
import type { ServerContext } from "@modelcontextprotocol/server";
import { declaresTasksExtension, TasksExtension } from "@modelcontextprotocol/server/ext/tasks";
import * as z from "zod";
import { resolveMedia } from "./files.ts";
import { checkJob, deliver, JOB_ID, toolError } from "./jobs.ts";
import type { ToolResult } from "./jobs.ts";
import { DEFAULT_MODEL, describeModel, MODEL_IDS } from "./models.ts";
import { errorText } from "./openrouter.ts";
import type { Job, OpenRouterClient } from "./openrouter.ts";
import { buildRequest, InvalidRequestError } from "./request.ts";
import type { VideoInput } from "./request.ts";
import { JobTaskStore } from "./tasks.ts";

/** Past this, a call hands back the job id rather than risk the client's own time limit. */
const DEFAULT_WAIT_MS = 200_000;
const DEFAULT_POLL_MS = 5_000;

const GENERATE_DESCRIPTION = `Generate, edit or extend a video from a prompt and optional images, clips and voices. Takes from one to several minutes. Saves the file on this computer and returns its path, its cost and a temporary link to reuse the clip.

What to send:
- a new clip: prompt alone
- open or end on an exact image: frame_images
- characters, products, places, moves or voices to reuse: input_references. The prompt calls them @Image1, @Video1, @Audio1, counted per type in the order sent
- change a clip: task "edit" with its link in input_references.videos
- continue a clip: task "extend" with its link in input_references.videos

Models:
- meta/muse-video-2 (default): dialogue, consistent characters, sequences. 720p, sound always on, no frame_images
- bytedance/seedance-2.6: finals up to 4K, contact and physics, exact first and last frames. The most expensive
- bytedance/seedance-2.6-flash: same prompts, faster and cheaper, up to 1080p
- alibaba/happywan: longest clips (45 s), most references, precise timing, joining clips. Slow
- google/gemini-omni-1.2-flash: fast cheap tries, one-sentence edits. No voice references, sound always on

Each video is billed by the second to the user's OpenRouter account. list_video_models is free: call it first for the durations, resolutions, ratios and prices of the moment.`;

const media = z.string().trim().min(1);
const IMAGE_SOURCE = "absolute path or public HTTPS URL";

const generateInput = z.object({
  prompt: z.string().trim().min(1).describe("What happens, what we see and hear. For an edit, what changes then what stays"),
  model: z.enum(MODEL_IDS).default(DEFAULT_MODEL),
  task: z.enum(["generate", "edit", "extend"]).optional().describe("edit and extend work on an existing clip. Leave out for a new one"),
  duration: z.number().int().optional().describe("Seconds. For extend, the seconds to add. Leave out for the model's default"),
  resolution: z.string().trim().optional().describe("Such as 480p, 720p, 1080p or 4K, depending on the model"),
  aspect_ratio: z.string().trim().optional().describe("Such as 16:9, 9:16 or 1:1, depending on the model"),
  frame_images: z
    .object({ first_frame: media.optional(), last_frame: media.optional() })
    .optional()
    .describe(`Images the clip starts or ends on, exactly: ${IMAGE_SOURCE}. Cannot be combined with input_references`),
  input_references: z
    .object({
      images: z.array(media).optional().describe(`Each an ${IMAGE_SOURCE}`),
      videos: z.array(media).optional().describe("Public HTTPS URLs only, such as the temporary link of a clip made here"),
      audios: z.array(media).optional().describe("Public HTTPS URLs only"),
    })
    .optional(),
  previous_job_id: z.string().regex(JOB_ID).optional().describe("Job id of a clip made here, to edit or extend it without sending its link. Same model, and only on models that can continue a job"),
  generate_audio: z.boolean().optional().describe("Sound is on unless this is false. Some models always make sound"),
});

export interface ServerOptions {
  client: OpenRouterClient;
  /** Where the videos are saved. */
  directory: string;
  waitMs?: number;
  pollMs?: number;
}

export function createServer({ client, directory, waitMs = DEFAULT_WAIT_MS, pollMs = DEFAULT_POLL_MS }: ServerOptions): McpServer {
  const deliverJob = (job: Job) => deliver(client, job, directory);
  const tasks = new TasksExtension(new JobTaskStore(client, deliverJob));
  const server = new McpServer({ name: "video-generation", title: "Video Generation", version: "0.1.1" }, { extensions: [tasks] });

  server.registerTool(
    "generate_video",
    {
      title: "Generate, edit or extend a video",
      description: GENERATE_DESCRIPTION,
      inputSchema: generateInput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (input, ctx) => {
      let job: Job;
      try {
        job = await client.submit(await prepare(input));
      } catch (error) {
        return toolError(errorText(error));
      }
      return declaresTasksExtension(ctx) ? tasks.create(ctx, { context: { jobId: job.id } }) : waitForVideo(job.id, ctx);
    },
  );

  server.registerTool(
    "get_video_result",
    {
      title: "Get a video result",
      description:
        "Collect the video of an earlier generate_video call from its job id: when that call reported it was still rendering, when its result was lost, or to get a fresh look at the temporary link. Saves the file if it is not there yet. Never starts or bills a generation.",
      inputSchema: z.object({ job_id: z.string().regex(JOB_ID) }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    ({ job_id }, ctx) => waitForVideo(job_id, ctx),
  );

  server.registerTool(
    "list_video_models",
    {
      title: "List video models",
      description:
        "What each video model accepts right now, and its prices, read live from OpenRouter: availability, durations, resolutions, ratios, tasks, frame images, references, sound. Free. Use it before generate_video to choose valid settings and to tell the user what a clip will cost.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async () => {
      try {
        const catalogue = await client.models();
        const text = MODEL_IDS.map((id) => describeModel(id, catalogue.find((model) => model.id === id))).join("\n\n");
        return { content: [{ type: "text", text }] };
      } catch (error) {
        return toolError(errorText(error));
      }
    },
  );

  async function prepare(input: VideoInput) {
    const model = (await client.models()).find(({ id }) => id === input.model);
    if (!model) throw new InvalidRequestError(`${input.model} is not in OpenRouter's catalogue right now. Pick another model.`);
    return buildRequest(await resolveMedia(input), model);
  }

  async function waitForVideo(id: string, ctx: ServerContext): Promise<ToolResult> {
    const later = `Do not generate it again: call get_video_result with job_id "${id}".`;
    const startedAt = Date.now();
    try {
      for (;;) {
        const state = await checkJob(client, id);
        if (!state) return toolError(`OpenRouter does not know the job ${id}, or no longer keeps it.`);
        if (state.done) return await deliverJob(state.job);
        if (Date.now() - startedAt + pollMs > waitMs) {
          return { content: [{ type: "text", text: `${state.message}. The video is not ready yet. ${later}` }] };
        }
        await reportProgress(ctx, Math.round((Date.now() - startedAt) / 1000) + 1, state.message);
        await delay(pollMs, undefined, { signal: ctx.mcpReq.signal });
      }
    } catch (error) {
      return toolError(`${errorText(error)}. ${later}`);
    }
  }

  return server;
}

/** Tells clients that asked for it that the call is alive. The count is in seconds: the protocol wants it to grow. */
async function reportProgress(ctx: ServerContext, progress: number, message: string): Promise<void> {
  const progressToken = ctx.mcpReq._meta?.progressToken;
  if (progressToken === undefined) return;
  await ctx.mcpReq.notify({ method: "notifications/progress", params: { progressToken, progress, message } });
}
