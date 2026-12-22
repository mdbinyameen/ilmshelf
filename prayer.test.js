import { test } from "node:test";
import assert from "node:assert/strict";
import { detector, nearest, schedule, summary } from "./prayer.js";
test("one bow and two prostrations per rakat", () => {
  const detect = detector();
  let t = 0,
    count = 0;
  const pose = (v) => {
    for (let i = 0; i < 15; i++) {
      if (detect(v, (t += 100)).completed) count++;
    }
  };
  pose(1);
  for (let i = 0; i < 4; i++) {
    pose(0.5);
    pose(1);
    pose(0.4);
    pose(0.95);
    pose(0.35);
    pose(1);
    assert.equal(count, i + 1);
  }
  pose(0.4);
  pose(1);
  pose(0.3);
  pose(1);
  assert.equal(count, 4);
});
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
import { pocketDetector } from "./prayer.js";
test("chest pocket calibration supports sideways and inverted phones", () => {
  for (const base of [
    { x: 9.8, y: 0, z: 0 },
    { x: 0, y: -9.8, z: 0 },
  ]) {
    const detect = pocketDetector();
    let n = 0,
      t = 0;
    for (const standing of [true, false, true, false, true, false, true]) {
      for (let i = 0; i < 25; i++)
        if (
          detect(standing ? base : { x: 0, y: 0, z: 9.8 }, (t += 50)).completed
        )
          n++;
    }
    assert.equal(n, 1);
  }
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
