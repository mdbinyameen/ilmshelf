import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { extraNames, extraPrayers, names, schedule, validPrayerTime } from "./prayer.js";

const firstId = 1_000_000_000;
const extraId = 1_300_000_000;
const lastId = 1_500_000_000;
export const supportsPrayerReminders = Capacitor.isNativePlatform() &&
  Capacitor.isPluginAvailable("LocalNotifications");

/** `exact` needs Android's "Alarms & reminders" access. Without it Android may hold a reminder for up to an hour. */
export function upcomingPrayerReminders(config, now, exact = false) {
  const reminders = [];
  for (let offset = 0; offset < 10; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
    const { times } = schedule(config, date);
    times?.forEach((time, i) => {
      if (!validPrayerTime(time) || time <= now) return;
      const id = firstId + Math.floor(time.getTime() / 60000) * names.length + i;
      reminders.push({
        id,
        title: names[i],
        body: "It’s time to pray.",
        isExactNotification: exact,
        extra: { exact },
        schedule: { at: time, allowWhileIdle: true },
      });
    });
    for (const { name, start } of config.extraReminders?.length ? extraPrayers(config, date) : []) {
      if (!config.extraReminders.includes(name) || start <= now) continue;
      reminders.push({
        id: extraId + Math.floor(start.getTime() / 60000) * extraNames.length + extraNames.indexOf(name),
        title: name,
        body: name === "Tahajjud" ? "The last third of the night has begun." : "Its time has begun.",
        isExactNotification: exact,
        extra: { exact },
        schedule: { at: start, allowWhileIdle: true },
      });
    }
  }
  // iPhone keeps at most 64.
  return reminders.sort((a, b) => a.schedule.at - b.schedule.at).slice(0, 60);
}

/** Whether reminders can come on time: "granted" or "denied". iPhone needs no access for it. */
export async function exactTimes(ask = false) {
  if (Capacitor.getPlatform() !== "android") return "granted";
  return (await LocalNotifications[ask ? "changeExactNotificationSetting" : "checkExactNotificationSetting"]()).exact_alarm;
}

let pending = Promise.resolve();

export function refreshPrayerReminders(readConfig) {
  if (!supportsPrayerReminders) return Promise.resolve(0);
  const refresh = pending.catch(() => {}).then(async () => {
    const config = readConfig();
    const permission = await LocalNotifications.checkPermissions();
    const exact = await exactTimes().catch(() => "denied") === "granted";
    const next = config.reminders && permission.display === "granted"
      ? upcomingPrayerReminders(config, new Date(), exact)
      : [];
    const wanted = new Set(next.map(({ id }) => id));
    const { notifications } = await LocalNotifications.getPending();
    const stale = notifications.filter(({ id, extra }) => id >= firstId && id < lastId && (!wanted.has(id) || !!extra?.exact !== exact));
    if (stale.length) {
      await LocalNotifications.cancel({ notifications: stale.map(({ id }) => ({ id })) });
    }
    const existing = new Set(notifications.filter((each) => !stale.includes(each)).map(({ id }) => id));
    const additions = next.filter(({ id, schedule }) => !existing.has(id) && schedule.at > new Date());
    if (additions.length) await LocalNotifications.schedule({ notifications: additions });
    return next.length;
  });
  pending = refresh;
  return refresh;
}

export async function requestPrayerReminderPermission() {
  const { display } = await LocalNotifications.requestPermissions();
  return display === "granted";
}
