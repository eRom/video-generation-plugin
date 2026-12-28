import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { OpenRouterClient } from "../src/openrouter.ts";
import { createServer } from "../src/server.ts";
import { fakeOpenRouter, JOB, VIDEO } from "./fake-openrouter.ts";
import type { FakeOpenRouter } from "./fake-openrouter.ts";

let fake: FakeOpenRouter, directory: string, client: Client;

async function connect(apiKey = "key", waitMs = 1_000) {
  const server = createServer({ client: new OpenRouterClient(apiKey, fake.baseUrl), directory, waitMs, pollMs: 5 });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "1" });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
}

async function call(name: string, args: Record<string, unknown> = {}, onprogress?: (progress: { progress: number; message?: string }) => void) {
  const result = await client.callTool({ name, arguments: args }, onprogress ? { onprogress } : undefined);
  return { text: (result.content as { text: string }[]).map(({ text }) => text).join("\n"), isError: result.isError ?? false };
}

beforeEach(async () => {
  fake = await fakeOpenRouter();
  directory = join(await mkdtemp(join(tmpdir(), "video-maker-")), "videos");
  await connect();
});

afterEach(async () => {
  await client.close();
  await fake.close();
  await rm(join(directory, ".."), { recursive: true });
});

test("a clip is rendered, saved and described", async () => {
  const signed = (fake.answers[0] as { urls: string[] }).urls[0];
  fake.answers.unshift({ status: "pending", status_detail: "queued_at_provider" }, { status: "in_progress", status_detail: "generating", progress: 41.6 });
  const progress: { progress: number; message?: string }[] = [];
  const { text, isError } = await call("generate_video", { prompt: "A cat", duration: 5 }, (update) => progress.push(update));

  assert.equal(isError, false, text);
  const path = join(directory, `${JOB}.mp4`);
  assert.deepEqual(await readFile(path), VIDEO);
  assert.equal(text, [
    `Saved: ${path}`,
    `Temporary link, to edit or extend this clip until 2026-12-29 12:02 UTC (whoever has it can download the video): ${signed}`,
    "Cost: $0.25",
    `Job id: ${JOB}`,
  ].join("\n"));
  assert.deepEqual(progress.map(({ message }) => message), ["Queued at the provider", "Rendering, 42%"]);
  assert.deepEqual(fake.downloads, [{ path: "/files/signed", authorization: undefined }], "a signed link must not receive the key");
  assert.deepEqual(await readdir(directory), [`${JOB}.mp4`]);
});

test("a refused request is never submitted", async () => {
  const { text, isError } = await call("generate_video", { prompt: "A cat", duration: 90 });
  assert.equal(isError, true);
  assert.match(text, /Supported: 2-30 s/);
  const absent = await call("generate_video", { prompt: "A cat", model: "bytedance/seedance-2.6-flash" });
  assert.match(absent.text, /not in OpenRouter's catalogue right now/);
  assert.equal(fake.submitted.length, 0);
});

test("local images are sent inline, local clips and other files are refused", async () => {
  const image = join(directory, "..", "cat.png"), notes = join(directory, "..", "notes.txt");
  const png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.from("pixels")]);
  await writeFile(image, png);
  await writeFile(notes, "private");
  await call("generate_video", { prompt: "A cat", input_references: { images: [image] } });
  assert.deepEqual(fake.submitted[0]!.input_references, [{ type: "image_url", image_url: { url: `data:image/png;base64,${png.toString("base64")}` } }]);

  const refused = [{ images: [notes] }, { images: ["cat.png"] }, { images: ["/nowhere.png"] }, { videos: [image] }];
  for (const input_references of refused) assert.equal((await call("generate_video", { prompt: "A cat", input_references })).isError, true);
  assert.equal(fake.submitted.length, 1);
});

test("a long render hands back its job id, and get_video_result collects it once", async () => {
  await client.close();
  await connect("key", 20);
  const done = fake.answers[0]!;
  fake.answers = [{ status: "in_progress" }];
  const waiting = await call("generate_video", { prompt: "A cat" });
  assert.equal(waiting.isError, false);
  assert.match(waiting.text, new RegExp(`not ready yet.*get_video_result with job_id "${JOB}"`));

  fake.answers = [done];
  assert.match((await call("get_video_result", { job_id: JOB })).text, /^Saved: /);
  assert.match((await call("get_video_result", { job_id: JOB })).text, /^Saved: /);
  assert.equal(fake.downloads.length, 1);
  assert.equal(fake.submitted.length, 1);
});

test("a hiccup while waiting does not lose the video", async () => {
  fake.answers.unshift({ http: 502 }, { http: 429 });
  assert.match((await call("generate_video", { prompt: "A cat" })).text, /^Saved: /);
});

test("an error after the submission always gives the job id", async () => {
  fake.answers = [{ http: 401, body: { error: { message: "No auth" } } }];
  const { text, isError } = await call("generate_video", { prompt: "A cat" });
  assert.equal(isError, true);
  assert.match(text, new RegExp(`No auth.*Do not generate it again.*${JOB}`));
});

test("without a stored copy, the file is fetched with the key", async () => {
  delete (fake.answers[0] as { urls?: string[] }).urls;
  const { text } = await call("generate_video", { prompt: "A cat" });
  assert.match(text, /^Saved: /);
  assert.doesNotMatch(text, /Temporary link/);
  assert.deepEqual(fake.downloads, [{ path: "/files/unsigned", authorization: "Bearer key" }]);
});

test("the key never leaves for another host", async () => {
  fake.answers = [{ status: "completed", unsigned_urls: ["https://openrouter.ai.example.com/video"] }];
  const { text, isError } = await call("generate_video", { prompt: "A cat" });
  assert.equal(isError, true);
  assert.match(text, /does not point to OpenRouter.*Do not generate it again/);
  assert.equal(existsSync(directory) ? (await readdir(directory)).length : 0, 0);
});

test("failures say why", async () => {
  fake.answers = [{ status: "failed", error: "Content refused" }];
  assert.deepEqual(await call("generate_video", { prompt: "A cat" }), { text: `No video was generated (failed). Content refused\nJob id: ${JOB}`, isError: true });
  fake.onSubmit = { http: 402, body: { error: { message: "Insufficient credits" } } };
  assert.match((await call("generate_video", { prompt: "A cat" })).text, /Insufficient credits - The balance may still be positive/);
  assert.match((await call("get_video_result", { job_id: "gen-vid-unknown" })).text, /does not know the job/);
  assert.equal((await call("get_video_result", { job_id: "../../credits" })).isError, true);
});

test("a missing key is explained", async () => {
  await client.close();
  await connect("");
  assert.match((await call("generate_video", { prompt: "A cat" })).text, /No OpenRouter API key/);
  assert.equal(fake.submitted.length, 0);
});

test("list_video_models shows live settings and prices", async () => {
  const { text } = await call("list_video_models");
  assert.match(text, /meta\/muse-video-2 \(default\)\n {2}Durations: 2-30 s\n {2}Resolutions: 480p, 720p \(default 720p\)/);
  assert.match(text, /duration_seconds_720p 0\.05/);
  assert.match(text, /seedance-2\.6\n {2}Durations: 4-30 s, or -1 to let the model choose/);
  assert.match(text, /seedance-2\.6-flash\n {2}Not in OpenRouter's catalogue/);
});

test("OpenRouter out of reach is not a lost video", async () => {
  await fake.close();
  assert.match((await call("generate_video", { prompt: "A cat" })).text, /cannot be reached.*Nothing was generated or billed/);
});
