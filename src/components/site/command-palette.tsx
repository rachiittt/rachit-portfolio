"use client";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { site } from "@/content/site";
import { searchCommands, type Command } from "./commands";
import { useGo } from "./navigation";

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");
  const go = useGo();
  const list = useId();
  const results = useMemo(() => searchCommands(query), [query]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const closed = () => { setQuery(""); setIndex(0); setNote(""); onClose(); };

  const run = async (c: Command | undefined) => {
    if (!c) return;
    if (c.action === "email") {
      try { await navigator.clipboard.writeText(site.email); setNote("Email copied"); } catch { setNote(site.email); }
      return;
    }
    dialog.current?.close();
    if (c.href?.startsWith("http") || c.href?.endsWith(".pdf")) window.open(c.href, "_blank", "noopener");
    else if (c.href) go(c.href);
  };

  const onKey = (e: KeyboardEvent) => {
    const move = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (move && results.length) {
      e.preventDefault();
      const next = (index + move + results.length) % results.length;
      setIndex(next);
      document.getElementById(`${list}-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      void run(results[index]);
    }
  };

  return (
    <dialog ref={dialog} className="palette" aria-label="Search the site" onClose={closed} onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
      <input
        role="combobox" aria-expanded="true" aria-controls={list} aria-activedescendant={results.length ? `${list}-${index}` : undefined}
        aria-label="Search projects, sections and actions" placeholder="Search projects, sections, actions" autoComplete="off" spellCheck={false}
        value={query} onChange={(e) => { setQuery(e.target.value); setIndex(0); setNote(""); }} onKeyDown={onKey}
      />
      <div id={list} role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto py-2">
        {results.map((c, i) => (
          <div key={c.id} id={`${list}-${i}`} role="option" aria-selected={i === index} tabIndex={-1} onPointerMove={() => setIndex(i)} onClick={() => void run(c)}>
            <span>{c.label}</span>
            <span className="muted small">{c.id === "email" && note ? note : c.hint}</span>
          </div>
        ))}
      </div>
      {!results.length && <p className="muted px-5 pb-5">Nothing matches “{query}”. Try a technology, such as Postgres.</p>}
      <p className="sr-only" role="status">{note || `${results.length} results`}</p>
    </dialog>
  );
}
