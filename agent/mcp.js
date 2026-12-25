// A Model Context Protocol server over standard input and output, one JSON message a line.
import { createInterface } from "node:readline";
import { Problem } from "./library.js";
import { tools, wrongInput } from "./tools.js";

const versions = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const instructions = "IlmShelf is an offline library of the Quran, hadith and Ibn Kathir's tafsir. Quote its passages exactly and always name the source and any hadith grading. Say so when it finds no direct answer. Do not turn quotations into a ruling: send personal questions to a qualified scholar. No scholar has reviewed the search topics or short facts.";
const listed = Object.entries(tools).map(([name, { title, description, properties, required }]) => ({
  name, title, description, inputSchema: { type: "object", properties, required, additionalProperties: false },
  annotations: { readOnlyHint: true, openWorldHint: false },
}));
const refuse = (code, message) => { throw Object.assign(Error(message), { code }); };

async function callTool({ name, arguments: input = {} } = {}) {
  if (!Object.hasOwn(tools, name)) refuse(-32602, "Unknown tool");
  const reply = (text, isError = false) => ({ content: [{ type: "text", text }], isError });
  const wrong = wrongInput(tools[name], input);
  if (wrong) return reply(wrong, true);
  try {
    return reply(tools[name].show(await tools[name].run(input)));
  } catch (error) {
    if (!(error instanceof Problem)) console.error(error);
    return reply(error instanceof Problem ? error.message : "IlmShelf could not read its library.", true);
  }
}

async function answer(method, params) {
  if (method === "initialize") return {
    protocolVersion: versions.includes(params?.protocolVersion) ? params.protocolVersion : versions[0],
    capabilities: { tools: {} }, serverInfo: { name: "ilmshelf", title: "IlmShelf", version: "1.0.0" }, instructions,
  };
  if (method === "ping") return {};
  if (method === "tools/list") return { tools: listed };
  if (method === "tools/call") return callTool(params);
  return refuse(-32601, "Method not found");
}

/** The reply to one message, or nothing for a notification. */
export async function handle(line) {
  let message;
  try { message = JSON.parse(line); } catch { return { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }; }
  const { id, method, params } = message ?? {};
  if (typeof method !== "string") return id === undefined ? { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } } : undefined;
  if (id === undefined) return;
  try {
    return { jsonrpc: "2.0", id, result: await answer(method, params) };
  } catch ({ code = -32603, message: text }) {
    return { jsonrpc: "2.0", id, error: { code, message: text } };
  }
}

export function serve() {
  createInterface({ input: process.stdin }).on("line", async (line) => {
    if (!line.trim()) return;
    const reply = await handle(line);
    if (reply) process.stdout.write(JSON.stringify(reply) + "\n");
  });
}
