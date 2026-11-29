/**
 * Security gates for the Drive integration (pure functions; tested without Drive).
 *
 * 1. Scope: the token must carry drive.file ONLY. A broader scope, any extra
 *    scope, or a scope that cannot be verified is a failure.
 * 2. Effective access: private media (cloned narrator voice and renders that
 *    contain it) may only go to a destination whose whole folder chain is
 *    visible to the owner (and explicitly allowed people) only. "Anyone",
 *    domain, group, unknown users, or an unverifiable permission list all
 *    withhold the upload.
 */
export const DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";

export function checkTokenScopes(scopes: string[] | null | undefined): { ok: boolean; reason: string } {
  if (!scopes || scopes.length === 0) return { ok: false, reason: "token scopes could not be verified" };
  const extra = scopes.filter((s) => s !== DRIVE_FILE_SCOPE);
  if (extra.length) return { ok: false, reason: `token carries scope(s) beyond drive.file: ${extra.map((s) => s.replace("https://www.googleapis.com/auth/", "")).join(", ")}` };
  return { ok: true, reason: "drive.file only" };
}

export interface DrivePermission {
  type: string; // user | group | domain | anyone
  role: string;
  emailAddress?: string;
  deleted?: boolean;
}

/** Principals allowed to see private media: Drive owners, the authorised account, and an optional allow-list. */
export function evaluateAccess(perms: DrivePermission[] | null | undefined, allowedEmails: Iterable<string> = []): { ok: boolean; offenders: string[] } {
  if (!perms || perms.length === 0) return { ok: false, offenders: ["permissions could not be read"] };
  const allowed = new Set([...allowedEmails].map((e) => e.trim().toLowerCase()).filter(Boolean));
  const offenders: string[] = [];
  for (const p of perms) {
    if (p.type === "anyone") offenders.push("anyone with the link");
    else if (p.type === "domain") offenders.push("a whole domain");
    else if (p.type === "group") offenders.push(`a group (${p.role})`);
    else if (p.type === "user") {
      if (p.role === "owner") continue;
      const email = p.emailAddress?.toLowerCase();
      if (!email || p.deleted || !allowed.has(email)) offenders.push(`another user (${p.role})`);
    } else offenders.push(`unknown permission type "${p.type}"`);
  }
  return { ok: offenders.length === 0, offenders: [...new Set(offenders)] };
}

/** Combine the checks of every folder in a destination chain (root → … → destination). */
export function evaluateChain(chain: { name: string; perms: DrivePermission[] | null }[], allowedEmails: Iterable<string>): { ok: boolean; reason: string } {
  const allowed = [...allowedEmails];
  const bad = chain.map((f) => ({ f, r: evaluateAccess(f.perms, allowed) })).filter((x) => !x.r.ok);
  if (!bad.length) return { ok: true, reason: "owner-only access on every folder in the destination" };
  return { ok: false, reason: bad.map((b) => `"${b.f.name}": ${b.r.offenders.join(", ")}`).join("; ") };
}
