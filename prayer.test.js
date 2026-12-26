import { test } from "node:test";
import assert from "node:assert/strict";
import { moonNow, moonShape, moonTurns } from "./moon.js";
import { skyLine } from "./heart.js";
import { daySky, extraPrayers, nearest, schedule, summary } from "./prayer.js";
test("sorted mosques, London bearing and times", () => {
  const coords = [51.51, -0.12];
  const { bearing, times } = schedule({ coords }, new Date(2026, 11, 10));
  assert.ok(bearing > 118 && bearing < 120);
  assert.ok(times.every((t, i) => !i || t > times[i - 1]));
  assert.equal(
    nearest(coords, [
      { lat: 51.5, lon: -0.1 },
      { center: { lat: 51.51, lon: -0.12 } },
    ])[0].km,
    0,
  );
  assert.equal(
    summary([
      { type: "Fard", count: 4 },
      { type: "Sunnah", count: 2 },
    ]),
    "4 Fard · 2 Sunnah",
  );
});
test("Glasgow summer uses the recommended seventh-night rule and honors an override", () => {
  const coords = [55.8642, -4.2518];
  const date = new Date(2027, 5, 21, 12);
  const { times, sunrise } = schedule({ coords }, date);
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    minute: "2-digit",
  });
  assert.equal(clock.format(times[0]), "03:36");
  assert.equal(clock.format(times[4]), "23:01");
  assert.ok(times[0] < sunrise);
  assert.ok(times.every((time, i) => !i || time > times[i - 1]));

  const twilight = schedule({ coords, highLatitudeRule: "twilightangle" }, date).times;
  assert.equal(clock.format(twilight[0]), "02:36");
  assert.equal(clock.format(twilight[4]), "23:55");
  assert.deepEqual(schedule({ coords, highLatitudeRule: "unknown" }, date).times, times);
});
import { prayerPlan } from "./watch-sync.js";
test("watch plan sends active and future times and labels with a configurable delay", () => {
  const config = { coords: [51.51, -0.12], logs: { private: true } };
  const now = new Date(2026, 11, 20, 12);
  const base = prayerPlan(config, now);
  const delayed = prayerPlan(config, now, 10);
  assert.ok(base.length > 140 && base.length <= 151);
  assert.ok(
    base.every(({ at, startsAt, endsAt }, i) =>
      endsAt > startsAt && (endsAt > +now || at > +now - 45 * 60000)
      && (!i || at > base[i - 1].at)),
  );
  assert.ok(
    base.every((x) =>
      delayed.some((y) => x.name === y.name && y.at - x.at === 600000
        && y.startsAt === x.startsAt && y.endsAt === x.endsAt),
    ),
  );
  assert.deepEqual(Object.keys(base[0]).sort(), ["at", "endsAt", "moon", "name", "startsAt"]);
  assert.deepEqual(prayerPlan({}, now), []);
  // Every moonrise and moonset ahead is in the plan once, also one before the next prayer.
  const moon = base.flatMap((row) => row.moon.map(([at, rise]) => ({ rise: Boolean(rise), time: new Date(at) })));
  const ahead = moon.filter(({ time }) => time > now), expected = moonTurns(now, base.at(-1).startsAt, config.coords);
  assert.equal(ahead.length, expected.length);
  assert.ok(ahead.every(({ rise, time }, i) => rise === expected[i].rise && Math.abs(time - expected[i].time) < 2000));
});

test("watch plan carries Asr through Maghrib and ends Fajr at sunrise", () => {
  const config = { coords: [51.51, -0.12] };
  const day = new Date(2026, 11, 20, 0);
  const { times, sunrise } = schedule(config, day);
  const [, , asr, maghrib] = times;
  const synced = prayerPlan(config, new Date(+maghrib - 1), 10);
  const { moon, ...row } = synced.find((each) => each.startsAt === +asr);
  assert.ok(Array.isArray(moon));
  assert.deepEqual(row, {
    name: "Asr", startsAt: +asr, at: +asr + 600000, endsAt: +maghrib,
  });
  const watchPrayerAt = (plan, at) =>
    plan.find((row) => row.startsAt <= at && at < row.endsAt)?.name;
  assert.equal(watchPrayerAt(synced, +maghrib - 1), "Asr");
  assert.equal(watchPrayerAt(synced, +maghrib), "Maghrib");
  const fajr = prayerPlan(config, day).find((row) => row.startsAt === +times[0]);
  assert.equal(fajr.endsAt, +sunrise);
  assert.equal(watchPrayerAt(prayerPlan(config, day), +sunrise), undefined);
});

