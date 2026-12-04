import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without types
import { packArchive, unpackArchive, safeVaultPath, VAULT_CONTENTS } from "../scripts/cloud/vault.mjs";
// @ts-expect-error plain ESM script without types
import { encrypt, decrypt } from "../scripts/cloud/encrypt-outputs.mjs";
import { BRAND_OUTROS } from "../src/config/brand-outro";

const PASS = "test-passphrase-0123456789";
const entries = [
  { path: "public/assets/audio/cache/aud-1.wav", data: Buffer.from("RIFF-voice-1") },
  { path: "public/assets/brand/billionslight-outro-9x16.mp4", data: Buffer.alloc(4096, 7) },
  { path: "public/assets/branding/billionslight-logo-stacked.png", data: Buffer.from([0x89, 0x50, 0x4e, 0x47]) },
];

describe("encrypted asset vault", () => {
  it("round-trips through BLENC1 encryption with every checksum verified", () => {
    const blob = encrypt(packArchive(entries), PASS);
    const out = unpackArchive(decrypt(blob, PASS));
    expect(out.map((e: { path: string }) => e.path)).toEqual(entries.map((e) => e.path));
    out.forEach((e: { data: Buffer }, i: number) => expect(e.data.equals(entries[i]!.data)).toBe(true));
  });

  it("keeps file names and contents out of the encrypted blob", () => {
    const blob: Buffer = encrypt(packArchive(entries), PASS);
    expect(blob.includes(Buffer.from("aud-1"))).toBe(false);
    expect(blob.includes(Buffer.from("RIFF-voice"))).toBe(false);
    expect(blob.includes(Buffer.from("public/assets"))).toBe(false);
  });

  it("refuses a wrong passphrase and a tampered blob", () => {
    const blob: Buffer = encrypt(packArchive(entries), PASS);
    expect(() => decrypt(blob, "wrong-passphrase-0123456789")).toThrow();
    const bad = Buffer.from(blob);
    bad[bad.length - 10]! ^= 1;
    expect(() => decrypt(bad, PASS)).toThrow();
  });

  it("detects a corrupted file inside the archive", () => {
    const arc: Buffer = packArchive(entries);
    arc[arc.length - 1]! ^= 1;
    expect(() => unpackArchive(arc)).toThrow(/checksum mismatch/);
  });

  it("only writes under public/assets/ (no traversal or hidden files)", () => {
    for (const p of ["public/assets/audio/cache/a.wav", "public/assets/brand/x.mp4"]) expect(safeVaultPath(p)).toBe(true);
    for (const p of ["../etc/passwd", "public/assets/../../.env", "public/assets/.secrets/x", ".secrets/ARTIFACT_PASSPHRASE.txt", "/abs/public/assets/a", "src/x.ts"]) expect(safeVaultPath(p)).toBe(false);
    expect(() => packArchive([{ path: ".secrets/ARTIFACT_PASSPHRASE.txt", data: Buffer.from("x") }])).toThrow(/unsafe/);
  });

  it("carries the voice cache and both branded outros (with their voice take)", () => {
    expect(VAULT_CONTENTS).toContain("public/assets/audio/cache/");
    for (const o of Object.values(BRAND_OUTROS)) {
      expect(VAULT_CONTENTS).toContain(o.video);
      expect(VAULT_CONTENTS).toContain(o.voice);
    }
    // the uncensored building photo (licence plates visible) is never packed
    expect(VAULT_CONTENTS.some((p: string) => /building-original|plates/.test(p))).toBe(false);
  });
});
