import { body, route } from "@/lib/server/http";
import { currentUser, HttpError, publicUser } from "@/lib/server/auth";
import { repo } from "@/lib/server/repo";

export const PATCH = route(async (req: Request) => {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Sign in required");
  const b = await body<{ name?: string; birthday?: string }>(req);
  const patch: { name?: string; birthday?: string } = {};
  if (typeof b.name === "string" && b.name.trim().length >= 2) patch.name = b.name.trim().slice(0, 80);
  if (typeof b.birthday === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.birthday)) patch.birthday = b.birthday;
  const next = await repo().updateUser(user.id, patch);
  return { user: publicUser(next!) };
});
