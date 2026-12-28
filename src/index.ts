import { homedir } from "node:os";
import { join } from "node:path";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { OpenRouterClient } from "./openrouter.ts";
import { createServer } from "./server.ts";

const directory = process.env.VIDEO_OUTPUT_DIR || join(homedir(), process.platform === "darwin" ? "Movies" : "Videos", "video-maker");
const apiKey = process.env.VIDEO_MAKER_API_KEY || process.env.OPENROUTER_API_KEY || "";
const client = new OpenRouterClient(apiKey, process.env.OPENROUTER_BASE_URL);

serveStdio(() => createServer({ client, directory }));
