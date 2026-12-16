import type { Role } from "./types";

/** What each staff role may do in the management dashboard. */
export const PERMISSIONS = {
  "orders.view": ["barista", "manager", "owner"],
  "orders.advance": ["barista", "manager", "owner"],
  "products.availability": ["barista", "manager", "owner"],
  "products.edit": ["manager", "owner"],
  "inventory.edit": ["manager", "owner"],
  "stores.edit": ["manager", "owner"],
  "promotions.edit": ["manager", "owner"],
  "customers.view": ["manager", "owner"],
  "refunds.issue": ["manager", "owner"],
  "rewards.edit": ["owner"],
  "analytics.view": ["owner", "manager"],
  "settings.edit": ["owner"],
  "staff.edit": ["owner"],
} as const satisfies Record<string, Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role | undefined | null, permission: Permission) {
  return !!role && (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export const isStaff = (role?: Role | null) => role === "barista" || role === "manager" || role === "owner";
