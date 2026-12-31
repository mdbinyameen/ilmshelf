import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarEvents, calendarLinks, findEvents, mayRead, mosqueLinks, socialLink, webLink } from "./mosque.js";

const now = Date.UTC(2026, 11, 30, 12);
const event = (...lines) => ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");
const calendar = (...events) => ["BEGIN:VCALENDAR", ...events, "END:VCALENDAR"].join("\r\n");
const talk = event("DTSTART:20270105T190000Z", "SUMMARY:Talk");

test("only safe web addresses become links", () => {
  assert.equal(webLink("mosque.org.uk"), "https://mosque.org.uk/");
  assert.equal(webLink("http://a.org; http://b.org"), "http://a.org/");
  for (const bad of ["javascript:alert(1)", "file:///etc/hosts", "https://user:word@a.org", "localhost", "192.168.0.1", "", undefined, "not a site"]) assert.equal(webLink(bad), "", String(bad));
  assert.equal(socialLink("facebook.com", "MyMasjid"), "https://www.facebook.com/MyMasjid");
  assert.equal(socialLink("instagram.com", "instagram.com/my"), "https://instagram.com/my");
  assert.equal(socialLink("facebook.com", "https://notfacebook.com/x"), "");
  assert.deepEqual(mosqueLinks({ "contact:website": "a.org", facebook: "https://m.facebook.com/a" }), { website: "https://a.org/", facebook: "https://m.facebook.com/a", instagram: "" });
});

test("a calendar gives upcoming events in order and never guesses repeating ones", () => {
  const { events, repeats } = calendarEvents(calendar(
    event("DTSTART;TZID=Europe/London:20270110T183000", "SUMMARY:Family night\\, with", "  food", "LOCATION:Main hall"),
    talk,
    event("DTSTART:20261201T190000Z", "SUMMARY:Over"),
    event("DTSTART:20270102T190000Z", "SUMMARY:Off", "STATUS:CANCELLED"),
    event("DTSTART:20250101T190000Z", "RRULE:FREQ=WEEKLY", "SUMMARY:Class"),
    event("DTSTART;VALUE=DATE:20261230", "SUMMARY:Today", "BEGIN:VALARM", "SUMMARY:Alarm", "END:VALARM"),
    event("DTSTART:20261122T170000Z", "DTEND:20271122T170000Z", "SUMMARY:A year long by mistake"),
    event("DTSTART:soon", "SUMMARY:Broken"),
  ), now);
  assert.deepEqual(events.map(({ title }) => title), ["Today", "Talk", "Family night, with food"]);
  assert.equal(repeats, 1);
  assert.equal(events[0].allDay, true);
  assert.equal(events[1].start, Date.UTC(2027, 0, 5, 19));
  assert.equal(events[2].start, +new Date(2027, 0, 10, 18, 30));
  assert.equal(events[2].where, "Main hall");
});

test("calendar links on a page", () => {
  assert.deepEqual(calendarLinks(`<a href="/events/?ical=1&amp;x=2">a</a><a href='webcal://a.org/c.ics'>b</a>
    <iframe src="https://calendar.google.com/calendar/embed?src=me%40group.calendar.google.com&amp;ctz=Europe"></iframe><a href="/events">c</a>`, "https://a.org/"), [
    "https://a.org/events/?ical=1&x=2", "https://a.org/c.ics", "https://calendar.google.com/calendar/ical/me%40group.calendar.google.com/public/basic.ics"]);
});

test("robots.txt is followed", () => {
  const rules = "User-agent: Other\nDisallow: /\n\nUser-agent: *\nDisallow: /*?ical=1\nDisallow: /wp-admin/\nAllow: /wp-admin/x$\n";
  assert.equal(mayRead(rules, "/"), true);
  assert.equal(mayRead(rules, "/events/?ical=1"), false);
  assert.equal(mayRead(rules, "/wp-admin/x"), true);
  assert.equal(mayRead(rules, "/wp-admin/xy"), false);
  assert.equal(mayRead("User-agent: *\nDisallow: /", "/"), false);
  assert.equal(mayRead("User-agent: *\nDisallow:", "/"), true);
});

test("events are found, missing, or the site is left alone", async () => {
  const site = (pages) => async (url) => url in pages ? { status: 200, text: pages[url] } : { status: 404, text: "" };
  const asked = [], home = { "https://a.org/": '<link href="/wp-content/x.css">', "https://a.org/events/?ical=1": calendar(talk) };
  const found = await findEvents({ website: "http://a.org/" }, (url) => { asked.push(url); return site(home)(url); }, now);
  assert.equal(found.state, "events");
  assert.equal(found.source, "a.org");
  assert.ok(asked.every((url) => url.startsWith("https://")));
  assert.equal((await findEvents({ website: "https://a.org/" }, site({ "https://a.org/": "hello" }), now)).state, "missing");
  assert.equal((await findEvents({ website: "https://a.org/" }, site({ ...home, "https://a.org/events/?ical=1": calendar() }), now)).state, "none");
  assert.equal((await findEvents({ website: "https://a.org/" }, site({ ...home, "https://a.org/robots.txt": "User-agent: *\nDisallow: /" }), now)).state, "refused");
  await assert.rejects(findEvents({ website: "https://a.org/" }, async () => { throw Error("offline"); }, now));
});
