// Original layered paper landscapes for the deck. Run with node tools/scenes.mjs.
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { groups } from "../content.js";
import { scene } from "../scenes.js";
mkdirSync("public/scenes", { recursive: true });
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const p = (d, c) => `<path d="${d}" fill="${c}"/>`;
const circle = (x, y, r, c) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const at = (x, y, z, s, r = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${z})">${s}</g>`;
const line = (d, c, w = 2) =>
  `<path d="${d}" fill="none" stroke-linecap="round" stroke="${c}" stroke-width="${w}"/>`;
const cream = "#fff2bf",
  gold = "#faba58",
  dark = "#102d39";
const colours = [
  ["#162951", "#d67a69", "#ffda8e", "#a5575e", "#6e4159", "#402d49"],
  ["#0f354c", "#57aba6", "#ffe2a0", "#54978e", "#286567", "#103f45"],
  ["#091631", "#27447d", "#ca93ab", "#484476", "#28325c", "#162441"],
  ["#183453", "#e6945f", "#ffe19c", "#cc7950", "#954836", "#522b35"],
  ["#193e50", "#81bbc1", "#fff1ca", "#7299a5", "#376677", "#193846"],
  ["#0c213d", "#35547a", "#faac83", "#795374", "#323e61", "#0e2940"],
];
const subjects = [...new Set(groups.flat().map(scene))];
// Today draws the moon of the date itself.
subjects.push("moonless");
const variants = subjects.filter((name) => name !== "moonless").map((name) => name + "-twilight");
for (const file of process.argv[2] === "--only" ? process.argv.slice(3) : process.argv.includes("--variants")
  ? variants
  : [...subjects, ...variants]) {
  const moonless = file === "moonless";
  const name = moonless ? "crescent" : file.split("-")[0];
  const twilight = file.endsWith("-twilight");
  let seed = [...(moonless ? name : file)].reduce(
    (s, x) => ((s * 13) % 100000) + x.charCodeAt(),
    83,
  );
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const is = (s) => s.split(" ").includes(name);
  const night = twilight
    ? !is("night stars dream lantern crescent moons beads city")
    : is("night stars dream lantern crescent moons beads city");
  const [sky, mid, light, far, near, front] =
    colours[
      twilight
        ? night
          ? 5
          : 1
        : night
          ? 2
          : is("pass harvest tea palm fort cliffs valley path")
            ? 3
            : is(
                  "orchard garden fountain seed grove gifts road bridge oasis cedar",
                )
              ? 1
              : is("peace peace lake oak harbour birds summit")
                ? 4
                : 0
    ];
  const sun = night
    ? twilight
      ? 270 + rnd() * 360
      : 460
    : 210 + Math.floor(rnd() * 400);
  let s = `<defs><linearGradient id="sky" x2="0%" y2="100%"><stop stop-color="${sky}"/><stop offset=".48" stop-color="${mid}"/><stop offset=".72" stop-color="${light}"/></linearGradient><radialGradient id="shine"><stop stop-color="#fff5b7" stop-opacity=".7"/><stop offset="1" stop-color="#ffda89" stop-opacity="0"/></radialGradient></defs><rect width="900" height="720" fill="url(#sky)"/>`;
  const star = p("M0 -12Q1 -1 9 0Q1 1 0 12Q-1 1 -9 0Q-1 -1 0 -12", cream);
  if (night)
    s += times(160, () =>
      at(rnd() * 900, rnd() * 435, rnd() ** 4 + 0.12, star),
    );
  else
    s += times(15, () =>
      at(
        rnd() * 940 - 140,
        165 + rnd() * 230,
        0.2 + rnd(),
        p("M-50 3Q-10 1 0 -5T45 -12Q65 -28 99 -12L170 2Z", "#fff0c638"),
      ),
    );
  if (!moonless) s += circle(sun, 316, 235, "url(#shine)");
  if (is("moons"))
    s += times(5, (i) =>
      at(
        182 + 134 * i,
        360 - Math.sin((i * Math.PI) / 4) * 85,
        1,
        circle(0, 0, 37, cream) +
          (i === 2 ? "" : circle((i - 2) * 14, -6, 35, "#34446a")),
      ),
    );
  else if (moonless);
  else if (night)
    s += at(
      sun,
      290,
      1,
      p("M24 -60A67 67 0 1 0 68 25A61 61 0 0 1 24 -60", cream),
    );
  else s += circle(sun, 316, 67, cream);
  function ridge(y, c, amp) {
    let h = y;
    return p(
      "M-5 725V" +
        y +
        times(62, (i) => {
          h =
            0.77 * h +
            0.23 * (y + amp * Math.cos(i * 0.12 + rnd() * 0.35)) +
            (rnd() - 0.5) * amp * 0.42;
          return "L" + i * 15 + " " + h;
        }) +
        "V730Z",
      c,
    );
  }
  s += ridge(411, far, 87) + ridge(485, near, 60);
  const bird = p(
    "M-25 -7Q-9 -10 0 0Q10 -15 28 -12Q9 -8 0 7Q-8 -4 -25 -7",
    dark,
  );
  if (!night)
    s += times(is("birds peace") ? 10 : 3, (i) =>
      at(120 + i * 43, 283 + Math.sin(i) * 25, 0.55 + rnd() * 0.5, bird),
    );
  const cypress = (c) => p("M0 0Q-44 -23 -5 -172Q2 -197 8 -151Q44 -16 0 0", c);
  const palm =
    p("M-10 6Q14 -109 0 -235Q23 -122 10 6Z", front) +
    times(11, (i) =>
      at(
        0,
        -216,
        1,
        p(
          "M0 0Q19 -106 119 -87Q74 -80 68 -55L65 -65L52 -42L50 -49L34 -21L34 -31Z",
          front,
        ),
        i * 29 - 87,
      ),
    );
  const tree = (c) =>
    p("M-10 0L-5 -85L-54 -154L-4 -108L0 -194L9 -125L71 -183L8 -93L11 0Z", c) +
    times(35, () =>
      circle(rnd() * 164 - 82, -150 - rnd() * 100, 16 + rnd() * 37, c),
    );
  const flower =
    times(6, (i) =>
      at(0, 0, 1, p("M0 0C-28 -34 28 -34 0 0", "#ffc7ac"), 60 * i),
    ) + circle(0, 0, 6, gold);
  if (is("lake peace harbour fountain well bridge oasis")) {
    s +=
      p("M0 465H900V720H0Z", mid) +
      times(185, () => {
        let x = rnd() * 900;
        return line(
          "M" + x + " " + (468 + rnd() * 230) + "h" + rnd() * 75,
          Math.abs(x - sun) < 65 ? cream : "#ffffff42",
          1 + rnd() * 3,
        );
      });
    if (is("harbour"))
      s += at(
        465,
        524,
        1.3,
        p("M-118 -20H106L76 0H-83Z M-15 -20V-218H-11V-20", front) +
          p(
            "M-6 -204Q68 -126 86 -35L-6 -51ZM-21 -173L-103 -40L-21 -54Z",
            cream,
          ),
      );
    if (is("bridge"))
      s += p(
        "M0 443Q450 286 900 443V564H744Q695 361 636 539H592Q466 241 307 539H251Q199 370 137 564H0Z",
        front,
      );
  }
  if (is("pass cave cliffs summit valley hills")) {
    s +=
      p(
        "M0 33L159 171L240 347L355 512L451 567H0ZM900 50L766 138L731 274L599 372L561 482L421 569H900Z",
        near,
      ) +
      p(
        "M0 18L101 151L188 211L90 179L260 470L336 554H0ZM900 49L755 196L802 190L643 399L701 355L558 572H900Z",
        front,
      );
    if (is("cave"))
      s += p(
        "M0 0H900V710L758 562L708 363L611 231L471 173L302 192L212 310L150 574L0 710Z",
        dark,
      );
  }
  if (is("city fort arches pillars qibla")) {
    s += times(22, (i) =>
      at(
        i * 44,
        535,
        1,
        p("M-30 0v-" + (45 + rnd() * 94) + "h66V0", near) +
          times(3, (j) => circle(j * 12 - 13, -32, 3, gold)),
      ),
    );
    if (is("fort"))
      s += times(3, (i) =>
        at(
          219 + i * 227,
          567,
          1,
          p("M-63 0L-45 -234H45L63 0Z", front) +
            times(5, (j) => p("M" + (j * 21 - 49) + " -227v-25h15v25", front)) +
            p("M-9 -157q9 -19 18 0v40h-18", gold),
        ),
      );
    else
      s +=
        times(5, (i) =>
          at(
            70 + i * 190,
            575,
            1,
            p(
              "M-28 0V-300H28V0ZM-47 -300H47L29 -269H-30ZM-38 0H38V-32H-38",
              front,
            ) + line("M-30 -262H30", gold, 6),
          ),
        ) +
        p("M0 0H900V211H0Z", front) +
        times(4, (i) =>
          at(
            70 + i * 190,
            202,
            1,
            p("M0 175V0H190V175Q190 70 95 31Q0 70 0 175", front),
          ),
        );
  }
  s += p("M0 494Q178 528 313 552T900 486V730H0Z", front);
  if (is("pass trail path road valley hills summit"))
    s += p(
      "M454 506C766 551 202 564 705 720H267C68 555 725 567 454 506",
      light,
    );
  if (is("palm oasis harvest well"))
    s += at(125, 580, 1.37, palm, 9) + at(806, 564, 1.12, palm, -7);
  else if (!is("pillars city arches fort cave qibla"))
    s += times(17, (i) =>
      at(
        i % 2 ? rnd() * 175 : 900 - rnd() * 175,
        536 + rnd() * 65,
        0.25 + rnd() * 0.8,
        cypress(front),
      ),
    );
  if (is("oak cedar grove orchard garden gifts blossom")) {
    s += at(444, 583, 1.36, tree(front));
    if (is("grove gifts orchard garden"))
      s += at(251, 581, 0.91, tree(front)) + at(683, 592, 1, tree(front));
    s += times(80, () => {
      const a = rnd() * 6.28,
        r = Math.sqrt(rnd());
      return at(
        444 + 135 * r * Math.cos(a),
        328 + 108 * r * Math.sin(a),
        rnd() * 0.55 + 0.2,
        is("blossom gifts")
          ? flower
          : circle(0, 0, 10, is("orchard") ? gold : "#ffffff4a"),
      );
    });
  }
  if (is("book pages ink study")) {
    const page =
      p("M0 0Q-88 -67 -212 -36L-196 -200Q-94 -228 0 -166Z", cream) +
      times(8, (i) =>
        line("M-169 " + (-177 + 15 * i) + "q66 -13 138 20", "#b48957", 3),
      );
    s += at(
      450,
      536,
      1.14,
      p("M-249 -53L0 -10L249 -53L236 -8L0 22L-236 -8Z", gold) +
        page +
        '<g transform="scale(-1,1)">' +
        page +
        "</g>" +
        p("M16 -151L35 -160L43 11L29 1L19 14Z", "#b84132"),
    );
    if (is("ink study"))
      s += at(
        596,
        454,
        1,
        p("M0 0Q-27 -155 103 -257Q127 -168 77 -111L88 -150Q28 -61 0 0", front) +
          line("M-9 17L82 -206", gold, 3),
      );
  }
  if (is("tea"))
    s += at(
      440,
      522,
      1.18,
      line("M-66 -148C-243 -196 -164 -36 -76 -41", gold, 18) +
        p(
          "M-68 -163C-60 -113 -173 -23 -70 0H75C138 -29 100 -86 85 -97L182 -202Q125 -161 57 -152L63 -163Z",
          gold,
        ) +
        p("M-77 -174Q0 -232 77 -174Z", cream) +
        circle(0, -203, 11, gold) +
        line("M-97 -71Q0 -53 105 -71", near, 14) +
        times(2, (i) =>
          at(
            164 + i * 86,
            22,
            1,
            p("M-31 -60H31L18 0H-18Z", cream) + line("M-28 -44H28", gold, 8),
          ),
        ),
    );
  if (is("well"))
    s += at(
      450,
      536,
      1.15,
      p("M-142 -103H142V18H-142Z", near) +
        line("M-136 -111H136", cream, 23) +
        line("M-110 -116V-242H110V-116", front, 18) +
        line("M0 -243V-154", dark, 4) +
        p("M-36 -179H36L25 -121H-25Z", gold),
    );
  if (is("beads"))
    s += times(33, (i) =>
      circle(
        450 + 165 * Math.cos(i * 0.19),
        395 + 142 * Math.sin(i * 0.19),
        12,
        i % 11 ? gold : cream,
      ),
    );
  if (is("lantern night"))
    s += at(
      305,
      443,
      1,
      line("M0 -480V-230", gold, 4) +
        circle(0, -25, 235, "url(#shine)") +
        p("M-78 -133L0 -230L78 -133V59L0 115L-78 59Z", front) +
        times(3, (i) =>
          at(i * 46 - 46, 44, 1, p("M-17 0V-139Q0 -183 17 -139V0", cream)),
        ) +
        line("M-85 -133H85M-85 56H85", gold, 10),
    );
  s += times(94, () => {
    let x = rnd() * 900,
      y = 554 + rnd() * 150;
    return at(
      x,
      y,
      0.15 + rnd() * 0.6,
      line("M0 44Q-10 25 0 0", near, 4) +
        (rnd() > 0.78 ? flower : circle(0, 0, 6, gold)),
    );
  });
  if (is("harvest"))
    s += times(19, (i) =>
      at(
        240 + i * 25,
        633,
        0.6 + rnd() * 0.65,
        line("M0 25V-206", gold, 4) +
          times(6, (j) =>
            at(
              0,
              -140 - 17 * j,
              1,
              p(
                "M0 0Q-26 -6 -19 -34Q0 -22 0 0M0 0Q26 -6 19 -34Q0 -22 0 0",
                j % 2 ? gold : cream,
              ),
            ),
          ),
        rnd() * 23 - 11,
      ),
    );
  if (is("fountain"))
    s += at(
      450,
      537,
      1,
      p(
        "M-152 -104H152Q133 -48 26 -45L46 0H-46L-26 -45Q-133 -48 -152 -104",
        cream,
      ) +
        times(9, (i) =>
          line(
            "M0 -104q" + (i - 4) * 21 + " -234 " + (i - 4) * 33 + " 0",
            "#ecfbff",
            3,
          ),
        ),
    );
  if (is("seed"))
    s += at(
      444,
      575,
      1,
      p(
        "M-9 0Q-8 -62 -49 -130Q-22 -116 0 -56Q14 -126 41 -139L8 0M-36 -98Q-115 -87 -119 -162Q-45 -164 -36 -98M18 -103Q46 -198 130 -179Q105 -109 18 -103",
        gold,
      ),
    );
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="720">' +
    s +
    "</svg>";
  await sharp(Buffer.from(svg))
    .webp({ quality: 90 })
    .toFile("public/scenes/" + file + ".webp");
}
