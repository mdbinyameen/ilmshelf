// Subject choices follow the stable daily card IDs. Keep the quiz art suggestive.
const topics = [
  "pass harvest book orchard dawn summit night beads oasis lake cedar trail study peace",
  "oak lantern tea blossom pages gifts bridge road grove seed well harbour path pillars",
  "stars crescent moons qibla palm valley cliffs dream cave hills city birds ink fountain",
  "",
  "night stars moons city palm hills garden crescent cliffs trail lantern dawn study lake",
].map((row) => row.split(" "));
const landscapes =
  "dawn peace valley cedar oasis blossom lake pass harvest grove garden hills summit trail birds cliffs stars orchard road well path palm fountain".split(
    " ",
  );

export function deckScenes(cards) {
  const recent = [];
  const seen = new Set();
  return cards.map((card, index) => {
    let art = scene(card);
    if (seen.has(art) && !recent.includes(art + "-twilight"))
      art += "-twilight";
    if (recent.includes(art)) {
      const offset = (index * 7 + card.type) % landscapes.length;
      art = landscapes
        .slice(offset)
        .concat(landscapes.slice(0, offset))
        .find((name) => !recent.includes(name));
    }
    seen.add(art);
    recent.push(art);
    if (recent.length > 14) recent.shift();
    return art;
  });
}

export function scene(card) {
  if (card.type === 6) return "ink";
  if (card.type === 5)
    return ["oasis", "lake", "garden", "peace", "stars"][
      Number(card.id.split(":")[1]) % 5
    ];
  if (/^(verse|quiz|fact|hadith|know|story)-/.test(card.id)) {
    for (const [word, art] of [
      [/sea|ship|ocean/i, "harbour"],
      [/water|river|rain/i, "lake"],
      [/fruit|garden|tree/i, "orchard"],
      [/mountain/i, "summit"],
      [/night|moon|star/i, "stars"],
      [/knowledge|book|read/i, "book"],
      [/road|path|way/i, "path"],
      [/bird/i, "birds"],
    ])
      if (word.test(card.title + " " + card.text)) return art;
    const hash = Array.from(card.id).reduce(
      (value, ch) => (31 * value + ch.charCodeAt(0)) >>> 0,
      0,
    );
    return landscapes[hash % landscapes.length];
  }
  if (card.type !== 3) return topics[card.type][Number(card.id.split("-")[1])];
  const text = [card.title, card.text].join(" ");
  if (/sea|ship|naval|fleet|port |rhodes/i.test(text)) return "harbour";
  if (/book|poet|scholar|university|science|writ/i.test(text)) return "ink";
  if (/battle|siege|army|war|inva/i.test(text)) return "fort";
  if (/travel|journey|migration/i.test(text)) return "road";
  return ["city", "fort", "arches"][card.year % 3];
}
