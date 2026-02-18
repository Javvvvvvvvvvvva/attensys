import type { HandLandmarks, LeftHandModulation } from "./types";
import { countFingers } from "./fingerCount";
import { updatePalmVelocity, resetKinematics } from "./kinematics";

// Tuning parameters
const CONFIDENCE_THRESHOLD = 0.6;
const STABILITY_THRESHOLD = 0.7;
const FINGER_STABLE_MS = 200;

const BASE_SPIN_SPEED = 0.2; // rad/s
const MAX_SPIN_BOOST = 1.8; // rad/s
const SPIN_DAMPING = 0.08; // EMA for spin speed decay

// State
let lastFingerCount = 0;
let fingerStableStartTime = 0;
let currentSpinSpeed = BASE_SPIN_SPEED;

// Stability buffer for left hand
const LEFT_STABILITY_BUFFER_SIZE = 12;
let leftFingertipHistory: Array<{ x: number; y: number }[]> = [];

const FINGERTIP_INDICES = [4, 8, 12, 16, 20];

function computeLeftStability(landmarks: { x: number; y: number; z: number }[]): number {
  if (landmarks.length < 21) return 0;

  const positions = FINGERTIP_INDICES.map((idx) => ({
    x: landmarks[idx].x,
    y: landmarks[idx].y,
  }));

  leftFingertipHistory.push(positions);

  if (leftFingertipHistory.length > LEFT_STABILITY_BUFFER_SIZE) {
    leftFingertipHistory = leftFingertipHistory.slice(-LEFT_STABILITY_BUFFER_SIZE);
  }

  if (leftFingertipHistory.length < 3) {
    return 1;
  }

  let totalVariance = 0;

  for (let fingerIdx = 0; fingerIdx < 5; fingerIdx++) {
    const xValues = leftFingertipHistory.map((f) => f[fingerIdx].x);
    const yValues = leftFingertipHistory.map((f) => f[fingerIdx].y);

    const xMean = xValues.reduce((a, b) => a + b, 0) / xValues.length;
    const yMean = yValues.reduce((a, b) => a + b, 0) / yValues.length;

    const xVar = xValues.reduce((sum, x) => sum + Math.pow(x - xMean, 2), 0) / xValues.length;
    const yVar = yValues.reduce((sum, y) => sum + Math.pow(y - yMean, 2), 0) / yValues.length;

    totalVariance += xVar + yVar;
  }

  const avgVariance = totalVariance / 5;
  return Math.max(0, Math.min(1, 1 - avgVariance * 200));
}

function isFingerCountStable(fingerCount: number, now: number): boolean {
  if (fingerCount !== lastFingerCount) {
    lastFingerCount = fingerCount;
    fingerStableStartTime = now;
    return false;
  }

  return now - fingerStableStartTime >= FINGER_STABLE_MS;
}

export function updateLeftHandModulation(leftHand: HandLandmarks | null): LeftHandModulation {
  const now = performance.now();

  // No left hand detected
  if (!leftHand || leftHand.confidence < CONFIDENCE_THRESHOLD) {
    // Decay spin speed back to base
    currentSpinSpeed = currentSpinSpeed + SPIN_DAMPING * (BASE_SPIN_SPEED - currentSpinSpeed);

    return {
      detected: false,
      confidence: leftHand?.confidence ?? 0,
      fingerCount: 0,
      stability: 0,
      palmSpeedRaw: 0,
      palmSpeedNorm: 0,
      mode: "OFF",
      spinSpeed: currentSpinSpeed,
    };
  }

  const fingerCount = countFingers(leftHand.landmarks, leftHand.handedness);
  const stability = computeLeftStability(leftHand.landmarks);
  const velocity = updatePalmVelocity(leftHand.landmarks);
  const fingerStable = isFingerCountStable(fingerCount, now);

  // Check if modulation should be active
  const shouldModulate =
    fingerCount === 1 &&
    stability >= STABILITY_THRESHOLD &&
    fingerStable;

  if (shouldModulate) {
    // Compute target spin speed based on palm velocity
    const targetSpeed = BASE_SPIN_SPEED + velocity.normalized * MAX_SPIN_BOOST;
    // Smooth transition to target
    currentSpinSpeed = currentSpinSpeed + SPIN_DAMPING * (targetSpeed - currentSpinSpeed);

    return {
      detected: true,
      confidence: leftHand.confidence,
      fingerCount,
      stability,
      palmSpeedRaw: velocity.raw,
      palmSpeedNorm: velocity.normalized,
      mode: "SPEED_MOD",
      spinSpeed: currentSpinSpeed,
    };
  }

  // Not modulating - decay to base
  currentSpinSpeed = currentSpinSpeed + SPIN_DAMPING * (BASE_SPIN_SPEED - currentSpinSpeed);

  return {
    detected: true,
    confidence: leftHand.confidence,
    fingerCount,
    stability,
    palmSpeedRaw: velocity.raw,
    palmSpeedNorm: velocity.normalized,
    mode: "OFF",
    spinSpeed: currentSpinSpeed,
  };
}

export function resetModulation(): void {
  lastFingerCount = 0;
  fingerStableStartTime = 0;
  currentSpinSpeed = BASE_SPIN_SPEED;
  leftFingertipHistory = [];
  resetKinematics();
}

export function getBaseSpinSpeed(): number {
  return BASE_SPIN_SPEED;
}
