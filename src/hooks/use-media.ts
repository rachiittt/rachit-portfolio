"use client";
import { useSyncExternalStore } from "react";

export function useMedia(query: string, server = false): boolean {
  return useSyncExternalStore(
    (notify) => {
      const m = matchMedia(query);
      m.addEventListener("change", notify);
      return () => m.removeEventListener("change", notify);
    },
    () => matchMedia(query).matches,
    () => server,
  );
}
export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");
