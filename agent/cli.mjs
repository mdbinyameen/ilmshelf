#!/usr/bin/env node
import { parseArgs } from "node:util";
import { Problem } from "./library.js";
import { serve } from "./mcp.js";
import { tools, wrongInput } from "./tools.js";

const help = `IlmShelf: the offline Quran, hadith and tafsir library

  ilmshelf search "how many prophets"      quoted answers with sources
  ilmshelf quran 2:255                     an ayah, 2:255-257 or a surah
  ilmshelf hadith bukhari 1                a hadith by number
  ilmshelf tafsir 1:1 --part 1             Ibn Kathir on an ayah
  ilmshelf prayer-times 51.5 -0.12         prayer times and Qibla
  ilmshelf mcp                             serve AI assistants (MCP, stdio)

Add --json for data, or --help after a command for its options.`;

const [command, ...rest] = process.argv.slice(2);
const tool = Object.hasOwn(tools, command?.replace("-", "_") ?? "") && tools[command.replace("-", "_")];

function usage({ title, properties, required }) {
  const options = Object.entries(properties).filter(([name]) => !required.includes(name));
  return [title, `  ilmshelf ${command} ${tool.words.split(" ").map((w) => `<${w}>`).join(" ")}`,
    ...options.map(([name, p]) => `  --${name.padEnd(10)} ${p.description || ""}${p.enum ? ` (${p.enum.join(", ")})` : ""}`)].join("\n");
}

async function run() {
  // Negative coordinates are values here, not options.
  const options = {};
  for (const [name, { type }] of Object.entries(tool.properties)) options[name] = { type: type === "boolean" ? "boolean" : "string" };
  const words = [];
  const flags = [];
  for (let i = 0; i < rest.length; i++) {
    if (!rest[i].startsWith("--")) { words.push(rest[i]); continue; }
    flags.push(rest[i]);
    const name = rest[i].slice(2);
    if (options[name]?.type === "string" && i + 1 < rest.length) flags[flags.length - 1] += "=" + rest[++i];
  }
  const { values } = parseArgs({ args: flags, options: { ...options, json: { type: "boolean" }, help: { type: "boolean" } } });
  if (values.help) return usage(tool);
  const { json, help: _, ...input } = values;
  const wanted = tool.words.split(" ");
  // The last value takes the remaining words, so a question needs no quotation marks.
  wanted.forEach((name, i) => {
    const value = i === wanted.length - 1 ? words.slice(i).join(" ") : words[i];
    if (value) input[name] = value;
  });
  for (const name of Object.keys(input)) if (["number", "integer"].includes(tool.properties[name].type)) input[name] = Number(input[name]);
  const wrong = wrongInput(tool, input);
  if (wrong) throw new Problem(wrong + "\n\n" + usage(tool));
  const result = await tool.run(input);
  return json ? JSON.stringify(result, null, 2) : tool.show(result);
}

if (command === "mcp") serve();
else if (!tool) {
  const asked = !command || ["help", "--help", "-h"].includes(command);
  (asked ? console.log : console.error)(help);
  process.exitCode = asked ? 0 : 1;
} else {
  try {
    console.log(await run());
  } catch (error) {
    console.error(error instanceof Problem || error.code?.startsWith("ERR_PARSE_ARGS") ? error.message : error);
    process.exitCode = 1;
  }
}
