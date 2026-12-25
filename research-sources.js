// IslamQA.info is an external reference only. Its answers must not be stored.
export function isExternalOnlyResearchSource(source, url) {
  if (/^islamqa\.info/i.test(source || "")) return true;
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/\.+$/, "");
    return host === "islamqa.info" || host.endsWith(".islamqa.info");
  } catch {
    return false;
  }
}

/** Search results without passages that may only be linked to. */
export const allowed = (found) => {
  const results = found.results.map((group) => ({
    ...group,
    rows: group.rows.filter((row) => !isExternalOnlyResearchSource(row.source, row.url)),
  })).filter((group) => group.rows.length);
  const shown = new Set(results.flatMap((group) => group.rows.map((row) => row.id)));
  return { ...found, results, answer: found.answer && { ...found.answer, points: found.answer.points.filter((p) => shown.has(p.id)) } };
};
