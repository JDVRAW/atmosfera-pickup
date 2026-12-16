import "server-only";

export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  stripeSecret: process.env.STRIPE_SECRET_KEY || "",
  stripePublishable: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  sessionSecret: process.env.SESSION_SECRET || "",
};

export const useSupabase = () => !!(env.supabaseUrl && env.supabaseServiceKey);
export const useStripe = () => !!(env.stripeSecret && env.stripePublishable);

/** Demo accounts and the sandbox payment simulator are only active without production credentials. */
export const isDemo = () => !useSupabase();

export function sessionSecret() {
  if (env.sessionSecret) return env.sessionSecret;
  if (process.env.NODE_ENV === "production" && !isDemo()) throw new Error("SESSION_SECRET is required in production");
  return "atmosfera-demo-secret-not-for-production";
}
