import { durationRanges, RULES, sound } from "./models.ts";
import type { CatalogueModel, FrameType, ModelId, ReferenceKind, Task } from "./models.ts";

export class InvalidRequestError extends Error {}

export interface VideoInput {
  prompt: string;
  model: ModelId;
  task?: Task | undefined;
  duration?: number | undefined;
  resolution?: string | undefined;
  aspect_ratio?: string | undefined;
  frame_images?: { [frame in FrameType]?: string | undefined } | undefined;
  input_references?: { [kind in ReferenceKind]?: string[] | undefined } | undefined;
  previous_job_id?: string | undefined;
  generate_audio?: boolean | undefined;
}

type MediaPart =
  | { type: "image_url"; image_url: { url: string } }
  | { type: "video_url"; video_url: { url: string } }
  | { type: "audio_url"; audio_url: { url: string } };

/** The body of `POST /videos`. */
export interface VideoRequest {
  model: string;
  prompt: string;
  task?: Task;
  duration?: number;
  resolution?: string;
  aspect_ratio?: string;
  frame_images?: { type: "image_url"; image_url: { url: string }; frame_type: FrameType }[];
  input_references?: MediaPart[];
  previous_job_id?: string;
  generate_audio?: boolean;
  provider?: { options: { byteplus: { omni_reference_task_type: "reference" | "edit" | "extend" } } };
}

/** Every refusal here is free, while OpenRouter may accept the same mistake and fail minutes later. */
export function buildRequest(input: VideoInput, model: CatalogueModel): VideoRequest {
  const rules = RULES[input.model];
  const { images = [], videos = [], audios = [] } = input.input_references ?? {};
  const frames = (["first_frame", "last_frame"] as const).flatMap((frame_type) => {
    const url = input.frame_images?.[frame_type];
    return url ? [{ type: "image_url" as const, image_url: { url }, frame_type }] : [];
  });
  const hasReferences = images.length + videos.length + audios.length > 0;
  const fromSource = input.task === "edit" || input.task === "extend";

  if (frames.length > 0 && hasReferences) {
    refuse(`frame_images and input_references cannot be combined: the references would be ignored. Put every image in input_references and write in the prompt which one the clip opens on.`);
  }
  for (const { frame_type } of frames) {
    if (model.supported_frame_images?.includes(frame_type)) continue;
    refuse(`${input.model} does not take a ${frame_type}. Send the image in input_references and say in the prompt where it goes, or pick another model.`);
  }
  for (const [kind, sent] of Object.entries({ images, videos, audios }) as [ReferenceKind, string[]][]) {
    const max = rules.maxReferences[kind];
    if (sent.length > max) refuse(`${input.model} accepts ${max === 0 ? "no" : `at most ${max}`} ${kind} in input_references, got ${sent.length}.`);
  }
  if (fromSource && videos.length === 0 && !input.previous_job_id) {
    refuse(`task "${input.task}" needs the clip to work on: its link in input_references.videos, or previous_job_id for a clip made here.`);
  }
  if (input.previous_job_id) {
    if (!fromSource) refuse(`previous_job_id needs task "edit" or "extend".`);
    if (videos.length > 0) refuse(`Send the clip once: either previous_job_id or input_references.videos.`);
    if (rules.taskAsProviderOption) refuse(`${input.model} cannot continue from a job id. Send the clip's link in input_references.videos.`);
  }

  const request: VideoRequest = { model: input.model, prompt: input.prompt };
  if (frames.length > 0) request.frame_images = frames;
  if (hasReferences) {
    request.input_references = [
      ...images.map((url) => ({ type: "image_url" as const, image_url: { url } })),
      ...videos.map((url) => ({ type: "video_url" as const, video_url: { url } })),
      ...audios.map((url) => ({ type: "audio_url" as const, audio_url: { url } })),
    ];
  }
  if (input.previous_job_id) request.previous_job_id = input.previous_job_id;

  let { duration } = input;
  if (rules.taskAsProviderOption) {
    if (input.task && hasReferences && model.allowed_passthrough_parameters?.includes("omni_reference_task_type")) {
      const omni_reference_task_type = input.task === "generate" ? "reference" : input.task;
      request.provider = { options: { byteplus: { omni_reference_task_type } } };
    }
    if (fromSource && input.aspect_ratio) refuse(`${input.model} takes the ratio of the source clip here. Remove aspect_ratio.`);
    if (input.task === "edit") {
      if (duration !== undefined && duration !== -1) refuse(`${input.model} keeps the length of the clip it edits. Remove duration.`);
      duration = -1;
    }
  } else if (fromSource) {
    request.task = supported(input.model, "task", input.task, model.supported_tasks ?? ["generate"]);
  } else if (videos.length > 0 && model.supported_tasks?.includes("generate")) {
    // Without it, some models take a lone clip as the source of an edit.
    request.task = "generate";
  }
  if (rules.sourceNeedsDuration && fromSource && videos.length > 0 && duration === undefined) {
    refuse(`${input.model} needs an explicit duration to ${input.task} a clip: ${input.task === "edit" ? "the length of the source" : "the seconds to add"}.`);
  }

  if (duration !== undefined) {
    const durations = model.supported_durations;
    if (durations && !durations.includes(duration)) {
      refuse(`${input.model} does not support a duration of ${duration} s. Supported: ${durationRanges(durations)} s${durations.includes(-1) ? ", or -1" : ""}.`);
    }
    request.duration = duration;
  }
  const resolution = supported(input.model, "resolution", input.resolution, model.supported_resolutions);
  if (resolution) request.resolution = resolution;
  const aspectRatio = supported(input.model, "aspect_ratio", input.aspect_ratio, model.supported_aspect_ratios);
  if (aspectRatio) request.aspect_ratio = aspectRatio;

  const audio = sound(model);
  if (input.generate_audio === false && audio === "always on") {
    refuse(`${input.model} always makes sound. Remove generate_audio and strip the track from the file afterwards.`);
  }
  if (input.generate_audio && audio === "none") refuse(`${input.model} makes silent videos only. Remove generate_audio or pick another model.`);
  // Left out, OpenRouter turns the sound off on models that declare no default.
  if (audio === "optional") request.generate_audio = input.generate_audio ?? true;
  else if (audio === "unknown" && input.generate_audio !== undefined) request.generate_audio = input.generate_audio;

  return request;
}

/** `null` means the catalogue lists nothing for this setting: OpenRouter then decides. */
function supported<Value extends string>(model: ModelId, name: string, value: Value | undefined, allowed: readonly string[] | null | undefined): Value | undefined {
  if (value === undefined || !allowed) return value;
  const match = allowed.find((candidate) => candidate.toLowerCase() === value.toLowerCase());
  if (match === undefined) refuse(`${model} does not support ${name} "${value}". Supported: ${allowed.join(", ") || "none"}.`);
  return match as Value;
}

function refuse(message: string): never {
  throw new InvalidRequestError(message);
}
