import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { TasksClientExtension } from "@modelcontextprotocol/client/ext/tasks";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { fakeOpenRouter, JOB, VIDEO } from "./fake-openrouter.ts";

/** What users run: the bundled file, over stdio, with a client that waits in the background. */
test("the bundled server renders a clip as a background task", async (t) => {
  const fake = await fakeOpenRouter();
  const directory = await mkdtemp(join(tmpdir(), "video-maker-"));
  const tasks = new TasksClientExtension();
  const client = new Client({ name: "test", version: "1" }, { versionNegotiation: { mode: "auto" }, extensions: [tasks] });
  t.after(async () => {
    await client.close();
    await fake.close();
    await rm(directory, { recursive: true });
  });
  fake.answers.unshift({ status: "in_progress", progress: 10 }, { http: 503 });

  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../plugin/server/video-maker.mjs", import.meta.url))],
    env: { VIDEO_MAKER_API_KEY: "key", OPENROUTER_BASE_URL: fake.baseUrl, VIDEO_OUTPUT_DIR: directory },
  }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(({ name }) => name), ["generate_video", "get_video_result", "list_video_models"]);

  const outcome = await tasks.callTool({ name: "generate_video", arguments: { prompt: "A cat" } });
  assert.equal(outcome.kind, "task");
  assert.equal(outcome.kind === "task" && outcome.task.taskId, JOB);
  const messages: (string | undefined)[] = [];
  const settled = await tasks.waitFor(JOB, { pollIntervalMs: 5, onUpdate: (task) => void messages.push(task.statusMessage) });
  assert.equal(settled.status, "completed");
  assert.equal(messages[0], "Rendering, 10%");
  assert.deepEqual(await readFile(join(directory, `${JOB}.mp4`)), VIDEO);
});
