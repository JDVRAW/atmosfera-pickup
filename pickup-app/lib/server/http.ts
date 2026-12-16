import "server-only";
import { NextResponse } from "next/server";
import { HttpError } from "./auth";
import { PricingError } from "../pricing";

/** Wraps a route handler with consistent JSON errors. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response | object>) {
  return async (...args: A) => {
    try {
      const out = await fn(...args);
      return out instanceof Response ? out : NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, code: e.code, ...e.extra }, { status: e.status });
      if (e instanceof PricingError) return NextResponse.json({ error: e.message, code: e.code, lineId: e.lineId }, { status: 409 });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { throw new HttpError(400, "Invalid request"); }
}
