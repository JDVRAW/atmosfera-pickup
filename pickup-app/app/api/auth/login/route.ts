import { body, route } from "@/lib/server/http";
import { HttpError, publicUser, startSession, verifyPassword } from "@/lib/server/auth";
import { repo } from "@/lib/server/repo";

export const POST = route(async (req: Request) => {
  const { email, password } = await body<{ email: string; password: string }>(req);
  const user = await repo().getUserByEmail(String(email ?? "").trim());
  if (!user || !verifyPassword(String(password ?? ""), user.passwordHash)) throw new HttpError(401, "Email or password is incorrect", "credentials");
  await startSession(user);
  return { user: publicUser(user) };
});
