# asset-vault (encrypted)

This orphan branch holds ONE encrypted file used by the render workflows on a fresh GitHub runner:
the approved voice cache, the official logo files and the owner's branded outro.

- `vault/assets.blenc` — AES-256-GCM (key from the `ARTIFACT_PASSPHRASE` repository secret).
  File names and contents are inside the encrypted part.
- `vault/vault.json` — size, SHA-256 and file count of the blob only.

Restored and checksum-verified by `scripts/cloud/vault.mjs` (main branch). Never commit plain
media here, and never rewrite this branch — publish a new vault as a new commit.
