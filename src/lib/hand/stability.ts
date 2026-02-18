import type { Point3D } from "./types";
import { LANDMARK } from "./types";

const BUFFER_SIZE = 12;

// Fingertip indices
const FINGERTIPS = [
  LANDMARK.THUMB_TIP,
  LANDMARK.INDEX_TIP,
  LANDMARK.MIDDLE_TIP,
  LANDMARK.RING_TIP,
  LANDMARK.PINKY_TIP,
];

interface FrameData {
  positions: Array<{ x: number; y: number }>;
  timestamp: number;
}

// Separate buffers for left and right hand
let rightFrameBuffer: FrameData[] = [];

/**
 * Compute stability score for RIGHT hand (used for shape switching).
 * Returns 0..1 where 1 = stable (low variance).
 */
export function computeStability(landmarks: Point3D[]): number {
  if (landmarks.length < 21) return 0;

  // Extract fingertip positions
  const positions = FINGERTIPS.map((idx) => ({
    x: landmarks[idx].x,
    y: landmarks[idx].y,
  }));

  // Add to buffer
  rightFrameBuffer.push({
    positions,
    timestamp: performance.now(),
  });

  // Keep only last N frames
  if (rightFrameBuffer.length > BUFFER_SIZE) {
    rightFrameBuffer = rightFrameBuffer.slice(-BUFFER_SIZE);
  }

  // Need at least 3 frames for meaningful variance
  if (rightFrameBuffer.length < 3) {
    return 1;
  }

  // Compute variance for each fingertip
  let totalVariance = 0;

  for (let fingerIdx = 0; fingerIdx < 5; fingerIdx++) {
    const xValues = rightFrameBuffer.map((f) => f.positions[fingerIdx].x);
    const yValues = rightFrameBuffer.map((f) => f.positions[fingerIdx].y);

    const xMean = xValues.reduce((a, b) => a + b, 0) / xValues.length;
    const yMean = yValues.reduce((a, b) => a + b, 0) / yValues.length;

    const xVariance =
      xValues.reduce((sum, x) => sum + Math.pow(x - xMean, 2), 0) / xValues.length;
    const yVariance =
      yValues.reduce((sum, y) => sum + Math.pow(y - yMean, 2), 0) / yValues.length;

    totalVariance += xVariance + yVariance;
  }

  const avgVariance = totalVariance / 5;

  // Map variance to stability (0-1)
  const stability = Math.max(0, Math.min(1, 1 - avgVariance * 200));

  return stability;
}

export function resetStability(): void {
  rightFrameBuffer = [];
}
