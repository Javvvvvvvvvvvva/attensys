import type { ShapeType, ShapeState, HandFeatures } from "../hand/types";

// Configuration
const STABILITY_THRESHOLD = 0.7;
const CONFIDENCE_THRESHOLD = 0.6;
const COMMIT_DELAY_MS = 300;
const COOLDOWN_MS = 500;

// Map finger count to shape
function fingerCountToShape(count: number): ShapeType {
  switch (count) {
    case 1:
      return "TETRAHEDRON";
    case 2:
      return "BOX";
    case 3:
      return "ICOSPHERE";
    case 4:
      return "TORUS";
    case 5:
      return "CONE";
    default:
      return "NONE";
  }
}

interface StateMachineState {
  currentShape: ShapeType;
  candidateShape: ShapeType;
  candidateStartTime: number;
  lastCommitTime: number;
  isTransitioning: boolean;
}

let state: StateMachineState = {
  currentShape: "NONE",
  candidateShape: "NONE",
  candidateStartTime: 0,
  lastCommitTime: 0,
  isTransitioning: false,
};

let transitionCallback: ((from: ShapeType, to: ShapeType) => void) | null = null;

export function setTransitionCallback(
  callback: (from: ShapeType, to: ShapeType) => void
): void {
  transitionCallback = callback;
}

export function updateStateMachine(features: HandFeatures | null): ShapeState {
  const now = performance.now();

  // No hand detected
  if (!features) {
    state.candidateShape = "NONE";
    state.candidateStartTime = 0;
    return {
      currentShape: state.currentShape,
      candidateShape: "NONE",
      timeInCandidateMs: 0,
      isTransitioning: state.isTransitioning,
    };
  }

  const { fingerCount, confidence, stability } = features;
  const targetShape = fingerCountToShape(fingerCount);

  // Check if in cooldown
  const inCooldown = now - state.lastCommitTime < COOLDOWN_MS;

  // Update candidate
  if (targetShape !== state.candidateShape) {
    state.candidateShape = targetShape;
    state.candidateStartTime = now;
  }

  const timeInCandidate = now - state.candidateStartTime;

  // Check if we should commit the shape change
  const shouldCommit =
    !inCooldown &&
    targetShape !== state.currentShape &&
    targetShape !== "NONE" &&
    stability >= STABILITY_THRESHOLD &&
    confidence >= CONFIDENCE_THRESHOLD &&
    timeInCandidate >= COMMIT_DELAY_MS;

  if (shouldCommit) {
    const oldShape = state.currentShape;
    state.currentShape = targetShape;
    state.lastCommitTime = now;
    state.isTransitioning = true;

    // Trigger transition callback
    if (transitionCallback) {
      transitionCallback(oldShape, targetShape);
    }

    // Reset transitioning flag after animation duration
    setTimeout(() => {
      state.isTransitioning = false;
    }, 250);
  }

  return {
    currentShape: state.currentShape,
    candidateShape: state.candidateShape,
    timeInCandidateMs: Math.round(timeInCandidate),
    isTransitioning: state.isTransitioning,
  };
}

export function resetStateMachine(): void {
  state = {
    currentShape: "NONE",
    candidateShape: "NONE",
    candidateStartTime: 0,
    lastCommitTime: 0,
    isTransitioning: false,
  };
}

export function getCurrentState(): ShapeState {
  return {
    currentShape: state.currentShape,
    candidateShape: state.candidateShape,
    timeInCandidateMs: Math.round(performance.now() - state.candidateStartTime),
    isTransitioning: state.isTransitioning,
  };
}
