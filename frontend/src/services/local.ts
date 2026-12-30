import type { KV } from "../utils/local";
// Browser preview only. Metro resolves local.native.ts for Android.
export const storage: KV = {
  read: (k) => localStorage.getItem(k),
  write: (k, v) => localStorage.setItem(k, v),
  keys: (p) => Object.keys(localStorage).filter((k) => k.startsWith(p)),
  remove: (p) =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith(p))
      .forEach((k) => localStorage.removeItem(k)),
};
