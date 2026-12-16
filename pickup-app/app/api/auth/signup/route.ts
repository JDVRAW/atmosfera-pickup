import { randomInt } from "node:crypto";
import { body, route } from "@/lib/server/http";
import { HttpError, newId, publicUser, startSession } from "@/lib/server/auth";
import { hashPassword } from "@/lib/server/demo-repo";
import { repo } from "@/lib/server/repo";
import type { StoredUser } from "@/lib/types";

export const POST = route(async (req: Request) => {
  const b = await body<{ name: string; email: string; password: string; birthday?: string }>(req);
  const name = String(b.name ?? "").trim().slice(0, 80);
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 120);
  const password = String(b.password ?? "");
  if (name.length < 2) throw new HttpError(400, "Enter your name", "name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "Enter a valid email", "email");
  if (password.length < 8) throw new HttpError(400, "Use at least 8 characters", "password");
  if (await repo().getUserByEmail(email)) throw new HttpError(409, "An account with this email already exists", "exists");
  const user: StoredUser = {
    id: newId("usr"), name, email, role: "customer", points: 0, lifetimePoints: 0,
    memberNumber: `ATM ${randomInt(1000, 9999)} ${randomInt(1000, 9999)}`,
    birthday: /^\d{4}-\d{2}-\d{2}$/.test(String(b.birthday)) ? b.birthday : undefined,
    createdAt: new Date().toISOString(), passwordHash: hashPassword(password),
  };
  await repo().createUser(user);
  await startSession(user);
  return { user: publicUser(user) };
});
