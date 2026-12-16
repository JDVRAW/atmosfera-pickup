import { route } from "@/lib/server/http";
import { repo } from "@/lib/server/repo";
import { currentUser, publicUser } from "@/lib/server/auth";
import { env, isDemo, useStripe } from "@/lib/server/env";
import { storeStatus } from "@/lib/pickup";
import { DEMO_PASSWORD } from "@/lib/server/demo-repo";

export const dynamic = "force-dynamic";

/** Everything the app shell needs in one round trip. */
export const GET = route(async () => {
  const r = repo();
  const [catalog, stores, settings, tiers, rewards, user] = await Promise.all([r.getCatalog(), r.getStores(), r.getSettings(), r.getTiers(), r.getRewards(), currentUser()]);
  return {
    catalog,
    stores: stores.map((s) => ({ ...s, status: storeStatus(s) })),
    settings,
    tiers,
    rewards: rewards.filter((x) => x.active),
    user: user ? publicUser(user) : null,
    integrations: {
      demo: isDemo(),
      demoPassword: isDemo() ? DEMO_PASSWORD : undefined,
      payments: useStripe() ? "stripe" : "sandbox",
      stripePublishableKey: useStripe() ? env.stripePublishable : undefined,
    },
  };
});
