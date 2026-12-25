import assert from "node:assert/strict";
import test from "node:test";
import { clean, noteProblem, readProblems, reportText } from "./problem-log.js";

const store = () => { const data = {}; return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } }; };

test("errors are kept once, in order, and never grow without end", () => {
  const storage = store();
  noteProblem("Error", new Error("first"), storage);
  noteProblem("Error", "second", storage);
  noteProblem("Error", "second", storage);
  assert.equal(readProblems(storage).length, 2);
  for (let i = 0; i < 100; i++) noteProblem("Error", "number " + i, storage);
  assert.equal(readProblems(storage).length, 40);
  assert.match(readProblems(storage).at(-1), /number 99$/);
});

test("searches and places are left out", () => {
  assert.equal(clean("failed https://localhost/find?q=my+question#x at 51.5074,-0.1278"), "failed https://localhost/find at [number],[number]");
});

test("the report has no prayer names or times", () => {
  const text = reportText({ note: "Stuck", native: { device: "IlmShelf 1.2.9" }, reports: [{ id: "a", name: "Fard", prayer: "Isha", start: 1766000000000, rakats: 1, sujood: 1 }] });
  assert.match(text, /rakats 1, sujood 1/);
  assert.doesNotMatch(text, /Isha|1766|Fard/);
});
