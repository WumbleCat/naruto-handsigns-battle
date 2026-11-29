import { describe, expect, it } from 'vitest';
import { SteadySign } from './steadySign';

type Sign = 'tiger' | 'boar' | 'ram';

function make() {
  return new SteadySign<Sign>({ windowMs: 600, threshold: 0.7 });
}

/** Feeds frames every 30 ms from `from` for `ms`, cycling through `signs`. */
function feed(
  steady: SteadySign<Sign>,
  from: number,
  ms: number,
  signs: (Sign | 'none')[],
  confidence = 0.9,
): number {
  let t = from;
  let index = 0;
  while (t < from + ms) {
    steady.observe(t, signs[index % signs.length] ?? 'none', confidence);
    index += 1;
    t += 30;
  }
  return t;
}

describe('SteadySign', () => {
  it('shows nothing before any frame', () => {
    expect(make().read(0)).toEqual({ sign: null, confidence: 0 });
  });

  it('shows a sign that is held', () => {
    const steady = make();
    const now = feed(steady, 0, 600, ['tiger']);
    expect(steady.read(now).sign).toBe('tiger');
  });

  it('keeps the sign with the most time when another flickers in', () => {
    const steady = make();
    // Two frames of tiger for every one of boar.
    let now = feed(steady, 0, 600, ['tiger', 'tiger', 'boar']);
    const shown: (Sign | null)[] = [];
    for (let step = 0; step < 30; step += 1) {
      now = feed(steady, now, 30, [step % 3 === 2 ? 'boar' : 'tiger']);
      shown.push(steady.read(now).sign);
    }
    expect(new Set(shown)).toEqual(new Set(['tiger']));
  });

  it('does not flip on an even split', () => {
    const steady = make();
    let now = feed(steady, 0, 600, ['tiger']);
    steady.read(now);
    const shown = new Set<Sign | null>();
    for (let step = 0; step < 40; step += 1) {
      now = feed(steady, now, 30, [step % 2 === 0 ? 'boar' : 'tiger']);
      shown.add(steady.read(now).sign);
    }
    expect(shown).toEqual(new Set(['tiger']));
  });

  it('switches once a new sign has most of the window', () => {
    const steady = make();
    let now = feed(steady, 0, 600, ['tiger']);
    now = feed(steady, now, 240, ['ram']);
    expect(steady.read(now).sign).toBe('tiger');
    now = feed(steady, now, 150, ['ram']);
    expect(steady.read(now).sign).toBe('ram');
  });

  it('clears when the hands drop', () => {
    const steady = make();
    let now = feed(steady, 0, 600, ['tiger']);
    now = feed(steady, now, 400, ['none']);
    expect(steady.read(now).sign).toBeNull();
  });

  it('counts frames below the threshold as no sign', () => {
    const steady = make();
    const now = feed(steady, 0, 600, ['tiger'], 0.5);
    expect(steady.read(now).sign).toBeNull();
  });

  it('reports the mean confidence of the shown sign', () => {
    const steady = make();
    steady.observe(0, 'tiger', 0.8);
    steady.observe(300, 'tiger', 1);
    expect(steady.read(600).confidence).toBeCloseTo(0.9);
  });

  it('lets the last frame fade when frames stop arriving', () => {
    const steady = make();
    const now = feed(steady, 0, 600, ['tiger']);
    expect(steady.read(now + 5000).sign).toBeNull();
  });

  it('forgets everything on reset', () => {
    const steady = make();
    const now = feed(steady, 0, 600, ['tiger']);
    steady.reset();
    expect(steady.read(now).sign).toBeNull();
  });
});
