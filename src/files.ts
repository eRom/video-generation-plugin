import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, mkdir, readFile, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import type { Job, OpenRouterClient } from "./openrouter.ts";
import { InvalidRequestError } from "./request.ts";
import type { VideoInput } from "./request.ts";

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };

/** Replaces local images by their content, and checks that everything else is a public link. */
export async function resolveMedia(input: VideoInput): Promise<VideoInput> {
  const { frame_images: frames, input_references: references } = input;
  const image = (source: string | undefined) => (source === undefined ? undefined : readImage(source));
  return {
    ...input,
    ...(frames && { frame_images: { first_frame: await image(frames.first_frame), last_frame: await image(frames.last_frame) } }),
    ...(references && {
      input_references: {
        images: await Promise.all((references.images ?? []).map(readImage)),
        videos: (references.videos ?? []).map(requireLink),
        audios: (references.audios ?? []).map(requireLink),
      },
    }),
  };
}

async function readImage(source: string): Promise<string> {
  if (source.startsWith("https://")) return source;
  const path = source.startsWith("~/") ? join(homedir(), source.slice(2)) : source;
  if (!isAbsolute(path)) throw new InvalidRequestError(`${source} is neither an absolute path nor an HTTPS URL.`);
  const bytes = await readFile(path).catch(() => {
    throw new InvalidRequestError(`Cannot read ${source}.`);
  });
  const type = imageType(bytes);
  if (!type) throw new InvalidRequestError(`${source} is not a PNG, JPEG or WebP image. Convert it first.`);
  if (bytes.length > MAX_IMAGE_BYTES) throw new InvalidRequestError(`${source} is over 20 MB. Reduce it first.`);
  return `data:image/${type};base64,${bytes.toString("base64")}`;
}

function requireLink(source: string): string {
  if (source.startsWith("https://")) return source;
  throw new InvalidRequestError(
    `${source} is not a public HTTPS link, the only form accepted for videos and audio. For a clip made here, use the temporary link that came with it: get_video_result gives it again. For another file, ask the user to put it online.`,
  );
}

function imageType(bytes: Buffer): string | undefined {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpeg";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "webp";
  return undefined;
}

/** Saves one output of a finished job and returns its path. A file already saved is not downloaded again. */
export async function saveVideo(client: OpenRouterClient, job: Job, index: number, directory: string): Promise<string> {
  const name = index === 0 ? job.id : `${job.id}-${index + 1}`;
  for (const extension of Object.values(EXTENSIONS)) {
    const existing = join(directory, `${name}.${extension}`);
    if (await access(existing).then(() => true, () => false)) return existing;
  }
  await mkdir(directory, { recursive: true });
  const response = await client.download(job, index);
  const type = response.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
  const path = join(directory, `${name}.${EXTENSIONS[type] ?? "mp4"}`);
  const partial = `${path}.${randomUUID()}.part`;
  try {
    await pipeline(Readable.fromWeb(response.body as ReadableStream), createWriteStream(partial));
    await rename(partial, path);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
  return path;
}
