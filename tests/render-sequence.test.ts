import fs from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Owner 2026-12-08: the default sequence is a full 480p draft → the full 1080p final (final-approval gate);
 * 720p preview is optional. These tests read the REAL render-episode.yml and prove that nothing in it can
 * make a final wait for, depend on or download a preview: the job graph, the `render` job's condition
 * (evaluated for every relevant result combination) and the steps.
 */
const yml = fs.readFileSync(".github/workflows/render-episode.yml", "utf8");
const parallelYml = fs.readFileSync(".github/workflows/render-parallel.yml", "utf8");
const job = (name: string) => {
  const m = new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [a-z-]+:\\n|$)`).exec(yml);
  if (!m) throw new Error(`job ${name} not found`);
  return m[1]!;
};
const jobs = [...yml.matchAll(/\n {2}([a-z-]+):\n/g)].map((m) => m[1]!).filter((n) => !["workflow_dispatch", "inputs"].includes(n));

// Minimal evaluator for the GitHub expression in `render.if` (only the operators that expression uses).
type Ctx = { quality: string; plan: string; parallelFlag: string; approve: string; parallel: string; delivered: string };
const renderIf = /if: >-\n\s+\$\{\{([\s\S]*?)\}\}\n/.exec(job("render"))![1]!;
const evalRender = (c: Ctx): boolean => {
  const js = renderIf
    .replace(/!cancelled\(\)/g, "true")
    .replace(/inputs\.quality/g, JSON.stringify(c.quality))
    .replace(/needs\.plan\.result/g, JSON.stringify(c.plan))
    .replace(/needs\.plan\.outputs\.parallel/g, JSON.stringify(c.parallelFlag))
    .replace(/needs\.approve-final\.result/g, JSON.stringify(c.approve))
    .replace(/needs\.parallel\.outputs\.delivered/g, JSON.stringify(c.delivered))
    .replace(/needs\.parallel\.result/g, JSON.stringify(c.parallel))
    .replace(/'/g, '"')
    .replace(/==/g, "===")
    .replace(/!===/g, "!==");
  expect(js, "every needs/inputs reference in render.if is handled").not.toMatch(/needs\.|inputs\./);
  return Function(`return (${js});`)() as boolean;
};

describe("render sequence: 480p draft → 1080p final, 720p optional", () => {
  it("quality defaults to draft and lists the final before the optional preview", () => {
    expect(yml).toMatch(/options: \[draft, final, preview\]\n\s+default: draft/);
    expect(yml).toMatch(/preview 720p \(optional/);
    expect(parallelYml).toMatch(/options: \[draft, preview\]\n\s+default: draft/);
  });

  it("no job waits for or downloads a preview: no artifact downloads, no cross-run inputs", () => {
    expect(yml).not.toMatch(/download-artifact|preview_run|preview-run|run_id|run-id/i);
    // a final run never calls the parallel (draft/preview) workflow
    expect(job("parallel")).toMatch(/if: needs\.plan\.outputs\.parallel == 'true'/);
    expect(job("plan")).toMatch(/if \[ "\$QUALITY" != final \] && \[ "\$ENGINE" = auto \]/);
    // the gate jobs depend on nothing but each other
    expect(job("check-gate")).not.toMatch(/needs:/);
    expect(job("approve-final")).toMatch(/needs: check-gate\n/);
    expect(job("approve-final")).toMatch(/environment: final-approval/);
    expect(jobs).toEqual(expect.arrayContaining(["check-gate", "approve-final", "plan", "parallel", "render"]));
  });

  it("a final renders once approved, with the parallel (draft/preview) job skipped", () => {
    expect(evalRender({ quality: "final", plan: "success", parallelFlag: "false", approve: "success", parallel: "skipped", delivered: "" })).toBe(true);
  });

  it("a final never renders without the final-approval gate", () => {
    for (const approve of ["skipped", "failure", "cancelled"]) {
      expect(evalRender({ quality: "final", plan: "success", parallelFlag: "false", approve, parallel: "skipped", delivered: "" })).toBe(false);
    }
  });

  it("drafts and previews: parallel by default, single-machine fallback only when parallel did not deliver", () => {
    for (const quality of ["draft", "preview"]) {
      const base = { quality, plan: "success", parallelFlag: "true", approve: "skipped" };
      expect(evalRender({ ...base, parallel: "success", delivered: "true" })).toBe(false);
      expect(evalRender({ ...base, parallel: "failure", delivered: "" })).toBe(true);
      expect(evalRender({ ...base, parallelFlag: "false", parallel: "skipped", delivered: "" })).toBe(true);
    }
  });

  it("finals render from the source + pinned vault with the approved voices only", () => {
    const r = job("render");
    expect(r).toMatch(/node scripts\/cloud\/vault-fetch\.mjs --out=out/);
    expect(r).toMatch(/finals and the branded outro need the encrypted asset vault/);
    const renderJob = fs.readFileSync("scripts/cloud/render-job.ts", "utf8");
    expect(renderJob).toMatch(/const strict = quality === "final"/);
    expect(renderJob).not.toMatch(/elevenlabs/i);
  });

  it("short checks: scope accepts one scene or <first>+<last>", () => {
    const re = /\[\[ "\$SCOPE" =~ (\S+) \]\]/.exec(job("render"))![1]!;
    const rx = new RegExp(re.replace(/\\\\/g, "\\"));
    for (const ok of ["full", "s02-kwh-vs-kw", "s02-kwh-vs-kw+s03-usable-energy"]) expect(rx.test(ok), ok).toBe(true);
    for (const bad of ["a+b+c", "S02", "a;b", "a b", "+a"]) expect(rx.test(bad), bad).toBe(false);
  });
});