test("the sky follows the real sunrise and sunset, and each prayer has its end", () => {
  const at = (hour, minute = 0, date = 1) => new Date(2026, 5, date, hour, minute);
  const times = [at(3), at(13), at(17), at(21), at(23)], sky = (now) => daySky(times, at(5), at(3, 0, 2), now);
  const sun = (now) => sky(now).sun.map((n) => Math.round(n * 100) / 100);
  assert.deepEqual([at(5), at(13), at(21)].map(sun), [[20, 0], [30, 1], [70, 0]]);
  for (const now of [at(3), at(4), at(22), at(23, 30), at(1)]) assert.ok(sun(now)[1] < 0, String(now));
  assert.deepEqual([at(4), at(9), at(13), at(17), at(21), at(23, 30), at(1)].map((now) => sky(now).current), [0, -1, 1, 2, 3, 4, 4]);
  assert.deepEqual(sky(at(4)).ends, [at(5), at(17), at(21), at(23), at(3, 0, 2)]);
  assert.deepEqual([at(4), at(18), at(1)].map((now) => sky(now).stretch), [[[10, 20]], [[50, 70]], [[90, 100], [0, 10]]]);
  // The drawn way is above the line by day and below it by night.
  for (const [x, height] of sky(at(13)).path) assert.ok(x > 20.5 && x < 69.5 ? height > 0 : x < 19.5 || x > 70.5 ? height < 0 : true, x + " " + height);
  // The sun only ever moves forward, also where a short stretch meets a long one.
  const way = Array.from({ length: 24 * 12 }, (_, i) => sky(new Date(+at(1) + i * 300000)).sun[0]);
  assert.ok(way.every((x, i) => !i || x > way[i - 1]) && way[0] === 0 && way.at(-1) < 100);
});

test("the line under the greeting changes every day, and with the time of day", () => {
  const week = Array.from({ length: 7 }, (_, i) => new Date(2026, 11, 26 + i, 12));
  for (const part of [0, 1, 2, 3, 4]) assert.ok(week.every((day, i) => !i || skyLine(part, day) !== skyLine(part, week[i - 1])));
  assert.match(skyLine(1, new Date(2027, 0, 1, 12)), /Friday/);
});

test("voluntary prayers follow the night and the morning sun", () => {
  const config = { coords: [51.51, -0.12] }, date = new Date(2026, 11, 26, 12);
  const today = schedule(config, date), next = schedule(config, new Date(2026, 11, 27, 12));
  const [night, ishraq, chasht] = extraPrayers(config, date);
  assert.equal(+night.end, +next.times[0]);
  assert.ok(Math.abs((night.end - night.start) * 3 - (next.times[0] - today.times[3])) < 10);
  assert.equal(ishraq.start - today.sunrise, 20 * 60000);
  assert.ok(ishraq.start < chasht.start && chasht.end < today.times[1]);
  // Before Fajr the night that is still running is shown.
  const early = new Date(+today.times[0] - 60000);
  assert.equal(+extraPrayers(config, early)[0].end, +today.times[0]);
  assert.deepEqual(extraPrayers({}, date), []);
});

test("the moon rises, sets and fills as the US Naval Observatory publishes for London", () => {
  const at = (time) => moonNow(new Date(time), [51.51, -0.12]);
  for (const [day, rise, set, lit] of [
    ["2026-12-12", "10:44", "18:50", 10], ["2026-12-26", "19:13", "10:08", 91], ["2027-01-03", "04:33", "12:19", 16], ["2027-06-20", "21:49", "04:30", 98],
  ]) {
    const near = (time, minutes) => at(+new Date(`${day}T${time}:00Z`) + minutes * 60000).up;
    assert.deepEqual([near(rise, -4), near(rise, 4), near(set, -4), near(set, 4)], [false, true, true, false], day);
    assert.ok(Math.abs((1 - Math.cos(2 * Math.PI * at(day + "T12:00:00Z").part)) * 50 - lit) < 1.5, day);
  }
  assert.ok(at("2026-12-26T19:30:00Z").across < 0.1 && at("2026-12-26T09:50:00Z").across > 0.9);
  assert.equal(moonNow(new Date(), null).up, undefined);
  // The moon comes up later every day, so a month has one moonrise and one moonset fewer than days, or two.
  const start = Date.UTC(2026, 11, 1), turns = moonTurns(start, start + 30 * 86400000, [51.51, -0.12]);
  assert.ok(turns.every(({ rise }, i) => !i || rise !== turns[i - 1].rise));
  const rises = turns.filter(({ rise }) => rise).map(({ time }) => +time);
  assert.ok(rises.length === 28 || rises.length === 29, String(rises.length));
  assert.ok(rises.every((time, i) => !i || time - rises[i - 1] > 24 * 3600000));
  assert.deepEqual([0.1, 0.9].map((part) => moonShape(part).waning), [false, true]);
});
