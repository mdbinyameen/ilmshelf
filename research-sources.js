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
