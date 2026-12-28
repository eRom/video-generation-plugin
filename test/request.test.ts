import assert from "node:assert/strict";
import { test } from "node:test";
import { durationRanges } from "../src/models.ts";
import type { ModelId } from "../src/models.ts";
import { buildRequest, InvalidRequestError } from "../src/request.ts";
import type { VideoInput } from "../src/request.ts";
import { CATALOGUE } from "./fake-openrouter.ts";

const MUSE = "meta/muse-video-2", SEEDANCE = "bytedance/seedance-2.6", WAN = "alibaba/happywan", OMNI = "google/gemini-omni-1.2-flash";
const CLIP = "https://example.com/clip.mp4", IMAGE = "https://example.com/image.png", VOICE = "https://example.com/voice.wav";

const build = (model: ModelId, input: Partial<VideoInput> = {}) =>
  buildRequest({ prompt: "A cat", model, ...input }, CATALOGUE.find(({ id }) => id === model)!);
const refuses = (model: ModelId, input: Partial<VideoInput>, message: RegExp) =>
  assert.throws(() => build(model, input), (error) => error instanceof InvalidRequestError && message.test(error.message));

test("text to video sends only what was asked", () => {
  assert.deepEqual(build(MUSE, { duration: 8, resolution: "720P", aspect_ratio: "9:16" }), {
    model: MUSE, prompt: "A cat", duration: 8, resolution: "720p", aspect_ratio: "9:16",
  });
});

test("frame images carry their role", () => {
  assert.deepEqual(build(WAN, { frame_images: { last_frame: IMAGE } }).frame_images, [
    { type: "image_url", image_url: { url: IMAGE }, frame_type: "last_frame" },
  ]);
});

test("references keep their order within each type", () => {
  const { input_references, task } = build(MUSE, { input_references: { audios: [VOICE], images: [IMAGE, `${IMAGE}?2`], videos: [CLIP] } });
  assert.deepEqual(input_references, [
    { type: "image_url", image_url: { url: IMAGE } },
    { type: "image_url", image_url: { url: `${IMAGE}?2` } },
    { type: "video_url", video_url: { url: CLIP } },
    { type: "audio_url", audio_url: { url: VOICE } },
  ]);
  assert.equal(task, "generate", "a lone clip must not be taken for the source of an edit");
});

test("edit and extend use task where the model has it", () => {
  assert.equal(build(WAN, { task: "extend", duration: 5, input_references: { videos: [CLIP] } }).task, "extend");
  assert.equal(build(OMNI, { task: "edit", previous_job_id: "gen-vid-1" }).previous_job_id, "gen-vid-1");
});

test("Seedance gets its own option instead of task", () => {
  const edit = build(SEEDANCE, { task: "edit", input_references: { videos: [CLIP] } });
  assert.equal(edit.task, undefined);
  assert.equal(edit.duration, -1);
  assert.deepEqual(edit.provider, { options: { byteplus: { omni_reference_task_type: "edit" } } });
  const extend = build(SEEDANCE, { task: "extend", duration: 6, input_references: { videos: [CLIP] } });
  assert.equal(extend.duration, 6);
  assert.deepEqual(extend.provider, { options: { byteplus: { omni_reference_task_type: "extend" } } });
  assert.deepEqual(build(SEEDANCE, { task: "generate", input_references: { videos: [CLIP] } }).provider, { options: { byteplus: { omni_reference_task_type: "reference" } } });
  assert.equal(build(SEEDANCE, { input_references: { videos: [CLIP] } }).provider, undefined, "without a task, the prompt decides");
});

test("sound is on unless refused, and left out where there is no choice", () => {
  assert.equal(build(WAN).generate_audio, true);
  assert.equal(build(WAN, { generate_audio: false }).generate_audio, false);
  assert.equal("generate_audio" in build(MUSE, { generate_audio: true }), false);
  refuses(MUSE, { generate_audio: false }, /always makes sound/);
});

test("mistakes are refused before anything is billed", () => {
  const videos = { videos: [CLIP] };
  refuses(WAN, { frame_images: { first_frame: IMAGE }, input_references: { images: [IMAGE] } }, /cannot be combined/);
  refuses(MUSE, { frame_images: { first_frame: IMAGE } }, /does not take a first_frame/);
  refuses(OMNI, { input_references: { audios: [VOICE] } }, /accepts no audios/);
  refuses(MUSE, { input_references: { images: Array(21).fill(IMAGE) } }, /at most 20 images/);
  refuses(WAN, { task: "edit" }, /needs the clip/);
  refuses(WAN, { previous_job_id: "gen-vid-1" }, /needs task/);
  refuses(WAN, { task: "edit", previous_job_id: "gen-vid-1", input_references: videos }, /once/);
  refuses(SEEDANCE, { task: "extend", previous_job_id: "gen-vid-1" }, /cannot continue from a job id/);
  refuses(SEEDANCE, { task: "edit", duration: 5, input_references: videos }, /Remove duration/);
  refuses(SEEDANCE, { task: "extend", aspect_ratio: "16:9", input_references: videos }, /Remove aspect_ratio/);
  refuses(OMNI, { task: "extend", input_references: videos }, /explicit duration/);
  refuses(MUSE, { duration: 31 }, /Supported: 2-30 s\./);
  refuses(SEEDANCE, { duration: 2 }, /Supported: 4-30 s, or -1\./);
  refuses(MUSE, { resolution: "4K" }, /Supported: 480p, 720p/);
  refuses(OMNI, { aspect_ratio: "1:1" }, /Supported: 16:9, 9:16/);
});

test("settings the catalogue does not publish are left to OpenRouter", () => {
  const request = buildRequest({ prompt: "A cat", model: WAN, duration: 99, resolution: "8K" }, { id: WAN });
  assert.deepEqual(request, { model: WAN, prompt: "A cat", duration: 99, resolution: "8K" });
});

test("durations read as ranges", () => {
  assert.equal(durationRanges([-1, 5, 4, 6, 10]), "4-6, 10");
});
