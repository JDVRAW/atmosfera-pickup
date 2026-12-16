import { route } from "@/lib/server/http";
import { currentUser, HttpError } from "@/lib/server/auth";
import { repo } from "@/lib/server/repo";

/** ?code=… checks a balance; without it, lists the signed-in user's cards. */
export const GET = route(async (req: Request) => {
  const code = new URL(req.url).searchParams.get("code");
  if (code) {
    const card = await repo().getGiftCard(code);
    if (!card) throw new HttpError(404, "We could not find that gift card", "not_found");
    return { card: { code: card.code, balance: card.balance, initial: card.initial } };
  }
  const user = await currentUser();
  if (!user) return { cards: [] };
  return { cards: (await repo().listGiftCards(user.email)).map(({ code, balance, initial, recipientName, recipientEmail, createdAt }) => ({ code, balance, initial, recipientName, recipientEmail, createdAt })) };
});
