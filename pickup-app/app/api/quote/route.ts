import { body, route } from "@/lib/server/http";
import { currentUser } from "@/lib/server/auth";
import { quote, type QuoteInput } from "@/lib/server/orders";

export const POST = route(async (req: Request) => quote(await body<QuoteInput>(req), await currentUser()));
