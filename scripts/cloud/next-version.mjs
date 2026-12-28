#!/usr/bin/env node
/**
 * Next artifact version for a base name, from this repository's artifact list
 * (expired artifacts count too, so a version number is never reused).
 *   GITHUB_TOKEN=… GITHUB_REPOSITORY=owner/repo node scripts/cloud/next-version.mjs <base>
 * Prints the number. Falls back to 1 + a note on stderr if the API is unreachable.
 */
import { nextArtifactVersion } from "./package-artifact.mjs";

const base = process.argv[2];
const repo = process.env.GITHUB_REPOSITORY;
const token = process.env.GITHUB_TOKEN;
const names = [];
try {
  for (let page = 1; page <= 20; page++) {
    const r = await fetch(`https://api.github.com/repos/${repo}/actions/artifacts?per_page=100&page=${page}`, { headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    names.push(...j.artifacts.map((a) => a.name));
    if (j.artifacts.length < 100) break;
  }
} catch (e) {
  console.error(`could not list artifacts (${e.message}); using version 1`);
}
console.log(nextArtifactVersion(base, names));
