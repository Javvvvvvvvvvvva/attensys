"use client";

import { useState, useMemo, useCallback, lazy, Suspense } from "react";
import { useHandTracking } from "@/lib/vision/useHandTracking";
import { countFingers } from "@/lib/hand/fingerCount";
import { computeStability, resetStability } from "@/lib/hand/stability";
import { updateStateMachine, resetStateMachine } from "@/lib/state/shapeStateMachine";
import { updateLeftHandModulation, resetModulation } from "@/lib/hand/modulation";
import { LandmarkOverlay } from "@/components/hand/LandmarkOverlay";
import type { HandFeatures, ShapeType, LeftHandModulation } from "@/lib/hand/types";

const ShapeScene = lazy(() =>
  import("@/components/scene/ShapeScene").then((mod) => ({
    default: mod.ShapeScene,
  }))
);

const SHAPE_NAMES: Record<ShapeType, string> = {
  TETRAHEDRON: "tetrahedron",
  BOX: "cube",
  ICOSPHERE: "icosphere",
  TORUS: "torus",
  CONE: "cone",
  NONE: "none",
};

export default function HandFormPage() {
  const {
    isEnabled,
    isLoading,
    leftHand,
    rightHand,
    fps,
    error,
    start,
    stop,
  } = useHandTracking();

  const [showMethod, setShowMethod] = useState(false);

  // Right hand: shape switching
  const { rightFeatures, shapeState } = useMemo(() => {
    if (!rightHand) {
      const state = updateStateMachine(null);
      return { rightFeatures: null, shapeState: state };
    }

    const fingerCount = countFingers(rightHand.landmarks, rightHand.handedness);
    const stability = computeStability(rightHand.landmarks);

    const feat: HandFeatures = {
      fingerCount,
      confidence: rightHand.confidence,
      stability,
    };

    const state = updateStateMachine(feat);
    return { rightFeatures: feat, shapeState: state };
  }, [rightHand]);

  // Left hand: modulation
  const leftModulation: LeftHandModulation = useMemo(() => {
    return updateLeftHandModulation(leftHand);
  }, [leftHand]);

  const handleToggle = useCallback(async () => {
    if (isEnabled) {
      stop();
      resetStability();
      resetStateMachine();
      resetModulation();
    } else {
      await start();
    }
  }, [isEnabled, start, stop]);

  return (
    <div className="h-screen bg-slate-950 text-slate-300 font-mono flex flex-col overflow-hidden">
      {/* Header */}
      <header className="border-b border-slate-800 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg text-slate-100 tracking-tight">
              HandForm <span className="text-slate-600">v2.1</span>
            </h1>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Dual-hand: shape switching + continuous modulation
            </p>
          </div>
          <button
            onClick={handleToggle}
            disabled={isLoading}
            className={`text-xs px-3 py-1.5 rounded transition-colors ${
              isEnabled
                ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                : isLoading
                ? "bg-slate-800 text-slate-500 cursor-wait"
                : "bg-sky-600/80 text-white hover:bg-sky-600"
            }`}
          >
            {isLoading ? "loading..." : isEnabled ? "stop" : "start"}
          </button>
        </div>
      </header>

      {error && (
        <div className="bg-red-950/30 border-b border-red-900/30 px-6 py-2 flex-shrink-0">
          <p className="text-xs text-red-400">{error}</p>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex min-h-0">
        {/* 3D Viewport */}
        <div className="flex-1 relative">
          <Suspense
            fallback={
              <div className="w-full h-full bg-slate-950 flex items-center justify-center">
                <p className="text-xs text-slate-600">loading scene...</p>
              </div>
            }
          >
            <ShapeScene
              currentShape={shapeState.currentShape}
              spinSpeed={leftModulation.spinSpeed}
            />
          </Suspense>

          {/* Current shape label */}
          <div className="absolute bottom-6 left-6 text-xs text-slate-500">
            shape:{" "}
            <span className="text-sky-400">
              {SHAPE_NAMES[shapeState.currentShape]}
            </span>
            {leftModulation.mode === "SPEED_MOD" && (
              <span className="ml-3 text-slate-400">
                spin: {leftModulation.spinSpeed.toFixed(2)}
              </span>
            )}
          </div>

          {/* Hand previews */}
          {isEnabled && (
            <div className="absolute bottom-6 right-6 flex gap-2">
              {/* Left hand preview */}
              <div className="w-32 h-24 bg-slate-900/70 rounded border border-slate-800 overflow-hidden relative">
                <div
                  className="relative w-full h-full"
                  style={{ transform: "scaleX(-1)" }}
                >
                  <LandmarkOverlay
                    landmarks={leftHand?.landmarks ?? null}
                    width={128}
                    height={96}
                  />
                </div>
                <div className="absolute top-1 left-2 text-[9px] text-slate-500">
                  L {leftHand ? `${(leftHand.confidence * 100).toFixed(0)}%` : "—"}
                </div>
              </div>
              {/* Right hand preview */}
              <div className="w-32 h-24 bg-slate-900/70 rounded border border-slate-800 overflow-hidden relative">
                <div
                  className="relative w-full h-full"
                  style={{ transform: "scaleX(-1)" }}
                >
                  <LandmarkOverlay
                    landmarks={rightHand?.landmarks ?? null}
                    width={128}
                    height={96}
                  />
                </div>
                <div className="absolute top-1 left-2 text-[9px] text-slate-500">
                  R {rightHand ? `${(rightHand.confidence * 100).toFixed(0)}%` : "—"}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Diagnostics Panel */}
        <div className="w-72 border-l border-slate-800 bg-slate-900/30 overflow-y-auto flex-shrink-0">
          <div className="p-5 space-y-5">
            {/* Right Hand - Shape Control */}
            <section>
              <h2 className="text-[10px] uppercase tracking-wider text-slate-600 mb-3">
                Right Hand → Shape
              </h2>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">detected</span>
                  <span className={`text-xs ${rightHand ? "text-sky-400" : "text-slate-600"}`}>
                    {rightHand ? "yes" : "no"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">confidence</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {rightHand ? `${(rightHand.confidence * 100).toFixed(0)}%` : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">fingers</span>
                  <span className="text-xs text-slate-300 tabular-nums">
                    {rightFeatures?.fingerCount ?? "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">stability</span>
                  <span
                    className={`text-xs tabular-nums ${
                      (rightFeatures?.stability ?? 0) >= 0.7
                        ? "text-sky-400"
                        : "text-slate-400"
                    }`}
                  >
                    {rightFeatures ? `${(rightFeatures.stability * 100).toFixed(0)}%` : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">current</span>
                  <span className="text-xs text-sky-400">
                    {SHAPE_NAMES[shapeState.currentShape]}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">candidate</span>
                  <span className="text-xs text-slate-400">
                    {SHAPE_NAMES[shapeState.candidateShape]}
                  </span>
                </div>
              </div>
            </section>

            {/* Left Hand - Modulation */}
            <section>
              <h2 className="text-[10px] uppercase tracking-wider text-slate-600 mb-3">
                Left Hand → Modulation
              </h2>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">detected</span>
                  <span className={`text-xs ${leftModulation.detected ? "text-sky-400" : "text-slate-600"}`}>
                    {leftModulation.detected ? "yes" : "no"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">confidence</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {leftModulation.detected ? `${(leftModulation.confidence * 100).toFixed(0)}%` : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">fingers</span>
                  <span className="text-xs text-slate-300 tabular-nums">
                    {leftModulation.detected ? leftModulation.fingerCount : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">stability</span>
                  <span
                    className={`text-xs tabular-nums ${
                      leftModulation.stability >= 0.7
                        ? "text-sky-400"
                        : "text-slate-400"
                    }`}
                  >
                    {leftModulation.detected ? `${(leftModulation.stability * 100).toFixed(0)}%` : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">mode</span>
                  <span className={`text-xs ${leftModulation.mode === "SPEED_MOD" ? "text-sky-400" : "text-slate-600"}`}>
                    {leftModulation.mode === "SPEED_MOD" ? "speed-mod" : "off"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">palm speed</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {leftModulation.detected ? `${(leftModulation.palmSpeedNorm * 100).toFixed(0)}%` : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">spin speed</span>
                  <span className="text-xs text-slate-300 tabular-nums">
                    {leftModulation.spinSpeed.toFixed(2)} rad/s
                  </span>
                </div>
              </div>
            </section>

            {/* System */}
            <section>
              <h2 className="text-[10px] uppercase tracking-wider text-slate-600 mb-3">
                System
              </h2>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500">fps</span>
                  <span
                    className={`text-xs tabular-nums ${
                      fps >= 30 ? "text-sky-400" : fps > 0 ? "text-amber-400" : "text-slate-600"
                    }`}
                  >
                    {isEnabled ? fps : "—"}
                  </span>
                </div>
              </div>
            </section>

            {/* Gesture Mapping */}
            <section>
              <h2 className="text-[10px] uppercase tracking-wider text-slate-600 mb-3">
                Mapping
              </h2>
              <div className="space-y-1.5 text-[11px]">
                <div className="text-slate-500 mb-2">Right hand → shape:</div>
                <div className="flex justify-between text-slate-500 pl-2">
                  <span>1 finger</span>
                  <span className="text-slate-400">tetrahedron</span>
                </div>
                <div className="flex justify-between text-slate-500 pl-2">
                  <span>2 fingers</span>
                  <span className="text-slate-400">cube</span>
                </div>
                <div className="flex justify-between text-slate-500 pl-2">
                  <span>3 fingers</span>
                  <span className="text-slate-400">icosphere</span>
                </div>
                <div className="flex justify-between text-slate-500 pl-2">
                  <span>4 fingers</span>
                  <span className="text-slate-400">torus</span>
                </div>
                <div className="flex justify-between text-slate-500 pl-2">
                  <span>5 fingers</span>
                  <span className="text-slate-400">cone</span>
                </div>
                <div className="text-slate-500 mt-3 mb-2">Left hand → modulation:</div>
                <div className="flex justify-between text-slate-500 pl-2">
                  <span>1 finger + move</span>
                  <span className="text-slate-400">spin speed</span>
                </div>
              </div>
            </section>

            {/* Method Documentation */}
            <section>
              <button
                onClick={() => setShowMethod(!showMethod)}
                className="text-[10px] uppercase tracking-wider text-slate-600 hover:text-slate-500 transition-colors flex items-center gap-2 w-full"
              >
                <span>Method</span>
                <span className="text-slate-700">{showMethod ? "−" : "+"}</span>
              </button>

              {showMethod && (
                <div className="mt-3 space-y-3 text-[11px] text-slate-500">
                  <div>
                    <h3 className="text-slate-400 mb-1">Dual-Hand Tracking</h3>
                    <p>MediaPipe Hands with maxNumHands=2. Handedness separated by confidence threshold (0.6).</p>
                  </div>
                  <div>
                    <h3 className="text-slate-400 mb-1">Right Hand → Shape</h3>
                    <p>Finger count via tip vs PIP y-position. State machine requires stability ≥0.7, confidence ≥0.6, 300ms hold, 500ms cooldown.</p>
                  </div>
                  <div>
                    <h3 className="text-slate-400 mb-1">Left Hand → Modulation</h3>
                    <p>1-finger gesture enables speed control. Palm velocity computed from wrist+MCP centroid, EMA smoothed (α=0.15), normalized to 0-1.</p>
                  </div>
                  <div>
                    <h3 className="text-slate-400 mb-1">Anti-Jitter</h3>
                    <p>Modulation gated by confidence ≥0.6, stability ≥0.7, finger count stable for 200ms. Spin speed damped (α=0.08).</p>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-900 px-6 py-2 flex-shrink-0">
        <div className="flex items-center justify-between text-[10px] text-slate-700">
          <span>
            L: {leftHand ? "●" : "○"} R: {rightHand ? "●" : "○"} · fps: {fps}
          </span>
          <span>right→shape · left→modulation</span>
        </div>
      </footer>
    </div>
  );
}
