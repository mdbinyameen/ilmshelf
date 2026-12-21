// Keep rule spans intact across word boundaries, including rules covering spaces.
export function tajweedWords(segments, words) {
  const text = segments.map(([, part]) => part).join("");
  const tokens = [...text.matchAll(/\S+/gu)].filter(([token]) =>
    /[ء-يٱ]/u.test(token),
  );
  const base = (s) => s.replace(/[^ء-يٱ]/gu, "");
  let token = 0;
  let segment = 0;
  let offset = 0;
  function take(end) {
    const spans = [];
    while (offset < end) {
      const [rule, part] = segments[segment];
      const size = Math.min(end - offset, part.length);
      spans.push([rule, part.slice(0, size)]);
      offset += size;
      if (size === part.length) segment++;
      else segments[segment] = [rule, part.slice(size)];
    }
    return spans;
  }
  segments = segments.slice();
  const result = [];
  for (const [word] of words) {
    if (!tokens[token]) return null;
    let end = tokens[token].index + tokens[token][0].length;
    // Some Corpus words have an internal space, e.g. 8:6 and 37:130.
    if (
      tokens.length > words.length &&
      tokens[token + 1] &&
      base(tokens[token][0] + tokens[token + 1][0]) === base(word)
    ) {
      token++;
      end = tokens[token].index + tokens[token][0].length;
    }
    token++;
    const content = take(end);
    const gap = take(tokens[token]?.index ?? text.length);
    result.push([content, gap]);
  }
  return token === tokens.length ? result : null;
}
