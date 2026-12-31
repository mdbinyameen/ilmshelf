// The mosque that the reader chose: safe links, and upcoming events from the mosque's own calendar when it has one.

/** A web address that is safe to open, or "". Map data and typed text can hold anything. */
export function webLink(value) {
  const text = String(value ?? "").split(";")[0].trim();
  if (!text) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:(?!\d)/i.test(text) ? text : "https://" + text);
    return /^https?:$/.test(url.protocol) && /\.[a-z]/i.test(url.hostname) && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}
/** The same for a Facebook or Instagram page, which the map often gives as a name only. */
export function socialLink(site, value) {
  const text = String(value ?? "").split(";")[0].trim().replace(/^@/, "");
  const link = webLink(/^[\w.-]+$/.test(text) && !/\.com$/i.test(text) ? `https://www.${site}/${text}` : text);
  return link && ("." + new URL(link).hostname).endsWith("." + site) ? link : "";
}
export const mosqueLinks = (tags = {}) => ({
  website: webLink(tags.website || tags["contact:website"] || tags.url),
  facebook: socialLink("facebook.com", tags["contact:facebook"] || tags.facebook),
  instagram: socialLink("instagram.com", tags["contact:instagram"] || tags.instagram),
});

const plain = (text) => text.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").replace(/\s+/g, " ").trim().slice(0, 140);
function moment({ params = "", value = "" } = {}) {
  const [, y, m, d, h, min, s, utc] = value.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?$/) ?? [];
  if (!y) return null;
  const parts = [+y, m - 1, +d, +(h ?? 0), +(min ?? 0), +(s ?? 0)];
  // A time without Z is the time at the mosque. It is shown as written.
  return { time: utc ? Date.UTC(...parts) : +new Date(...parts), allDay: h === undefined || /VALUE=DATE(?!-)/i.test(params) };
}
/** Not over, and not an entry that began long ago: some calendars hold one that lasts a year by mistake. */
export const isComing = ({ start, end }, now = Date.now()) => Math.max(start, end) > now && start > now - 86400000;
/** Events that are coming or on today, the soonest first, and how many entries repeat. */
export function calendarEvents(text, now = Date.now()) {
  const events = [];
  let repeats = 0;
  for (const [block] of text.replace(/\r?\n[ \t]/g, "").matchAll(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g)) {
    // Alarms inside an event have their own fields.
    const fields = {};
    for (const [, name, params, value] of block.replace(/BEGIN:VALARM[\s\S]*?END:VALARM/g, "").matchAll(/^([A-Z-]+)((?:;(?:"[^"]*"|[^":\r\n])*)?):(.*)$/gm))
      fields[name] ??= { params, value: value.trim() };
    const start = moment(fields.DTSTART), title = plain(fields.SUMMARY?.value ?? "");
    if (!start || !title || fields.STATUS?.value === "CANCELLED") continue;
    // shortcut: repeating events are counted, not worked out. Add their rules when mosques turn out to use them.
    if (fields.RRULE) { repeats++; continue; }
    const end = moment(fields.DTEND)?.time ?? start.time + (start.allDay ? 86400000 : 0);
    const event = { title, where: plain(fields.LOCATION?.value ?? ""), start: start.time, end, allDay: start.allDay };
    if (isComing(event, now)) events.push(event);
  }
  return { events: events.sort((a, b) => a.start - b.start).slice(0, 5), repeats };
}

/** Calendar files that a page links to or shows. */
export function calendarLinks(html, base) {
  const links = [];
  for (const [, , raw] of html.matchAll(/\b(?:href|src)\s*=\s*(["'])(.*?)\1/gi)) {
    let url;
    try { url = new URL(raw.replace(/&amp;|&#0?38;/g, "&").replace(/^webcal:/i, "https:"), base); } catch { continue; }
    if (url.hostname === "calendar.google.com" && url.pathname.includes("/embed"))
      for (const id of url.searchParams.getAll("src")) links.push(`https://calendar.google.com/calendar/ical/${encodeURIComponent(id)}/public/basic.ics`);
    else if (/\.ics$/i.test(url.pathname) || url.searchParams.get("ical") === "1" || /^webcal:/i.test(raw)) {
      if (/^https?:$/.test(url.protocol)) links.push(secure(url.href));
    }
  }
  return [...new Set(links)];
}

/** Whether robots.txt lets an app without its own rules read this path. The longest rule wins. */
export function mayRead(robots, path) {
  let ours = false, naming = false, best = -1, allowed = true;
  for (const line of robots.split(/\r?\n/)) {
    const [, name, value] = line.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? [];
    if (/^user-agent$/i.test(name)) { ours = (naming && ours) || value === "*"; naming = true; continue; }
    if (!name) continue;
    naming = false;
    if (!ours || !value || !/^(dis)?allow$/i.test(name)) continue;
    const rule = new RegExp("^" + value.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*+/g, ".*").replace(/\$(?!$)/g, "\\$"));
    const allow = /^allow$/i.test(name);
    if (rule.test(path) && (value.length > best || (value.length === best && allow))) { best = value.length; allowed = allow; }
  }
  return allowed;
}

const secure = (link) => link.replace(/^http:/i, "https:");
/**
 * Looks for a calendar on the mosque's own pages. `get` resolves to { status, text }.
 * `state` is "events", "none" (a calendar without upcoming events), "missing" or "refused".
 */
export async function findEvents({ website, events: page }, get, now = Date.now()) {
  const rules = new Map();
  const read = async (link) => {
    const url = new URL(link);
    // Google offers these files for other apps, so only the mosque's own site is asked.
    if (url.hostname !== "calendar.google.com") {
      if (!rules.has(url.origin)) {
        const { status, text } = await get(url.origin + "/robots.txt");
        rules.set(url.origin, status === 401 || status === 403 || status >= 500 ? "User-agent: *\nDisallow: /" : status === 200 ? text : "");
      }
      if (!mayRead(rules.get(url.origin), url.pathname + url.search)) return null;
    }
    const { status, text } = await get(link);
    if (status !== 200) throw Error("No page");
    return text;
  };
  const pages = [...new Set([page, website].filter(Boolean).map(secure))];
  const calendars = new Set();
  let refused = 0, failed = 0, best;
  for (const link of pages) {
    try {
      const html = await read(link);
      if (html === null) { refused++; continue; }
      for (const found of calendarLinks(html, link)) calendars.add(found);
      // The usual address of the most common WordPress calendar.
      if (html.includes("wp-content")) calendars.add(new URL("/events/?ical=1", link).href);
    } catch { failed++; }
  }
  if (pages.length && failed === pages.length) throw Error("The website did not open");
  for (const source of [...calendars].slice(0, 5)) {
    const text = await read(source).catch(() => null);
    if (!text?.trimStart().startsWith("BEGIN:VCALENDAR")) continue;
    const found = { ...calendarEvents(text, now), source: new URL(source).hostname };
    if (found.events.length) return { state: "events", ...found };
    if (!best || found.repeats > best.repeats) best = { state: "none", ...found };
  }
  return best ?? { state: refused === pages.length ? "refused" : "missing", events: [], repeats: 0 };
}
