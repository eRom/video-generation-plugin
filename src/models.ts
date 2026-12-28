export const MODEL_IDS = [
  "meta/muse-video-2",
  "bytedance/seedance-2.6",
  "bytedance/seedance-2.6-flash",
  "alibaba/happywan",
  "google/gemini-omni-1.2-flash",
] as const;

export type ModelId = (typeof MODEL_IDS)[number];
export const DEFAULT_MODEL: ModelId = "meta/muse-video-2";

export type Task = "generate" | "edit" | "extend";
export type FrameType = "first_frame" | "last_frame";
export type ReferenceKind = "images" | "videos" | "audios";

/** What OpenRouter's catalogue does not say about a model. Everything else is read live from `CatalogueModel`. */
export interface ModelRules {
  maxReferences: Record<ReferenceKind, number>;
  /** This model refuses `task` and takes its own `omni_reference_task_type` option instead. */
  taskAsProviderOption?: boolean;
  /** Edits and extensions of a supplied clip fail without an explicit duration. */
  sourceNeedsDuration?: boolean;
}

const SEEDANCE_REFERENCES = { images: 30, videos: 10, audios: 10 };

export const RULES: Record<ModelId, ModelRules> = {
  "meta/muse-video-2": { maxReferences: { images: 20, videos: 5, audios: 5 } },
  "bytedance/seedance-2.6": { maxReferences: SEEDANCE_REFERENCES, taskAsProviderOption: true },
  "bytedance/seedance-2.6-flash": { maxReferences: { images: 10, videos: 5, audios: 5 }, taskAsProviderOption: true },
  "alibaba/happywan": { maxReferences: { images: 50, videos: 10, audios: 10 } },
  "google/gemini-omni-1.2-flash": { maxReferences: { images: 6, videos: 3, audios: 0 }, sourceNeedsDuration: true },
};

/** The fields used here of one entry of `GET /videos/models`. `null` means the model does not publish the setting. */
export interface CatalogueModel {
  id: string;
  allowed_passthrough_parameters?: string[] | null;
  default_resolution?: string | null;
  generate_audio?: boolean | null;
  output_modalities?: { type: string; supported_parameters?: Record<string, unknown> }[] | null;
  pricing_skus?: Record<string, string> | null;
  supported_aspect_ratios?: string[] | null;
  supported_durations?: number[] | null;
  supported_frame_images?: string[] | null;
  supported_resolutions?: string[] | null;
  supported_tasks?: string[] | null;
}

export type Sound = "optional" | "always on" | "none" | "unknown";

export function sound(model: CatalogueModel): Sound {
  const video = model.output_modalities?.find(({ type }) => type === "video");
  if (!video?.supported_parameters) return "unknown";
  if ("generate_audio" in video.supported_parameters) return "optional";
  return model.generate_audio ? "always on" : "none";
}

/** "3-15, 20" for [3, 4, ..., 15, 20]. */
export function durationRanges(durations: number[]): string {
  const ranges: [number, number][] = [];
  for (const value of durations.filter((value) => value > 0).sort((a, b) => a - b)) {
    const last = ranges.at(-1);
    if (last && value <= last[1] + 1) last[1] = value;
    else ranges.push([value, value]);
  }
  return ranges.map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`)).join(", ");
}

export function describeModel(id: ModelId, model: CatalogueModel | undefined): string {
  if (!model) return `${id}\n  Not in OpenRouter's catalogue right now: pick another model.`;
  const rules = RULES[id];
  const tasks = rules.taskAsProviderOption ? ["generate", "edit", "extend"] : (model.supported_tasks ?? ["generate"]);
  const durations = model.supported_durations;
  const lines = [
    durations && `Durations: ${durationRanges(durations)} s${durations.includes(-1) ? ", or -1 to let the model choose" : ""}`,
    model.supported_resolutions &&
      `Resolutions: ${model.supported_resolutions.join(", ")}${model.default_resolution ? ` (default ${model.default_resolution})` : ""}`,
    model.supported_aspect_ratios && `Ratios: ${model.supported_aspect_ratios.join(", ")}`,
    `Tasks: ${tasks.join(", ")}`,
    `Frame images: ${model.supported_frame_images?.join(", ") || "none"}`,
    `References, at most: ${Object.entries(rules.maxReferences).map(([kind, max]) => `${max} ${kind}`).join(", ")}`,
    `Sound: ${sound(model)}`,
    model.pricing_skus &&
      `Prices in USD, as OpenRouter labels them: ${Object.entries(model.pricing_skus).map(([sku, price]) => `${sku} ${price}`).join("; ")}`,
  ];
  return [`${id}${id === DEFAULT_MODEL ? " (default)" : ""}`, ...lines.filter(Boolean).map((line) => `  ${line}`)].join("\n");
}
