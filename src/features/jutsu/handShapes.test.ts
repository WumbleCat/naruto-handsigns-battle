import { describe, expect, it } from 'vitest';
import type { HandLandmarks } from '../../detection/types';
import { handShape, partPath } from './handShapes';

/** An open hand: wrist at the bottom, fingers pointing up, each finger at its own depth. */
function openHand(fingerDepth: readonly number[] = [0, 0, 0, 0, 0]): HandLandmarks {
  const landmarks = [{ x: 0.5, y: 0.9, z: 0 }];
  for (let finger = 0; finger < 5; finger += 1) {
    for (let joint = 0; joint < 4; joint += 1) {
      landmarks.push({
        x: 0.3 + finger * 0.1,
        y: 0.6 - joint * 0.1,
        z: joint === 0 ? 0 : (fingerDepth[finger] ?? 0),
      });
    }
  }
  return { handedness: 'Right', score: 1, landmarks, worldLandmarks: landmarks };
}

const same = (x: number) => x;

describe('handShape', () => {
  it('builds a palm, five fingers and a sleeve', () => {
    const shape = handShape(openHand(), same);
    expect(shape?.parts.map((part) => part.kind).sort()).toEqual([
      'finger',
      'finger',
      'finger',
      'finger',
      'finger',
      'palm',
    ]);
    expect(shape?.sleeve.kind).toBe('sleeve');
    expect(shape?.outline).toBeGreaterThan(0);
  });

  it('draws farther fingers first so nearer ones overlap them', () => {
    // The index finger is nearest the camera (most negative z), the little finger farthest.
    const shape = handShape(openHand([0, -0.3, -0.1, 0.1, 0.3]), same);
    const fingers = shape?.parts.filter((part) => part.kind === 'finger') ?? [];
    expect(fingers[0]?.points[0]?.x).toBeCloseTo(0.7);
    expect(fingers.at(-1)?.points[0]?.x).toBeCloseTo(0.4);
  });

  it('runs the sleeve from the wrist away from the knuckles', () => {
    const shape = handShape(openHand(), same);
    const [start, end] = shape?.sleeve.points ?? [];
    expect(start).toEqual({ x: 0.5, y: 0.9 });
    expect(end?.y).toBeGreaterThan(0.9);
  });

  it('applies the projection to x only', () => {
    const shape = handShape(openHand(), (x) => 1 - x);
    expect(shape?.sleeve.points[0]).toEqual({ x: 0.5, y: 0.9 });
    const palm = shape?.parts.find((part) => part.kind === 'palm');
    // Landmark 1 (thumb base) was at x = 0.3.
    expect(palm?.points[1]?.x).toBeCloseTo(0.7);
  });

  it('returns nothing for a hand without all its landmarks', () => {
    const hand = openHand();
    expect(handShape({ ...hand, landmarks: hand.landmarks.slice(0, 20) }, same)).toBeNull();
  });
});

describe('partPath', () => {
  it('closes the palm and leaves fingers open', () => {
    const shape = handShape(openHand(), same);
    const palm = shape?.parts.find((part) => part.kind === 'palm');
    const finger = shape?.parts.find((part) => part.kind === 'finger');
    expect(palm && partPath(palm)).toMatch(/^M.*Z$/);
    expect(finger && partPath(finger)).toMatch(/^M[^Z]*$/);
  });
});
