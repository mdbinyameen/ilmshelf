import test from "node:test";
import assert from "node:assert/strict";
import { pageWords } from "./pdf-text.js";
import { comparable, rankPages } from "./pdf-search.js";

const book = (id, name, ...pages) => ({ id, name, pages: pages.map((text) => ({ text, words: comparable(text) })) });

test("joins the pieces of a PDF page into ordinary text", () => {
  assert.equal(pageWords([{ str: "The strong per-", hasEOL: true }, { str: "son is", hasEOL: true }, { str: "patient." }]), "The strong person is patient.");
  assert.equal(pageWords([{ str: "ﺻﻼة ﺻﻼة ﺻﻼة ﺻﻼة ﺻﻼة" }]), "صلاة صلاة صلاة صلاة صلاة");
  assert.equal(pageWords([{ str: "إنما األعمال بالنيات وإنما لكل امرئ" }]), "إنما الأعمال بالنيات وإنما لكل امرئ");
  assert.ok(comparable("الصالة").includes(" الصلاۃ ") || comparable("الصالة").includes(" الصلاة "));
});

test("pages without real words are left out", () => {
  assert.equal(pageWords([]), "");
  assert.equal(pageWords([{ str: "Page 12" }]), "");
  assert.equal(pageWords([{ str: "ے۔   ی     ا     ی    ں      مسو    ےک اں  ر       ں      ر  م             ا   ی      ںرا" }]), "");
  assert.equal(pageWords([{ str: "\0\0\0 broken letters \0\0\0 in this font \0\0" }]), "");
});

test("answers come from the right page of the reader's own PDF, in any of the languages", () => {
  const books = [
    book("my-1", "Fasting notes", "", "This chapter is about trade in the market.", "A traveller may break the fast and make it up on other days."),
    book("my-2", "سفر", "سفر میں روزہ چھوڑ کر بعد میں رکھنا جائز ہے۔"),
  ];
  const [first, ...rest] = rankPages(books, "Can I break my fast while travelling?");
  assert.equal(first.source, "Fasting notes · page 3");
  assert.deepEqual(first.pdf, { id: "my-1", page: 3 });
  assert.match(first.preview, /traveller may break the fast/);
  assert.ok(rest.every((row) => row.pdf.id === "my-2"));
  assert.equal(rankPages(books, "سفر میں روزہ")[0].pdf.id, "my-2");
  assert.deepEqual(rankPages(books, "quantum physics"), []);
});
