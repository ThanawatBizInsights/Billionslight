/**
 * Minimal Google Drive v3 client for the studio (scope: drive.file only).
 *
 * - OAuth 2.0 refresh token → short-lived access token (never logged).
 * - Folders are found by name under a parent and created only if missing.
 * - Resumable uploads (8 MiB chunks) that resume after a dropped chunk.
 * - Limited retries (429 / 5xx / network) with exponential backoff.
 * - Versioned, de-duplicated uploads: a file whose SHA-256 is already in the
 *   folder is not uploaded again; otherwise the next free _vNN is used.
 *   Existing files are NEVER updated, overwritten or deleted.
 * `fetchImpl` and `sleep` are injectable so tests run against a fake Drive.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import { nextVersion, withVersion } from "./naming";

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const FOLDER_MIME = "application/vnd.google-apps.folder";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
export const CHUNK = 8 * 1024 * 1024; // multiple of 256 KiB
const FILE_FIELDS = "id,name,mimeType,size,md5Checksum,appProperties,webViewLink,createdTime,parents";

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  md5Checksum?: string;
  appProperties?: Record<string, string>;
  webViewLink?: string;
  createdTime?: string;
  parents?: string[];
}

export interface DriveCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export interface DriveOptions {
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxAttempts?: number;
  log?: (msg: string) => void;
  chunkSize?: number;
}

export class DriveError extends Error {
  constructor(message: string, readonly status?: number, readonly retryable = false) {
    super(message);
  }
}

export const sha256File = (file: string) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
export const md5File = (file: string) => crypto.createHash("md5").update(fs.readFileSync(file)).digest("hex");
const q = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

export class Drive {
  private token: { value: string; expires: number } | null = null;
  private readonly fetch: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly maxAttempts: number;
  private readonly log: (m: string) => void;
  readonly chunkSize: number;
  /** Requests made, for reports. */
  requests = 0;
  retries = 0;

  constructor(private readonly creds: DriveCredentials, opts: DriveOptions = {}) {
    this.fetch = opts.fetchImpl ?? fetch;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.maxAttempts = opts.maxAttempts ?? 5;
    this.log = opts.log ?? (() => {});
    this.chunkSize = opts.chunkSize ?? CHUNK;
  }

  static fromEnv(env: Record<string, string | undefined>, opts?: DriveOptions): Drive {
    const missing = ["GDRIVE_CLIENT_ID", "GDRIVE_CLIENT_SECRET", "GDRIVE_REFRESH_TOKEN"].filter((k) => !env[k]);
    if (missing.length) throw new DriveError(`Google Drive is not configured: missing ${missing.join(", ")} (GitHub Actions secrets)`);
    return new Drive({ clientId: env.GDRIVE_CLIENT_ID!, clientSecret: env.GDRIVE_CLIENT_SECRET!, refreshToken: env.GDRIVE_REFRESH_TOKEN! }, opts);
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expires > Date.now() + 60_000) return this.token.value;
    const body = new URLSearchParams({ client_id: this.creds.clientId, client_secret: this.creds.clientSecret, refresh_token: this.creds.refreshToken, grant_type: "refresh_token" });
    const res = await this.withRetry("token", () => this.fetch(TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body }));
    const j = (await res.json()) as { access_token?: string; expires_in?: number; scope?: string; error?: string; error_description?: string };
    if (!res.ok || !j.access_token) {
      // error codes only; the response never contains our secrets
      throw new DriveError(`Google OAuth refused the refresh token (${j.error ?? res.status}${j.error_description ? `: ${j.error_description}` : ""}). Re-authorize (docs/google-drive-integration.md).`, res.status);
    }
    if (j.scope && !j.scope.split(" ").includes(DRIVE_SCOPE)) this.log(`⚠ token scope is "${j.scope}" (expected drive.file only)`);
    this.token = { value: j.access_token, expires: Date.now() + (j.expires_in ?? 3600) * 1000 };
    return j.access_token;
  }

  /** Grants the token actually carries (to prove we hold drive.file only). */
  async tokenScopes(): Promise<string[]> {
    const t = await this.accessToken();
    const res = await this.fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(t)}`);
    const j = (await res.json()) as { scope?: string };
    return (j.scope ?? "").split(" ").filter(Boolean);
  }

  private async withRetry(what: string, call: () => Promise<Response>, okStatuses: number[] = []): Promise<Response> {
    let last: unknown;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        this.requests++;
        const res = await call();
        if ((res.status === 429 || res.status >= 500) && !okStatuses.includes(res.status)) {
          last = new DriveError(`${what}: HTTP ${res.status}`, res.status, true);
        } else return res;
      } catch (e) {
        last = e instanceof DriveError && !e.retryable ? e : new DriveError(`${what}: ${e instanceof Error ? e.message : String(e)}`, undefined, true);
        if (e instanceof DriveError && !e.retryable) throw e;
      }
      if (attempt < this.maxAttempts) {
        this.retries++;
        const wait = 1000 * 2 ** (attempt - 1);
        this.log(`  retry ${attempt}/${this.maxAttempts - 1} for ${what} in ${wait / 1000}s (${last instanceof Error ? last.message : last})`);
        await this.sleep(wait);
      }
    }
    throw last;
  }

  private async api(method: string, url: string, body?: unknown, what = method + " " + url.replace(API, "")): Promise<any> {
    const res = await this.withRetry(what, async () =>
      this.fetch(url, { method, headers: { authorization: `Bearer ${await this.accessToken()}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }),
    );
    if (!res.ok) throw new DriveError(`${what}: HTTP ${res.status} ${await safeText(res)}`, res.status);
    return res.status === 204 ? null : res.json();
  }

  async get(id: string): Promise<DriveFile & { capabilities?: Record<string, boolean> }> {
    return this.api("GET", `${API}/files/${encodeURIComponent(id)}?fields=${FILE_FIELDS},capabilities(canAddChildren,canEdit,canListChildren)`, undefined, "get file");
  }

  async list(query: string): Promise<DriveFile[]> {
    const out: DriveFile[] = [];
    let page: string | undefined;
    do {
      const url = `${API}/files?q=${encodeURIComponent(query)}&fields=nextPageToken,files(${FILE_FIELDS})&pageSize=200&orderBy=createdTime${page ? `&pageToken=${page}` : ""}`;
      const j = await this.api("GET", url, undefined, "list files");
      out.push(...(j.files ?? []));
      page = j.nextPageToken;
    } while (page);
    return out;
  }

  children(parentId: string, extra = ""): Promise<DriveFile[]> {
    return this.list(`${q(parentId)} in parents and trashed = false${extra ? ` and ${extra}` : ""}`);
  }

  /** Find a sub-folder by name; create it only when missing. */
  async ensureFolder(parentId: string, name: string, created?: string[]): Promise<DriveFile> {
    const found = await this.children(parentId, `name = ${q(name)} and mimeType = ${q(FOLDER_MIME)}`);
    if (found.length > 1) this.log(`⚠ ${found.length} folders named "${name}"; using the oldest`);
    if (found[0]) return found[0];
    const f = await this.api("POST", `${API}/files?fields=${FILE_FIELDS}`, { name, mimeType: FOLDER_MIME, parents: [parentId] }, `create folder ${name}`);
    created?.push(name);
    return f;
  }

  async ensurePath(rootId: string, parts: string[], created?: string[]): Promise<DriveFile> {
    let cur: DriveFile = { id: rootId, name: "(root)", mimeType: FOLDER_MIME };
    for (const p of parts) cur = await this.ensureFolder(cur.id, p, created);
    return cur;
  }

  /** A Drive shortcut (no second copy, no extra storage). */
  async createShortcut(parentId: string, targetId: string, name: string): Promise<DriveFile> {
    return this.api("POST", `${API}/files?fields=${FILE_FIELDS}`, { name, mimeType: "application/vnd.google-apps.shortcut", parents: [parentId], shortcutDetails: { targetId } }, "create shortcut");
  }

  async permissions(id: string): Promise<{ type: string; role: string; emailAddress?: string; deleted?: boolean }[]> {
    const j = await this.api("GET", `${API}/files/${encodeURIComponent(id)}/permissions?fields=permissions(type,role,emailAddress,deleted)`, undefined, "list permissions");
    return j.permissions ?? [];
  }

  /** The authorised account's e-mail (used only in memory, never logged). */
  async userEmail(): Promise<string | null> {
    try {
      const j = await this.api("GET", `${API}/about?fields=user(emailAddress)`, undefined, "about user");
      return j.user?.emailAddress ?? null;
    } catch {
      return null;
    }
  }

  /** Like ensurePath, but returns every folder of the chain (root first). */
  async ensurePathChain(rootId: string, parts: string[], created?: string[]): Promise<DriveFile[]> {
    const chain: DriveFile[] = [await this.get(rootId)];
    for (const p of parts) chain.push(await this.ensureFolder(chain[chain.length - 1]!.id, p, created));
    return chain;
  }

  async storageQuota(): Promise<{ limit?: string; usage?: string; usageInDrive?: string } | null> {
    try {
      const j = await this.api("GET", `${API}/about?fields=storageQuota`, undefined, "about");
      return j.storageQuota ?? null;
    } catch {
      return null;
    }
  }

  async download(id: string, dest: string): Promise<number> {
    const res = await this.withRetry("download", async () => this.fetch(`${API}/files/${encodeURIComponent(id)}?alt=media`, { headers: { authorization: `Bearer ${await this.accessToken()}` } }));
    if (!res.ok) throw new DriveError(`download: HTTP ${res.status}`, res.status);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(dest, buf);
    return buf.length;
  }

  /**
   * Resumable upload. A failed chunk is resumed from the byte Drive confirms
   * (status query), not restarted, up to maxAttempts per chunk.
   */
  async uploadResumable(file: string, meta: { name: string; parents: string[]; mimeType: string; appProperties?: Record<string, string> }): Promise<DriveFile> {
    const total = fs.statSync(file).size;
    const start = await this.withRetry("start upload", async () =>
      this.fetch(`${UPLOAD}/files?uploadType=resumable&fields=${FILE_FIELDS}`, {
        method: "POST",
        headers: { authorization: `Bearer ${await this.accessToken()}`, "content-type": "application/json; charset=UTF-8", "x-upload-content-type": meta.mimeType, "x-upload-content-length": String(total) },
        body: JSON.stringify(meta),
      }),
    );
    if (!start.ok) throw new DriveError(`start upload ${meta.name}: HTTP ${start.status} ${await safeText(start)}`, start.status);
    const session = start.headers.get("location");
    if (!session) throw new DriveError("start upload: no session URL");
    const fd = fs.openSync(file, "r");
    try {
      let offset = 0;
      let failures = 0;
      for (;;) {
        const end = Math.min(offset + this.chunkSize, total) - 1;
        const len = Math.max(0, end - offset + 1);
        const buf = Buffer.alloc(len);
        if (len) fs.readSync(fd, buf, 0, len, offset);
        let res: Response | null = null;
        try {
          this.requests++;
          res = await this.fetch(session, { method: "PUT", headers: { "content-length": String(len), "content-range": total === 0 ? "bytes */0" : `bytes ${offset}-${end}/${total}` }, body: buf });
        } catch (e) {
          res = null;
          this.log(`  chunk at ${offset} failed: ${e instanceof Error ? e.message : e}`);
        }
        if (res && (res.status === 200 || res.status === 201)) return (await res.json()) as DriveFile;
        if (res && res.status === 308) {
          offset = rangeEnd(res.headers.get("range"));
          failures = 0;
          continue;
        }
        if (res && res.status < 500 && res.status !== 429 && res.status !== 408) throw new DriveError(`upload ${meta.name}: HTTP ${res.status} ${await safeText(res)}`, res.status);
        if (++failures >= this.maxAttempts) throw new DriveError(`upload ${meta.name}: gave up after ${failures} failed attempts`, res?.status, true);
        this.retries++;
        await this.sleep(1000 * 2 ** (failures - 1));
        // ask Drive how much it has, then resume from there
        const st = await this.fetch(session, { method: "PUT", headers: { "content-length": "0", "content-range": `bytes */${total}` } }).catch(() => null);
        if (st && (st.status === 200 || st.status === 201)) return (await st.json()) as DriveFile;
        if (st && st.status === 308) offset = rangeEnd(st.headers.get("range"));
        this.log(`  resuming ${meta.name} at byte ${offset}/${total}`);
      }
    } finally {
      fs.closeSync(fd);
    }
  }
}

