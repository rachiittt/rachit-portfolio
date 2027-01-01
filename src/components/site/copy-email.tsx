"use client";
import { useEffect, useState } from "react";
import { site } from "@/content/site";

export function CopyEmail({ className = "button" }: { className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2400);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <button type="button" className={className} onClick={copy}>
      <span aria-live="polite">{state === "copied" ? "Email copied" : state === "failed" ? site.email : "Copy email"}</span>
    </button>
  );
}
