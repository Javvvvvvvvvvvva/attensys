// MediaPipe hand landmark indices
export const LANDMARK = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_DIP: 15,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
} as const;

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface HandLandmarks {
  landmarks: Point3D[];
  handedness: "Left" | "Right";
  confidence: number;
}

export interface HandFeatures {
  fingerCount: number;
  confidence: number;
  stability: number;
}

export interface DualHandData {
  leftHand: HandLandmarks | null;
  rightHand: HandLandmarks | null;
}

export interface LeftHandModulation {
  detected: boolean;
  confidence: number;
  fingerCount: number;
  stability: number;
  palmSpeedRaw: number;
  palmSpeedNorm: number;
  mode: "OFF" | "SPEED_MOD";
  spinSpeed: number;
}

export type ShapeType = "TETRAHEDRON" | "BOX" | "ICOSPHERE" | "TORUS" | "CONE" | "NONE";

export interface ShapeState {
  currentShape: ShapeType;
  candidateShape: ShapeType;
  timeInCandidateMs: number;
  isTransitioning: boolean;
}
