"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useMemo, useRef, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { surface } from "@/surface/store";

type Go = (href: string, media?: HTMLElement | null) => void;
const NavigationContext = createContext<Go>(() => {});
export const useGo = () => use(NavigationContext);

/**
 * Client navigation wrapped in a View Transition. The browser holds a picture of
 * the old page until the new route has rendered, then animates between them.
 */
export function NavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const settle = useRef<(() => void) | null>(null);
  const previous = useRef(pathname);

  useEffect(() => {
    // The new route is in the DOM: let the liquid look at it.
    surface.refresh();
    if (previous.current !== pathname) {
      previous.current = pathname;
      // The clicked link is gone. Without this, Tab would continue from an arbitrary place.
      if (!location.hash) document.getElementById("main")?.focus({ preventScroll: true });
    }
    const id = requestAnimationFrame(() => { settle.current?.(); settle.current = null; });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  const go = useCallback<Go>((href, media) => {
    const url = new URL(href, location.href);
    const plain = !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (plain || url.pathname === location.pathname) return router.push(href);
    // The canvas is showing this picture. The real one takes over for the journey.
    if (media) { media.dataset.leaving = "true"; media.style.viewTransitionName = "shared-media"; }
    const transition = document.startViewTransition(() => new Promise<void>((resolve) => {
      if (media) media.style.viewTransitionName = "";
      const timer = setTimeout(resolve, 1500); // a slow network must not freeze the page
      settle.current = () => { clearTimeout(timer); resolve(); };
      router.push(href);
    }));
    transition.finished.catch(() => {});
    transition.ready.catch(() => {});
  }, [router]);

  return <NavigationContext value={go}>{children}</NavigationContext>;
}

type Props = ComponentProps<typeof Link> & { href: string; /** Element that should travel to the next page. */ mediaId?: string };

export function TransitionLink({ href, mediaId, onClick, ...rest }: Props) {
  const go = useGo();
  const handle = useMemo(() => (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    go(href, mediaId ? document.getElementById(mediaId) : null);
  }, [go, href, mediaId, onClick]);
  return <Link href={href} onClick={handle} {...rest} />;
}
