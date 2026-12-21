// IslamQA.info is an external reference only. IslamQA.org is a different
// provider; its existing directory remains separate from the offline corpus.
export const islamQAInfoURL = "https://islamqa.info/en";

export function isExternalOnlyResearchSource(source, url) {
  if (/^islamqa\.info/i.test(source || "")) return true;
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/\.+$/, "");
    return host === "islamqa.info" || host.endsWith(".islamqa.info");
  } catch {
    return false;
  }
}
