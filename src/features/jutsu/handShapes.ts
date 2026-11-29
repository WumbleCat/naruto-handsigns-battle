// Turns recorded hand landmarks into the strokes of a cartoon hand: a palm, five fingers and a
// sleeve, ordered back to front so nearer fingers overlap farther ones. Pure geometry; the
// component decides colours.
import type { HandLandmarks } from '../../detection/types';

export interface Point {
  x: number;
  y: number;
}

export type HandPartKind = 'sleeve' | 'palm' | 'finger';

export interface HandPart {
  kind: HandPartKind;
  /** A polyline for fingers and the sleeve, a closed outline for the palm. */
  points: Point[];
  /** Stroke width of the filled shape, in the same units as the points. */
  width: number;
}

export interface HandShape {
  sleeve: HandPart;
  /** Palm and fingers, farthest from the camera first. */
  parts: HandPart[];
  /** Thickness of the ink outline around every part. */
  outline: number;
}

/** MediaPipe landmark indices: thumb, index, middle, ring, little; knuckle to tip. */
const FINGERS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
] as const;
/** Relative thickness of each finger, thumb first. */
const FINGER_WIDTH = [1.08, 1, 1.02, 0.95, 0.84] as const;
const PALM = [0, 1, 5, 9, 13, 17] as const;
const LANDMARK_COUNT = 21;

/** Finger thickness as a share of the hand's size on screen. */
const FINGER_SHARE = 0.19;
const PALM_EDGE_SHARE = 0.9;
const SLEEVE_WIDTH_SHARE = 2.3;
const SLEEVE_LENGTH_SHARE = 0.9;
const OUTLINE_SHARE = 0.15;
/** A hand seen edge-on has a narrow palm; this keeps its fingers from thinning to wires. */
const PALM_WIDTH_BOOST = 1.25;

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * The strokes of one hand. `projectX` maps a normalised landmark x onto the drawing (aspect
 * correction and mirroring). Returns null when the hand does not carry all 21 landmarks.
 */
export function handShape(hand: HandLandmarks, projectX: (x: number) => number): HandShape | null {
  if (hand.landmarks.length < LANDMARK_COUNT) return null;
  const at = hand.landmarks.map((p) => ({ x: projectX(p.x), y: p.y, z: p.z }));
  const point = (index: number) => at[index] ?? { x: 0, y: 0, z: 0 };
  const wrist = point(0);
  const middleKnuckle = point(9);

  const size = Math.max(
    distance(wrist, middleKnuckle),
    distance(point(5), point(17)) * PALM_WIDTH_BOOST,
    distance(wrist, point(5)),
    distance(wrist, point(17)),
    1e-6,
  );
  const fingerWidth = size * FINGER_SHARE;
  const depth = (indices: readonly number[]) =>
    indices.reduce((sum, index) => sum + point(index).z, 0) / indices.length;

  const layered: { part: HandPart; z: number }[] = [
    {
      part: {
        kind: 'palm',
        points: PALM.map((index) => ({ x: point(index).x, y: point(index).y })),
        width: fingerWidth * PALM_EDGE_SHARE,
      },
      z: depth(PALM),
    },
  ];
  FINGERS.forEach((finger, index) => {
    layered.push({
      part: {
        kind: 'finger',
        points: finger.map((joint) => ({ x: point(joint).x, y: point(joint).y })),
        width: fingerWidth * (FINGER_WIDTH[index] ?? 1),
      },
      // Weighted towards the tip, which is the part that crosses over other fingers.
      z: (point(finger[1]).z + point(finger[2]).z + 2 * point(finger[3]).z) / 4,
    });
  });
  // MediaPipe z grows away from the camera, so the largest is drawn first.
  layered.sort((a, b) => b.z - a.z);

  // The sleeve leaves the wrist straight away from the knuckles.
  const dx = wrist.x - middleKnuckle.x;
  const dy = wrist.y - middleKnuckle.y;
  const length = Math.hypot(dx, dy) || 1;
  const reach = size * SLEEVE_LENGTH_SHARE;
  const sleeve: HandPart = {
    kind: 'sleeve',
    points: [
      { x: wrist.x, y: wrist.y },
      { x: wrist.x + (dx / length) * reach, y: wrist.y + (dy / length) * reach },
    ],
    width: fingerWidth * SLEEVE_WIDTH_SHARE,
  };

  return {
    sleeve,
    parts: layered.map((entry) => entry.part),
    outline: fingerWidth * OUTLINE_SHARE,
  };
}

/** SVG path data for a part: an open polyline, or a closed outline for the palm. */
export function partPath(part: HandPart): string {
  const body = part.points.map((p) => `${round(p.x)} ${round(p.y)}`).join('L');
  return `M${body}${part.kind === 'palm' ? 'Z' : ''}`;
}

function round(value: number): number {
  return Math.round(value * 1e4) / 1e4;
}
