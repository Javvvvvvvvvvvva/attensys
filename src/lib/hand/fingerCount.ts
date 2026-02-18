import type { Point3D } from "./types";
import { LANDMARK } from "./types";

/**
 * Count extended fingers using fingertip vs PIP joint y-position.
 * In normalized coords, y increases downward, so:
 * - Finger extended if tip.y < pip.y (tip is above pip)
 * - Thumb uses x-axis comparison relative to handedness
 */
export function countFingers(
  landmarks: Point3D[],
  handedness: "Left" | "Right"
): number {
  if (landmarks.length < 21) return 0;

  let count = 0;

  // Thumb: compare tip.x vs ip.x
  // For right hand (mirrored): thumb extended if tip.x < ip.x
  // For left hand (mirrored): thumb extended if tip.x > ip.x
  const thumbTip = landmarks[LANDMARK.THUMB_TIP];
  const thumbIp = landmarks[LANDMARK.THUMB_IP];

  if (handedness === "Right") {
    // Webcam is mirrored, so right hand appears on left side
    if (thumbTip.x < thumbIp.x) count++;
  } else {
    if (thumbTip.x > thumbIp.x) count++;
  }

  // Index finger
  if (landmarks[LANDMARK.INDEX_TIP].y < landmarks[LANDMARK.INDEX_PIP].y) {
    count++;
  }

  // Middle finger
  if (landmarks[LANDMARK.MIDDLE_TIP].y < landmarks[LANDMARK.MIDDLE_PIP].y) {
    count++;
  }

  // Ring finger
  if (landmarks[LANDMARK.RING_TIP].y < landmarks[LANDMARK.RING_PIP].y) {
    count++;
  }

  // Pinky finger
  if (landmarks[LANDMARK.PINKY_TIP].y < landmarks[LANDMARK.PINKY_PIP].y) {
    count++;
  }

  return count;
}
