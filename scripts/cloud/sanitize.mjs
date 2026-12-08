/**
 * Public-safe copies of reports (the repository, its Actions logs, summaries
 * and artifacts are public). Drive file IDs, parents and links are removed;
 * any Google Drive/Docs URL left in a string is replaced. The full report,
 * with IDs and links, exists only in Drive.
 */
const PRIVATE_KEYS = new Set(["id", "fileId", "targetId", "parents", "link", "webViewLink", "webContentLink", "rootFolderId"]);
const URL_RE = /https?:\/\/(?:drive|docs)\.google\.com\/[^\s"')]+/g;

export function sanitizeReport(value) {
  if (Array.isArray(value)) return value.map(sanitizeReport);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) if (!PRIVATE_KEYS.has(k)) out[k] = sanitizeReport(v);
    return out;
  }
  if (typeof value === "string") return value.replace(URL_RE, "[link kept in Drive]");
  return value;
}

/** True when a text still contains a Drive/Docs link (used by tests and as a last check). */
export const containsDriveLink = (text) => new RegExp(URL_RE.source).test(text);

// CLI: node scripts/cloud/sanitize.mjs <file>  → prints a sanitized copy (used for public job summaries)
if (import.meta.url === `file://${process.argv[1]}` && process.argv[2]) {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(process.argv[2], "utf8");
  process.stdout.write(process.argv[2].endsWith(".json") ? JSON.stringify(sanitizeReport(JSON.parse(text)), null, 2) : sanitizeReport(text));
}
