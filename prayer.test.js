import { test } from "node:test";
import assert from "node:assert/strict";
import { moonNow, moonShape } from "./moon.js";
import { dayArc, extraPrayers, nearest, schedule, summary } from "./prayer.js";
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
  assert.deepEqual(Object.keys(base[0]).sort(), ["at", "endsAt", "name", "startsAt"]);
  assert.deepEqual(prayerPlan({}, now), []);
});

test("watch plan carries Asr through Maghrib and ends Fajr at sunrise", () => {
  const config = { coords: [51.51, -0.12] };
  const day = new Date(2026, 11, 20, 0);
  const { times, sunrise } = schedule(config, day);
  const [, , asr, maghrib] = times;
  const synced = prayerPlan(config, new Date(+maghrib - 1), 10);
  assert.deepEqual(synced.find((row) => row.startsAt === +asr), {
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

test("the sky strip follows the real sunrise and sunset", () => {
  const at = (hour, minute = 0) => new Date(2026, 5, 1, hour, minute);
  const times = [at(3), at(13), at(17), at(21), at(23)], arc = (now) => dayArc(times, at(5), now);
  assert.deepEqual([at(5), at(13), at(17)].map((now) => arc(now).now.map((n) => Math.round(n * 100) / 100)), [[14, 0], [30, 1], [50, 0.5]]);
  assert.deepEqual([at(4), at(5), at(20, 59), at(21)].map((now) => arc(now).day), [false, true, true, false]);
  assert.deepEqual([at(1), at(15), at(23, 30)].map((now) => arc(now).now[0]), [4, 40, 96]);
  assert.equal(arc(at(13)).rise, 14);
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
  assert.deepEqual([0.1, 0.9].map((part) => moonShape(part).waning), [false, true]);
});
