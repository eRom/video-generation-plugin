import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { CatalogueModel } from "../src/models.ts";
import type { Job } from "../src/openrouter.ts";

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
const RATIOS = ["16:9", "9:16", "1:1"];
const FRAMES = ["first_frame", "last_frame"];
const video = (...names: string[]) => [{ type: "video", supported_parameters: Object.fromEntries(names.map((name) => [name, { type: "boolean" }])) }];

/** Invented values, in the shape the official SDK documents. Not a copy of OpenRouter's catalogue. */
export const CATALOGUE: CatalogueModel[] = [
  {
    id: "meta/muse-video-2",
    default_resolution: "720p",
    generate_audio: true,
    output_modalities: video("duration"),
    pricing_skus: { duration_seconds_720p: "0.05" },
    supported_aspect_ratios: RATIOS,
    supported_durations: range(2, 30),
    supported_frame_images: null,
    supported_resolutions: ["480p", "720p"],
    supported_tasks: ["generate", "edit", "extend"],
  },
  {
    id: "bytedance/seedance-2.6",
    allowed_passthrough_parameters: ["omni_reference_task_type"],
    generate_audio: true,
    output_modalities: video("duration", "generate_audio"),
    supported_aspect_ratios: RATIOS,
    supported_durations: [-1, ...range(4, 30)],
    supported_frame_images: FRAMES,
    supported_resolutions: ["480p", "720p", "1080p", "4K"],
    supported_tasks: null,
  },
  {
    id: "alibaba/happywan",
    generate_audio: true,
    output_modalities: video("duration", "generate_audio"),
    supported_aspect_ratios: RATIOS,
    supported_durations: range(3, 45),
    supported_frame_images: FRAMES,
    supported_resolutions: ["720p", "1080p"],
    supported_tasks: ["generate", "edit", "extend"],
  },
  {
    id: "google/gemini-omni-1.2-flash",
    generate_audio: true,
    output_modalities: video("duration"),
    supported_aspect_ratios: ["16:9", "9:16"],
    supported_durations: range(3, 15),
    supported_frame_images: FRAMES,
    supported_resolutions: ["720p", "1080p", "4K"],
    supported_tasks: ["generate", "edit", "extend"],
  },
];

export const JOB = "gen-vid-1798459341-abcdefghij0123456789";
export const VIDEO = Buffer.from("not really a video");

type Answer = Partial<Job> | { http: number; body?: unknown };

export interface FakeOpenRouter {
  baseUrl: string;
  submitted: Record<string, unknown>[];
  downloads: { path: string; authorization: string | undefined }[];
  polls: number;
  /** What each poll answers, in order. The last one repeats. */
  answers: Answer[];
  onSubmit: Answer;
  close(): Promise<void>;
}

export async function fakeOpenRouter(): Promise<FakeOpenRouter> {
  const http = createServer(async (request, response) => {
    const path = request.url ?? "";
    const send = (status: number, body: unknown) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    const answer = (value: Answer, status: number) =>
      "http" in value ? send(value.http, value.body ?? {}) : send(status, { id: JOB, polling_url: `${fake.baseUrl}/videos/${JOB}`, status: "pending", ...value });
    if (path === "/api/v1/videos/models") return send(200, { data: CATALOGUE });
    if (path === "/api/v1/videos" && request.method === "POST") {
      let body = "";
      for await (const chunk of request) body += chunk;
      fake.submitted.push(JSON.parse(body));
      return answer(fake.onSubmit, 202);
    }
    if (path === `/api/v1/videos/${JOB}`) return answer(fake.answers[Math.min(fake.polls++, fake.answers.length - 1)]!, 200);
    if (path.startsWith("/files/")) {
      fake.downloads.push({ path, authorization: request.headers.authorization });
      return response.writeHead(200, { "content-type": "video/mp4" }).end(VIDEO);
    }
    return send(404, { error: { message: "Not found" } });
  });
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const fake: FakeOpenRouter = {
    baseUrl: `${origin}/api/v1`,
    submitted: [],
    downloads: [],
    polls: 0,
    answers: [{ status: "completed", urls: [`${origin}/files/signed`], unsigned_urls: [`${origin}/files/unsigned`], expires_at: 1798545741, usage: { cost: 0.25 } }],
    onSubmit: {},
    close: () => new Promise((resolve) => { http.closeAllConnections(); http.close(() => resolve()); }),
  };
  return fake;
}
