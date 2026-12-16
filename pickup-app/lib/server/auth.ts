import "server-only";
import { cookies } from "next/headers";
import { createHmac, scryptSync, timingSafeEqual, randomBytes } from "node:crypto";
import type { Role, StoredUser, User } from "../types";
import { can, type Permission } from "../permissions";
import { sessionSecret } from "./env";
import { repo } from "./repo";

const COOKIE = "atm_session";
const MAX_AGE = 60 * 60 * 24 * 30;

interface Session { uid: string; role: Role; exp: number }

const sign = (payload: string) => createHmac("sha256", sessionSecret()).update(payload).digest("base64url");

export function encodeSession(s: Session) {
  const payload = Buffer.from(JSON.stringify(s)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeSession(token?: string | null): Session | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session;
    return s.exp > Date.now() / 1000 ? s : null;
  } catch { return null; }
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = scryptSync(password, salt, 32), b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export const publicUser = ({ passwordHash: _p, ...u }: StoredUser): User => u;

export async function startSession(user: StoredUser) {
  const jar = await cookies();
  jar.set(COOKIE, encodeSession({ uid: user.id, role: user.role, exp: Math.floor(Date.now() / 1000) + MAX_AGE }), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in user, re-read from the database so role changes apply immediately. */
export async function currentUser(): Promise<StoredUser | null> {
  const session = decodeSession((await cookies()).get(COOKIE)?.value);
  if (!session) return null;
  return repo().getUser(session.uid);
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string, public extra?: Record<string, unknown>) { super(message); }
}

export async function requirePermission(permission: Permission) {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Sign in required");
  if (!can(user.role, permission)) throw new HttpError(403, "You do not have permission to do that");
  return user;
}

export const newId = (prefix: string) => `${prefix}_${randomBytes(12).toString("base64url")}`;
export const SESSION_COOKIE = COOKIE;
