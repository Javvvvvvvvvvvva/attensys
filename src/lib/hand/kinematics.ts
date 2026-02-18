import type { Point3D } from "./types";
import { LANDMARK } from "./types";

// Tuning parameters
const EMA_ALPHA = 0.15;
const VELOCITY_DIVISOR = 1.2; // For normalization
const MIN_DT = 1 / 120; // Minimum dt to avoid spikes

// State for palm velocity tracking
let lastPalmCenter: Point3D | null = null;
let lastTimestamp = 0;
let smoothedVelocity = 0;

/**
 * Compute palm center from wrist + MCP landmarks
 */
export function computePalmCenter(landmarks: Point3D[]): Point3D {
  if (landmarks.length < 21) {
    return { x: 0.5, y: 0.5, z: 0 };
  }

  const wrist = landmarks[LANDMARK.WRIST];
  const indexMcp = landmarks[LANDMARK.INDEX_MCP];
  const middleMcp = landmarks[LANDMARK.MIDDLE_MCP];
  const ringMcp = landmarks[LANDMARK.RING_MCP];
  const pinkyMcp = landmarks[LANDMARK.PINKY_MCP];

  return {
    x: (wrist.x + indexMcp.x + middleMcp.x + ringMcp.x + pinkyMcp.x) / 5,
    y: (wrist.y + indexMcp.y + middleMcp.y + ringMcp.y + pinkyMcp.y) / 5,
    z: (wrist.z + indexMcp.z + middleMcp.z + ringMcp.z + pinkyMcp.z) / 5,
  };
}

/**
 * Compute distance between two points (2D for screen coords)
 */
function distance2D(a: Point3D, b: Point3D): number {
  return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
}

/**
 * Update palm velocity with EMA smoothing
 * Returns { raw, normalized } velocities
 */
export function updatePalmVelocity(landmarks: Point3D[]): {
  raw: number;
  normalized: number;
} {
  const now = performance.now() / 1000; // Convert to seconds
  const palmCenter = computePalmCenter(landmarks);

  if (lastPalmCenter === null || lastTimestamp === 0) {
    lastPalmCenter = palmCenter;
    lastTimestamp = now;
    return { raw: 0, normalized: 0 };
  }

  const dt = Math.max(now - lastTimestamp, MIN_DT);
  const dist = distance2D(palmCenter, lastPalmCenter);
  const rawVelocity = dist / dt;

  // EMA smoothing: vSmooth = lerp(vSmooth, v, alpha)
  smoothedVelocity = smoothedVelocity + EMA_ALPHA * (rawVelocity - smoothedVelocity);

  // Normalize to 0-1 range
  const normalized = Math.min(Math.max(smoothedVelocity / VELOCITY_DIVISOR, 0), 1);

  lastPalmCenter = palmCenter;
  lastTimestamp = now;

  return {
    raw: smoothedVelocity,
    normalized,
  };
}

/**
 * Reset velocity tracking state
 */
export function resetKinematics(): void {
  lastPalmCenter = null;
  lastTimestamp = 0;
  smoothedVelocity = 0;
}

/**
 * Get current smoothed velocity without updating
 */
export function getCurrentVelocity(): { raw: number; normalized: number } {
  const normalized = Math.min(Math.max(smoothedVelocity / VELOCITY_DIVISOR, 0), 1);
  return { raw: smoothedVelocity, normalized };
}
