import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { libraryReady } from "./library.js";
import { handle } from "./mcp.js";
import { tools } from "./tools.js";

const library = { skip: !libraryReady() && "library not built" };
const cli = fileURLToPath(new URL("./cli.mjs", import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
const ask = (method, params, id = 1) => handle(JSON.stringify({ jsonrpc: "2.0", id, method, params }));
const call = async (name, input) => (await ask("tools/call", { name, arguments: input })).result;

test("the server introduces itself and lists read-only tools", async () => {
  assert.equal((await ask("initialize", { protocolVersion: "2025-03-26" })).result.protocolVersion, "2025-03-26");
  assert.equal((await ask("initialize", { protocolVersion: "1900-01-01" })).result.protocolVersion, "2025-11-25");
  const { result } = await ask("tools/list");
  assert.deepEqual(result.tools.map(({ name }) => name), Object.keys(tools));
  assert.ok(result.tools.every((tool) => tool.annotations.readOnlyHint && tool.inputSchema.type === "object"));
});
test("wrong messages get protocol errors, and notifications get no reply", async () => {
  assert.equal((await handle("{")).error.code, -32700);
  assert.equal((await ask("nothing/here")).error.code, -32601);
  assert.equal((await ask("tools/call", { name: "constructor" })).error.code, -32602);
  assert.equal(await handle('{"jsonrpc":"2.0","method":"notifications/initialized"}'), undefined);
});
test("wrong inputs are explained", async () => {
  for (const [name, input, message] of [
    ["search", {}, /Missing query/], ["search", { query: 5 }, /must be a string/], ["search", { query: "a", limit: 99 }, /from 1 to 12/],
    ["hadith", { book: "../../etc", number: "1" }, /must be one of/], ["prayer_times", { latitude: 95, longitude: 0 }, /-90 to 90/],
    ["prayer_times", { latitude: 1, longitude: 1, date: "2026-02-31" }, /YYYY-MM-DD/], ["prayer_times", { latitude: 1, longitude: 1, timezone: "Moon" }, /timezone/],
  ]) {
    const { isError, content } = await call(name, input);
    assert.ok(isError);
    assert.match(content[0].text, message);
  }
});
test("prayer times need no library", () => {
  const { stdout, status } = run("prayer-times", "51.5", "-0.12", "--date", "2026-12-25", "--timezone", "Europe/London", "--json");
  assert.equal(status, 0);
  const { times, qibla } = JSON.parse(stdout);
  assert.deepEqual([times.Sunrise, times.Maghrib, qibla], ["08:05", "15:56", "119° from north"]);
});
test("the command line reports mistakes", () => {
  for (const args of [["nope"], ["quran"], ["prayer-times", "x", "y"], ["search", "a", "--wrong"]]) {
    const { status, stdout, stderr } = run(...args);
    assert.equal(status, 1, args.join(" "));
    assert.equal(stdout, "");
    assert.doesNotMatch(stderr, /\n\s+at /);
  }
});
test("the server answers over standard input and output only in messages", async () => {
  const server = spawn(process.execPath, [cli, "mcp"], { stdio: ["pipe", "pipe", "inherit"] });
  let out = "";
  server.stdout.on("data", (data) => { out += data; });
  server.stdin.end('{"jsonrpc":"2.0","id":1,"method":"ping"}\n\n{"jsonrpc":"2.0","id":"b","method":"tools/list"}\n');
  await new Promise((resolve) => server.on("close", resolve));
  assert.deepEqual(out.trim().split("\n").map((line) => JSON.parse(line).id).sort(), [1, "b"]);
});
test("passages are quoted with their source", library, async () => {
  const text = async (name, input) => (await call(name, input)).content[0].text;
  assert.match(await text("search", { query: "how many prophets" }), /The Quran names 25 prophets[\s\S]*Quran · 4:164/);
  assert.match(await text("search", { query: "who won the football world cup" }), /^No passage in the library answers this directly/);
  assert.match(await text("quran", { place: "2:255" }), /^Quran 2:255\n[\u0600-\u06ff\u08f0-\u08f2\s]+\nAllah: none has the right/);
  assert.doesNotMatch(await text("quran", { place: "4:160-170" }), /\[\d+\]/);
  assert.match(await text("quran", { place: "2" }), /at most 50/);
  assert.match(await text("quran", { place: "115" }), /1 to 114/);
  assert.match(await text("hadith", { book: "bukhari", number: "1" }), /^Sahih al-Bukhari · 1 \[Sahih\][\s\S]*intentions/);
  assert.match(await text("hadith", { book: "bukhari", number: "99999" }), /no hadith numbered/);
  assert.match(await text("tafsir", { place: "2:255", part: 2 }), /part 2 of 2/);
});
