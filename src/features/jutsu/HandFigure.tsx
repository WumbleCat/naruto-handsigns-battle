import type { HandLandmarks } from '../../detection/types';
import styles from './HandFigure.module.css';
import { handShape, partPath, type HandPart } from './handShapes';

export interface HandFigureProps {
  hands: readonly HandLandmarks[];
  /** Source frame size, for aspect-correct scaling. */
  width: number;
  height: number;
  /** Rendered box size in px. */
  size?: number;
  label: string;
  /** Flip horizontally so the figure matches a mirrored camera preview. */
  mirror?: boolean;
  /** Hide from assistive tech when a parent already names the sign. */
  decorative?: boolean;
  /** Draw without the framed background, for use inside another tile. */
  bare?: boolean;
}

/** Room around the landmarks for finger thickness and the ink outline. */
const PADDING_SHARE = 0.16;

/** One part: an ink stroke with the fill stroke on top, so every part carries its own outline. */
function Part({ part, outline }: { part: HandPart; outline: number }) {
  const d = partPath(part);
  const closed = part.kind === 'palm';
  return (
    <>
      <path
        d={d}
        className={styles.ink}
        data-closed={closed || undefined}
        data-kind={part.kind}
        strokeWidth={part.width + 2 * outline}
      />
      <path
        d={d}
        className={styles.fill}
        data-closed={closed || undefined}
        data-kind={part.kind}
        strokeWidth={part.width}
      />
    </>
  );
}

/**
 * Draws recorded hand landmarks as cartoon hands: outlined fingers and palms in two paper
 * tones, one per hand, so interlocked fingers can be told apart. Fits the hands' bounding box.
 */
export function HandFigure({
  hands,
  width,
  height,
  size = 160,
  label,
  mirror = false,
  decorative = false,
  bare = false,
}: HandFigureProps) {
  const aspect = width / height || 1;
  const projectX = (x: number) => (mirror ? 1 - x : x) * aspect;
  const shapes = hands.flatMap((hand) => {
    const shape = handShape(hand, projectX);
    return shape ? [shape] : [];
  });
  const points = hands.flatMap((hand) => hand.landmarks.map((p) => ({ x: projectX(p.x), y: p.y })));
  if (shapes.length === 0 || points.length === 0) return null;
  const minX = Math.min(...points.map((p) => p.x));
  const maxX = Math.max(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const maxY = Math.max(...points.map((p) => p.y));
  const span = Math.max(maxX - minX, maxY - minY, 1e-6);
  const pad = PADDING_SHARE * span;
  // Centre the square view on the bounding box so a wide pose is not pushed to one side.
  const originX = (minX + maxX) / 2 - span / 2 - pad;
  const originY = (minY + maxY) / 2 - span / 2 - pad;
  const viewBox = `${originX} ${originY} ${span + 2 * pad} ${span + 2 * pad}`;

  return (
    <svg
      className={styles.figure}
      data-bare={bare || undefined}
      viewBox={viewBox}
      width={size}
      height={size}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
    >
      {/* Sleeves first, so one hand's sleeve never covers the other hand's fingers. */}
      {shapes.map((shape, index) => (
        <Part key={index} part={shape.sleeve} outline={shape.outline} />
      ))}
      {shapes.map((shape, index) => (
        <g key={index} data-hand={index % 2 === 0 ? 'a' : 'b'}>
          {shape.parts.map((part, partIndex) => (
            <Part key={partIndex} part={part} outline={shape.outline} />
          ))}
        </g>
      ))}
    </svg>
  );
}
