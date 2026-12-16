import { body, route } from "@/lib/server/http";
import { currentUser } from "@/lib/server/auth";
import { checkout, type CheckoutInput } from "@/lib/server/orders";

export const POST = route(async (req: Request) => checkout(await body<CheckoutInput>(req), await currentUser()));
