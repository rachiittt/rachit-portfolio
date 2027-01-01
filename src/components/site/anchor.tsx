"use client";
import { useEffect } from "react";
import type { FormationName } from "@/webgl/formations";
import { surface } from "@/surface/store";

/** Marks where a particle formation should assemble. Its size and position are plain CSS. */
export function Anchor({ formation, className = "", trigger, avoid }: { formation: FormationName; className?: string; trigger?: string; avoid?: boolean }) {
  // The engine keeps a list of anchors; tell it when one comes or goes.
  useEffect(() => {
    surface.refresh();
    return () => surface.refresh();
  }, []);
  return <div className={`anchor ${className}`} data-formation={formation} data-trigger={trigger} data-avoid={avoid || undefined} aria-hidden="true" />;
}