const rangeEnd = (range: string | null) => (range ? Number(/bytes=0-(\d+)/.exec(range)?.[1] ?? -1) + 1 : 0);
async function safeText(res: Response) {
  try {
    return (await res.text()).slice(0, 300);
  } catch {
    return "";
  }
}

export interface UploadItem {
  file: string;
  /** Extension incl. dot, e.g. ".mp4", ".th.srt". */
  ext: string;
  /** Text between version and extension, e.g. "_-14LUFS". */
  suffix?: string;
  mimeType: string;
  kind: string;
}

export interface UploadResult {
  name: string;
  id: string;
  link?: string;
  sizeBytes: number;
  sha256: string;
  deduplicated: boolean;
  verified: boolean;
  seconds: number;
}

/**
 * Upload a group of files that share one version number (video + subtitles +
 * loudness copy + thumbnail). If the main file (first item) is already in the
 * folder (same SHA-256), its version is reused and nothing is duplicated.
 */
export async function uploadVersionedGroup(drive: Drive, folderId: string, base: string, items: UploadItem[], extraProps: Record<string, string> = {}): Promise<{ version: number; results: UploadResult[] }> {
  const existing = await drive.children(folderId);
  const shas = items.map((it) => sha256File(it.file));
  const prior = existing.find((f) => f.appProperties?.bl_sha256 === shas[0] && f.appProperties?.bl_base === base);
  const version = prior ? Number(prior.appProperties!.bl_version) : nextVersion(base, existing.map((f) => f.name));
  const results: UploadResult[] = [];
  for (const [i, it] of items.entries()) {
    const t0 = Date.now();
    const sha = shas[i]!;
    const name = withVersion(base, version, it.ext, it.suffix ?? "");
    const dup = existing.find((f) => f.appProperties?.bl_sha256 === sha && f.name === name);
    const size = fs.statSync(it.file).size;
    if (dup) {
      results.push({ name, id: dup.id, link: dup.webViewLink, sizeBytes: size, sha256: sha, deduplicated: true, verified: dup.md5Checksum === md5File(it.file), seconds: 0 });
      continue;
    }
    if (existing.some((f) => f.name === name)) throw new DriveError(`refusing to overwrite existing "${name}"`);
    const up = await drive.uploadResumable(it.file, { name, parents: [folderId], mimeType: it.mimeType, appProperties: { bl_sha256: sha, bl_base: base, bl_version: String(version), bl_kind: it.kind, ...extraProps } });
    // verify with a fresh read of the stored file
    const stored = await drive.get(up.id);
    const verified = stored.md5Checksum === md5File(it.file) && Number(stored.size) === size;
    if (!verified) throw new DriveError(`upload of "${name}" did not verify (checksum/size mismatch)`);
    results.push({ name, id: stored.id, link: stored.webViewLink, sizeBytes: size, sha256: sha, deduplicated: false, verified, seconds: +((Date.now() - t0) / 1000).toFixed(1) });
  }
  return { version, results };
}

