export interface Tier { name: "high" | "medium" | "low"; particles: number; dpr: number }

export const TIERS: Record<Tier["name"], Tier> = {
  high: { name: "high", particles: 5200, dpr: 1.75 },
  medium: { name: "medium", particles: 3400, dpr: 1.5 },
  low: { name: "low", particles: 1800, dpr: 1.25 },
};

export function pickTier(env: { width: number; cores?: number; memory?: number; coarse: boolean }): Tier {
  const { width, cores = 4, memory = 8, coarse } = env;
  if (cores <= 2 || memory <= 2) return TIERS.low;
  if (width < 640) return coarse && cores < 6 ? TIERS.low : { ...TIERS.low, particles: 2400, dpr: 1.5 };
  if (coarse || cores <= 4 || memory <= 4) return TIERS.medium;
  return TIERS.high;
}

/**
 * Steps quality down when frames are consistently late. If even the lowest level
 * does not help, quality was never the problem (a phone in low-power mode runs
 * at 30 fps whatever we draw), so full quality comes back and stays.
 * Otherwise it never steps up: a scene that keeps changing looks worse than a soft one.
 */
export class Governor {
  private samples: number[] = [];
  private before = 0;
  private settled = false;
  level = 0;
  /** Resolution goes first because it is the least visible loss; then density. */
  static readonly LEVELS = [
    { dpr: 1, share: 1 }, { dpr: 0.8, share: 1 }, { dpr: 0.7, share: 0.75 }, { dpr: 0.6, share: 0.5 },
  ];
  /** Below about 50 fps, on any display. */
  static readonly LATE = 20;

  /** Takes the time since the last frame. Returns true when the level changed. */
  sample(ms: number): boolean {
    if (this.settled || ms > 250) return false; // over 250 is a background tab waking up
    this.samples.push(ms);
    if (this.samples.length < 50) return false;
    const median = this.samples.sort((a, b) => a - b)[25];
    this.samples = [];
    if (median <= Governor.LATE) return false;
    if (this.level === 0) this.before = median;
    if (this.level < Governor.LEVELS.length - 1) {
      this.level++;
      return true;
    }
    this.settled = true;
    if (median < this.before * 0.93) return false;
    this.level = 0;
    return true;
  }

  get current() {
    return Governor.LEVELS[this.level];
  }
}
