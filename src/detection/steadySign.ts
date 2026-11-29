// A calm view of the detector for the on-screen readout. The classifier can flip between two
// signs from one frame to the next; showing every flip makes the label jump. This keeps a short
// history and reports the sign that was seen for the longest within it. It is display only:
// which sign registers is still the stabiliser's decision.

export interface SteadySignOptions {
  /** How far back the readout looks. A new sign shows once it fills most of this window. */
  windowMs: number;
  /** Frames below this confidence count as no sign, as they do for the stabiliser. */
  threshold: number;
}

export interface SteadyReading<S extends string> {
  sign: S | null;
  /** Mean confidence of the shown sign over the window, so the meter is steady too. */
  confidence: number;
}

interface Sample<S extends string> {
  t: number;
  sign: S | null;
  confidence: number;
}

export class SteadySign<S extends string> {
  private readonly windowMs: number;
  private threshold: number;
  private samples: Sample<S>[] = [];
  private shown: S | null = null;

  constructor(options: SteadySignOptions) {
    this.windowMs = options.windowMs;
    this.threshold = options.threshold;
  }

  setThreshold(threshold: number): void {
    this.threshold = threshold;
  }

  /** Feed one detector frame. `sign` is 'none' when no pose is recognised. */
  observe(t: number, sign: S | 'none', confidence: number): void {
    const seen = sign !== 'none' && confidence >= this.threshold ? sign : null;
    this.samples.push({ t, sign: seen, confidence });
    this.trim(t);
  }

  /** The sign with the most time on screen in the window ending at `now`. */
  read(now: number): SteadyReading<S> {
    this.trim(now);
    const from = now - this.windowMs;
    // If frames stop arriving, the last one must not count for ever.
    const longest = this.windowMs / 2;
    const time = new Map<S | null, number>();
    const weighted = new Map<S | null, number>();
    this.samples.forEach((sample, index) => {
      const next = this.samples[index + 1];
      const start = Math.max(sample.t, from);
      const end = Math.min(next ? next.t : now, sample.t + longest, now);
      const span = end - start;
      if (span <= 0) return;
      time.set(sample.sign, (time.get(sample.sign) ?? 0) + span);
      weighted.set(sample.sign, (weighted.get(sample.sign) ?? 0) + span * sample.confidence);
    });

    // The sign already on screen keeps its place unless another has strictly more time.
    let best: S | null = this.shown;
    let bestTime = time.get(best) ?? 0;
    for (const [sign, total] of time) {
      if (total > bestTime) {
        best = sign;
        bestTime = total;
      }
    }
    if (bestTime <= 0) best = null;
    this.shown = best;
    const confidence = best !== null && bestTime > 0 ? (weighted.get(best) ?? 0) / bestTime : 0;
    return { sign: best, confidence };
  }

  reset(): void {
    this.samples = [];
    this.shown = null;
  }

  /** Drops frames that ended before the window; keeps the one that straddles its start. */
  private trim(now: number): void {
    const from = now - this.windowMs;
    let firstKept = 0;
    while (firstKept + 1 < this.samples.length && (this.samples[firstKept + 1]?.t ?? 0) <= from) {
      firstKept += 1;
    }
    if (firstKept > 0) this.samples.splice(0, firstKept);
  }
}
