# asset-vault (encrypted)

This orphan branch holds ONE encrypted file used by the render workflows on a fresh GitHub runner:
the approved voice cache, the official logo files and the owner's branded outro.

- `vault/assets.blenc` — AES-256-GCM (key from the `ARTIFACT_PASSPHRASE` repository secret).
  Since v5 (2026-12-06) the format is BLENC2: scrypt N=2^17, authenticated header and the context
  label `billionslight-vault`. v1–v4 are BLENC1 and remain readable.
  File names and contents are inside the encrypted part.
- `vault/vault.json` — size, SHA-256 and file count of the blob only.

Restored and checksum-verified by `scripts/cloud/vault.mjs` (main branch). Never commit plain
media here, and never rewrite this branch — publish a new vault as a new commit.

Renders use the vault commit pinned in `src/cloud/vault-pin.json` (main branch), never this branch's
moving head, and record that commit in each delivery's production manifest.
