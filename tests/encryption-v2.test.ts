import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without types
import { encrypt, decrypt, inspect, KDF_V2 } from "../scripts/cloud/encrypt-outputs.mjs";
// @ts-expect-error plain ESM script without types
import { packArchive, unpackArchive, VAULT_CONTEXT } from "../scripts/cloud/vault.mjs";

const PASS = "test-passphrase-0123456789";

/** Exact legacy BLENC1 writer (vault v1–v4 and artifacts before 2026-12-06), kept here to prove they still open. */
function encryptV1(buf: Buffer, pass: string) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([Buffer.from("BLENC1"), salt, iv, c.getAuthTag(), body]);
}

describe("BLENC2 encryption (Phase 6 Stage B)", () => {
  it("writes BLENC2 with scrypt N=2^17 and an authenticated context label", () => {
    const data = crypto.randomBytes(3000);
    const enc = encrypt(data, PASS, { context: "BL_EP004_x.mp4" });
    expect(enc.subarray(0, 6).toString()).toBe("BLENC2");
    expect(inspect(enc)).toEqual({ format: "BLENC2", kdf: { name: "scrypt", ...KDF_V2 }, context: "BL_EP004_x.mp4" });
    expect(KDF_V2.logN).toBeGreaterThanOrEqual(17);
    expect(decrypt(enc, PASS).equals(data)).toBe(true);
    expect(decrypt(enc, PASS, { expectContext: "BL_EP004_x.mp4" }).equals(data)).toBe(true);
  });

  it("still decrypts legacy BLENC1 files (existing vault packs and delivered artifacts)", () => {
    const data = crypto.randomBytes(2048);
    const v1 = encryptV1(data, PASS);
    expect(inspect(v1).format).toBe("BLENC1");
    expect(decrypt(v1, PASS).equals(data)).toBe(true);
    const vault = encryptV1(packArchive([{ path: "public/assets/audio/cache/a.wav", data }]), PASS);
    expect(unpackArchive(decrypt(vault, PASS))[0].data.equals(data)).toBe(true);
  });

  it("refuses a wrong passphrase, a wrong file label, a KDF downgrade and a renamed label", () => {
    const enc: Buffer = encrypt(Buffer.from("secret narrator audio"), PASS, { context: VAULT_CONTEXT });
    expect(() => decrypt(enc, "wrong-passphrase-0123456789")).toThrow();
    expect(() => decrypt(enc, PASS, { expectContext: "something-else" })).toThrow(/wrong file/);
    const downgraded = Buffer.from(enc);
    downgraded[6] = 15 as number; // logN 17 → 15 (authenticated header)
    expect(() => decrypt(downgraded, PASS)).toThrow();
    const relabelled = Buffer.from(enc);
    relabelled[55] = relabelled[55]! ^ 1; // first byte of the context label
    expect(() => decrypt(relabelled, PASS)).toThrow();
    const flipped = Buffer.from(enc);
    flipped[flipped.length - 1] = flipped[flipped.length - 1]! ^ 1;
    expect(() => decrypt(flipped, PASS)).toThrow();
  });
});
