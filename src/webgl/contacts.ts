/**
 * Contact between particles. A uniform grid finds neighbours, so the cost grows
 * with the number of particles and not with its square. Every glyph is treated
 * as a sphere: at a few pixels wide nobody can tell, and it stays cheap.
 */
export class Contacts {
  /** start[c] is the first entry of cell c in `items`; start[c + 1] is one past its last. */
  private start = new Int32Array(1);
  private readonly items: Int32Array;
  private readonly cellOf: Int32Array;

  constructor(count: number) {
    this.items = new Int32Array(count);
    this.cellOf = new Int32Array(count);
  }

  /**
   * Pushes overlapping particles apart and takes out the speed at which they met.
   * `loose[i]` is how free a particle is to move. 0 means it rests in its place in
   * a formation: others go around it, and two resting particles are never compared.
   * Only the square around x, y is searched. Returns the number of contacts.
   */
  solve(pos: Float32Array, vel: Float32Array, radius: Float32Array, loose: Float32Array, count: number, x: number, y: number, reach0: number): number {
    let big = 0;
    for (let i = 0; i < count; i++) if (radius[i] > big && Math.abs(pos[i * 3] - x) < reach0 && Math.abs(pos[i * 3 + 1] - y) < reach0) big = radius[i];
    if (big < 0.3) return 0;
    const cell = Math.max(6, big * 2);
    const w = reach0 * 2, cols = Math.ceil(w / cell) + 2, rows = cols, n = cols * rows;
    if (this.start.length < n + 1) this.start = new Int32Array(n + 1);
    const { start, items, cellOf } = this;
    // Counting sort: count per cell, running total, then place from the back.
    start.fill(0, 0, n + 1);
    for (let i = 0; i < count; i++) {
      const p = i * 3;
      const cx = Math.floor((pos[p] - x + w / 2) / cell) + 1, cy = Math.floor((pos[p + 1] - y + w / 2) / cell) + 1;
      const c = radius[i] < 0.3 || cx < 0 || cy < 0 || cx >= cols || cy >= rows ? -1 : cy * cols + cx;
      cellOf[i] = c;
      if (c >= 0) start[c]++;
    }
    for (let c = 1; c <= n; c++) start[c] += start[c - 1];
    for (let i = count - 1; i >= 0; i--) if (cellOf[i] >= 0) items[--start[cellOf[i]]] = i;

    let hits = 0;
    for (let i = 0; i < count; i++) {
      const c = cellOf[i], li = loose[i];
      if (c < 0 || li <= 0) continue;
      const p = i * 3, ri = radius[i], cx = c % cols, cy = (c - cx) / cols;
      const x0 = Math.max(0, cx - 1), x1 = Math.min(cols - 1, cx + 1), y1 = Math.min(rows - 1, cy + 1);
      for (let gy = Math.max(0, cy - 1); gy <= y1; gy++) {
        // Neighbouring cells in a row are neighbours in memory too.
        const end = start[gy * cols + x1 + 1];
        for (let k = start[gy * cols + x0]; k < end; k++) {
          const j = items[k];
          if (j === i || (loose[j] > 0 && j < i)) continue; // each pair once
          const q = j * 3, reach = ri + radius[j];
          const dx = pos[p] - pos[q];
          if (dx >= reach || dx <= -reach) continue;
          const dy = pos[p + 1] - pos[q + 1], dz = pos[p + 2] - pos[q + 2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= reach * reach || d2 < 1e-6) continue;
          hits++;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d;
          // Bigger and more settled particles give way less.
          const mi = li / (ri * ri), mj = loose[j] / (radius[j] * radius[j]);
          const a = mi / (mi + mj), b = 1 - a, gap = (reach - d) * 0.5;
          pos[p] += nx * gap * a; pos[p + 1] += ny * gap * a; pos[p + 2] += nz * gap * a;
          pos[q] -= nx * gap * b; pos[q + 1] -= ny * gap * b; pos[q + 2] -= nz * gap * b;
          const closing = (vel[p] - vel[q]) * nx + (vel[p + 1] - vel[q + 1]) * ny + (vel[p + 2] - vel[q + 2]) * nz;
          if (closing >= 0) continue;
          const push = -closing * 1.15;
          vel[p] += nx * push * a; vel[p + 1] += ny * push * a; vel[p + 2] += nz * push * a;
          vel[q] -= nx * push * b; vel[q + 1] -= ny * push * b; vel[q + 2] -= nz * push * b;
        }
      }
    }
    return hits;
  }
}
