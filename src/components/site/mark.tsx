/** RS, built from two half-round blocks, a stem and a triangle. Same geometry as the particle monogram. */
export const MARK_PATHS = [
  "M0 0H1.12A.48 .48 0 0 1 1.12 .96H0ZM.74 .37V.59H1.12A.11 .11 0 0 0 1.12 .37Z",
  "M0 1.04H.74V2H0Z",
  "M.82 1.04 1.6 2H.82Z",
  "M3.4 0V.37H2.28A.11 .11 0 0 0 2.28 .59H3.4V.96H2.28A.48 .48 0 0 1 2.28 0Z",
  "M1.8 1.04H2.92A.48 .48 0 0 1 2.92 2H1.8V1.63H2.92A.11 .11 0 0 0 2.92 1.41H1.8Z",
];

export function Mark({ className = "mono-mark" }: { className?: string }) {
  return (
    <svg viewBox="0 0 3.4 2" className={className} fill="currentColor" aria-hidden="true">
      {MARK_PATHS.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