/** Upload one un-versioned asset by content (voice cache files, logo): skip if the same SHA-256 exists. */
export async function uploadAssetByContent(drive: Drive, folderId: string, file: string, name: string, mimeType: string, kind: string, existing?: DriveFile[]): Promise<UploadResult> {
  const t0 = Date.now();
  const sha = sha256File(file);
  const list = existing ?? (await drive.children(folderId));
  const same = list.find((f) => f.appProperties?.bl_sha256 === sha);
  const size = fs.statSync(file).size;
  if (same) return { name: same.name, id: same.id, link: same.webViewLink, sizeBytes: size, sha256: sha, deduplicated: true, verified: true, seconds: 0 };
  if (list.some((f) => f.name === name)) throw new DriveError(`a different "${name}" already exists; not overwriting`);
  const up = await drive.uploadResumable(file, { name, parents: [folderId], mimeType, appProperties: { bl_sha256: sha, bl_kind: kind } });
  const stored = await drive.get(up.id);
  if (stored.md5Checksum !== md5File(file)) throw new DriveError(`upload of "${name}" did not verify`);
  return { name, id: stored.id, link: stored.webViewLink, sizeBytes: size, sha256: sha, deduplicated: false, verified: true, seconds: +((Date.now() - t0) / 1000).toFixed(1) };
}
