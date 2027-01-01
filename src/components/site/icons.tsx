const base = { viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 1.6, "aria-hidden": true } as const;
export const Arrow = ({ up = false }: { up?: boolean }) => (
  <svg {...base} width="0.9em" height="0.9em" className={`arrow ${up ? "arrow-up" : ""}`}>
    {up ? <path d="M5 15 15 5M6.5 5H15v8.5" /> : <path d="M3 10h14M11 4l6 6-6 6" />}
  </svg>
);
export const SearchIcon = () => <svg {...base}><circle cx="9" cy="9" r="5.5" /><path d="m13 13 4 4" /></svg>;
export const CloseIcon = () => <svg {...base}><path d="m4 4 12 12M16 4 4 16" /></svg>;
