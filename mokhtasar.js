import list from "./tools/mokhtasar.json" with { type: "json" };
import { unpack } from "./library-data.js";

/** Al-Mukhtasar, a short tafsir on every ayah, in the languages other than English and Urdu. */
export const mokhtasars = list.map((edition) => ({ ...edition, id: "mokhtasar-" + edition.lang, kind: "mokhtasar", vols: [], title: "Al-Mukhtasar · " + edition.name }));
export const mokhtasarIn = (lang) => mokhtasars.find((edition) => edition.lang === lang);
export const missingTafsir = "We found a mistake in the published tafsir of this ayah: it is missing, cut short or belongs to another ayah. We reported it to QuranEnc. It is not shown while it is being reviewed.";
/** 114 surahs, each a list with one text for every ayah. */
export const mokhtasar = (edition, signal) => unpack(`/tafsir/mokhtasar/${edition.lang}.bin`, signal);
