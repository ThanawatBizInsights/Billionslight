import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without types
import { evaluateGate } from "../scripts/cloud/check-approval-gate.mjs";

const wf = (f: string) => fs.readFileSync(path.join(".github/workflows", f), "utf8");
const workflows = fs.readdirSync(".github/workflows").filter((f) => f.endsWith(".yml"));

describe("workflow hardening (Phase 6 Stage B)", () => {
  it("every action is pinned to a full commit SHA with its version as a comment", () => {
    for (const f of workflows) for (const line of wf(f).split("\n").filter((l) => /^\s*-?\s*uses:/.test(l))) {
      // third-party actions: full SHA + version comment; the only other form allowed is a reusable
      // workflow from THIS repository at the same commit (./.github/workflows/<file>.yml)
      if (/uses: \.\/\.github\/workflows\/[\w.-]+\.yml\s*$/.test(line)) continue;
      expect(line, `${f}: ${line.trim()}`).toMatch(/uses: [\w.-]+\/[\w.-]+@[0-9a-f]{40} # v\d+/);
    }
  });

  it("no workflow can write to the repository", () => {
    for (const f of workflows) expect(wf(f), f).not.toMatch(/contents:\s*write/);
  });

  it("rendering workflows never receive the ElevenLabs key (paid voices live in voice-generate.yml only)", () => {
    for (const f of workflows.filter((x) => x !== "voice-generate.yml")) expect(wf(f), f).not.toMatch(/ELEVENLABS_API_KEY|ELEVENLABS_ALLOW_PAID_CALLS/);
    const v = wf("voice-generate.yml");
    expect(v).toMatch(/environment: voice-approval/);
    expect(v).toMatch(/--dry-run/);
    expect(v).toMatch(/check-approval-gate\.mjs --environment=voice-approval/);
    // the non-billable gate test reads no secrets at all and generates nothing
    const gateTest = v.split(/\n  (?=[a-z-]+:\n)/).find((j) => j.startsWith("gate-test:"));
    expect(gateTest).toBeDefined();
    expect(gateTest).toMatch(/environment: voice-approval/);
    expect(gateTest).not.toMatch(/secrets\.|ELEVENLABS|prepare-episode-audio|checkout/);
    // paid generation only runs in mode=generate
    expect(v).toMatch(/generate:\n    needs: \[dry-run, check-gate\]\n    if: inputs\.mode == 'generate'\n/);
  });

  it("renders restore the PINNED vault, and only after npm ci and the tests", () => {
    const r = wf("render-episode.yml");
    expect(r).not.toMatch(/fetch[^\n]*origin asset-vault/);
    expect(r.indexOf("vault-fetch.mjs")).toBeGreaterThan(r.indexOf("npm ci"));
    expect(r.indexOf("vault-fetch.mjs")).toBeGreaterThan(r.indexOf("npm run typecheck && npm test"));
    const pin = JSON.parse(fs.readFileSync("src/cloud/vault-pin.json", "utf8"));
    expect(pin.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(pin.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("finals verify that final-approval pauses before the gated job runs", () => {
    const r = wf("render-episode.yml");
    expect(r).toMatch(/check-gate:[\s\S]*check-approval-gate\.mjs --environment=final-approval/);
    expect(r).toMatch(/approve-final:\s*\n\s*needs: check-gate/);
    expect(wf("render-parallel.yml")).toMatch(/drafts and previews only/);
  });

  it("the approval-gate check fails closed", () => {
    expect(evaluateGate({ protection_rules: [] }).ok).toBe(false);
    expect(evaluateGate({ status: "404" }).ok).toBe(false);
    expect(evaluateGate({ protection_rules: [{ type: "required_reviewers", prevent_self_review: true, reviewers: [{ type: "User", reviewer: { login: "owner" } }] }] }).ok).toBe(false);
    const good = evaluateGate({ protection_rules: [{ type: "required_reviewers", prevent_self_review: false, reviewers: [{ type: "User", reviewer: { login: "owner" } }] }] });
    expect(good).toMatchObject({ ok: true, reviewers: ["owner"] });
  });
});

describe("repository hygiene (public repo)", () => {
  it("no audio, video or encrypted media is tracked", () => {
    const tracked = execSync("git ls-files", { encoding: "utf8" }).split("\n");
    const media = tracked.filter((f) => /\.(wav|mp3|m4a|aac|flac|ogg|opus|mp4|mov|webm|mkv|blenc)$/i.test(f));
    expect(media).toEqual([]);
  });
  it(".gitignore blocks audio/video formats everywhere", () => {
    const gi = fs.readFileSync(".gitignore", "utf8");
    for (const ext of ["*.wav", "*.mp3", "*.m4a", "*.aac", "*.flac", "*.ogg", "*.mp4", "*.mov", "*.blenc", ".secrets/", ".env"]) expect(gi).toContain(ext);
  });

  it("parallel rendering is drafts/previews only; finals stay on one machine behind the gate (owner D1 2026-12-07)", () => {
    const p = wf("render-parallel.yml");
    expect(p).toMatch(/\[\[ "\$QUALITY" == draft \|\| "\$QUALITY" == preview \]\]/);
    const r = wf("render-episode.yml");
    expect(r).toMatch(/uses: \.\/\.github\/workflows\/render-parallel\.yml/);
    expect(r).toMatch(/if \[ "\$QUALITY" != final \] && \[ "\$ENGINE" = auto \]/);
    // a final can only reach the render job through approve-final
    expect(r).toMatch(/inputs\.quality == 'final' && needs\.approve-final\.result == 'success'/);
    // every parallel job restores the pinned vault only after npm ci (tests run once in prepare)
    for (const job of p.split(/\n  (?=[a-z-]+:\n)/).filter((j) => j.includes("vault-fetch.mjs"))) {
      expect(job.indexOf("vault-fetch.mjs")).toBeGreaterThan(job.indexOf("npm ci"));
    }
    expect(p).toMatch(/needs: \[prepare, segment, segment-retry, audio\]/);
    expect(p).not.toMatch(/ELEVENLABS/);
    // the fallback starts only when nothing was delivered — a recovered segment failure must not trigger it
    expect(p).toMatch(/delivered:\n\s+value: \$\{\{ jobs\.assemble\.outputs\.delivered \}\}/);
    expect(r).toMatch(/needs\.parallel\.outputs\.delivered != 'true'/);
    expect(r).not.toMatch(/needs\.parallel\.result == 'failure'/);
  });
});
