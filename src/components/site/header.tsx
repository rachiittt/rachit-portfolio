"use client";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { projectIndex } from "@/content/project-index";
import { sections, site } from "@/content/site";
import { CommandPalette } from "./command-palette";
import { CopyEmail } from "./copy-email";
import { Guard } from "./guard";
import { CloseIcon, SearchIcon } from "./icons";
import { Mark } from "./mark";
import { TransitionLink } from "./navigation";

export function Header() {
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [palette, setPalette] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [section, setSection] = useState("");

  // Knows which section is being read, and steps aside on small screens.
  useEffect(() => {
    let frame = 0;
    let last = scrollY;
    const update = () => {
      frame = 0;
      const el = header.current;
      if (!el) return;
      // Out of the way while reading down, back as soon as you scroll up.
      const top = scrollY < 80;
      if (top || scrollY < last - 4) el.dataset.hidden = "false";
      else if (scrollY > last + 4) el.dataset.hidden = "true";
      last = scrollY;
      // Set only when it changes, so scrolling renders nothing.
      let now = "";
      for (const s of document.querySelectorAll<HTMLElement>("main > section[id]")) if (s.getBoundingClientRect().top <= innerHeight * 0.45) now = s.id;
      setSection(now);
      // Something to stand on while text passes underneath. The full-screen scenes need none.
      el.dataset.solid = String(!top && now !== "work" && now !== "contact");
    };
    const request = () => { frame ||= requestAnimationFrame(update); };
    request();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", request); removeEventListener("resize", request); };
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        menu.current?.close();
        setPalette((v) => !v);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const openMenu = () => { menu.current?.showModal(); setMenuOpen(true); };
  const closeMenu = useCallback(() => menu.current?.close(), []);

  const here = (...ids: string[]) => (pathname === "/" && ids.includes(section) ? "location" : undefined);

  return (
    <>
      <header ref={header} className="site-header">
        <TransitionLink href="/" className="mark-link -m-2 p-2" aria-label="Rachit Singh, home"><Mark /></TransitionLink>
        <nav aria-label="Main" className="flex items-center gap-1">
          <TransitionLink href="/#work" className="nav-link max-sm:hidden" aria-current={here("work")}>Work</TransitionLink>
          <TransitionLink href="/#skills" className="nav-link max-lap:hidden" aria-current={here("skills")}>Skills</TransitionLink>
          <TransitionLink href="/#experience" className="nav-link max-lap:hidden" aria-current={here("experience", "education")}>Experience</TransitionLink>
          <TransitionLink href="/overview" className="nav-link max-sm:hidden" aria-current={pathname === "/overview" ? "page" : undefined}>Overview</TransitionLink>
          {site.resume && <a href={site.resume} download className="nav-link">Résumé</a>}
          <TransitionLink href="/#contact" className="nav-link max-sm:hidden" aria-current={here("contact")}>Contact</TransitionLink>
          <button type="button" className="icon-button max-sm:hidden" onClick={() => setPalette(true)} aria-label="Search" aria-keyshortcuts="Meta+K Control+K"><SearchIcon /></button>
          <button type="button" className="icon-button px-3" onClick={openMenu} aria-haspopup="dialog" aria-expanded={menuOpen}>Menu</button>
        </nav>
      </header>

      <dialog ref={menu} className="menu" aria-label="Menu" onClose={() => setMenuOpen(false)}>
        <div className="menu-inner">
          <div className="flex h-(--header) items-center justify-between">
            <Mark />
            <button type="button" className="icon-button" onClick={closeMenu} aria-label="Close menu"><CloseIcon /></button>
          </div>
          <div className="grid items-center gap-10 py-6 lap:grid-cols-[1.4fr_1fr]">
            <nav aria-label="Sections" className="menu-links">
              {sections.map((s) => <TransitionLink key={s.id} href={`/#${s.id}`} onClick={closeMenu}>{s.label}</TransitionLink>)}
            </nav>
            <nav aria-label="Case studies">
              <h2 className="mb-4 text-[1.1rem] font-normal tracking-normal text-muted">Case studies</h2>
              <ul className="space-y-1 text-[1.25rem] leading-snug">
                {projectIndex.map((p) => <li key={p.slug}><TransitionLink className="inline-block py-1 underline-offset-4 hover:underline" href={`/work/${p.slug}`} onClick={closeMenu}>{p.name}</TransitionLink></li>)}
              </ul>
            </nav>
          </div>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2 border-t border-line pt-5">
            <a className="link" href={site.github} target="_blank" rel="noreferrer">GitHub</a>
            <a className="link" href={site.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
            {site.profiles.map((p) => <a key={p.url} className="link" href={p.url} target="_blank" rel="noreferrer">{p.label}</a>)}
            {site.resume && <a className="link" href={site.resume} download>Résumé</a>}
            <TransitionLink className="link" href="/overview" onClick={closeMenu}>One-page overview</TransitionLink>
            <CopyEmail className="link" />
          </div>
        </div>
      </dialog>
      <Guard><CommandPalette open={palette} onClose={() => setPalette(false)} /></Guard>
    </>
  );
}
