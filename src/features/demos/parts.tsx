"use client";
import { useId, useState, type ReactNode } from "react";

export function Note({ children }: { children: ReactNode }) {
  return <p className="demo-note muted small">{children}</p>;
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void }) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label key={o.id} data-on={o.id === value}>
          <input type="radio" name={name} className="sr-only" checked={o.id === value} onChange={() => onChange(o.id)} />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, format = String }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const id = useId();
  return (
    <div className="slider">
      <div className="flex justify-between gap-4"><label htmlFor={id}>{label}</label><output htmlFor={id} className="tabular-nums">{format(value)}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={format(value)} style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} />
    </div>
  );
}

/** Keeps what is being typed as text, so "" and "-" are allowed on the way to a number. */
export function NumberField({ label, value, onChange, min, max, step = 1, disabled }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; disabled?: boolean;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const read = (text: string) => (/^-?\d+$/.test(text.trim()) ? Number(text) : null);
  return (
    <div className="number-field">
      <label htmlFor={id} className="small muted">{label}</label>
      <input
        id={id} type="text" inputMode={min < 0 ? "text" : "numeric"} role="spinbutton" className="mono" autoComplete="off" disabled={disabled}
        aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} value={draft ?? value}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = read(e.target.value);
          if (v !== null) onChange(Math.min(max, Math.max(min, v)));
        }}
        onBlur={() => {
          const v = draft === null ? null : read(draft);
          if (v !== null) onChange(Math.min(max, Math.max(min, v)));
          setDraft(null);
        }}
        onKeyDown={(e) => {
          const by = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
          if (!by) return;
          e.preventDefault();
          setDraft(null);
          onChange(Math.min(max, Math.max(min, value + by)));
        }}
      />
    </div>
  );
}
