export type RGB = [number, number, number];

/** CSS minifiers shorten #ffffff to #fff, so both forms have to parse. */
export function hex(v: string): RGB {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim());
  if (!m) return [0.5, 0.5, 0.5];
  const full = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  const n = parseInt(full, 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
