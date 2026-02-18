"use client";

import { useRef, useCallback, useState, useEffect } from "react";
import type { HandLandmarks, Point3D, DualHandData } from "../hand/types";

const HANDEDNESS_CONFIDENCE_THRESHOLD = 0.6;

interface HandTrackingState {
  isEnabled: boolean;
  isLoading: boolean;
  leftHand: HandLandmarks | null;
  rightHand: HandLandmarks | null;
  fps: number;
  error: string | null;
}

interface MediaPipeResults {
  multiHandLandmarks?: Array<Array<{ x: number; y: number; z: number }>>;
  multiHandedness?: Array<{ label: string; score: number }>;
}

export function useHandTracking() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const handsRef = useRef<unknown>(null);
  const frameCountRef = useRef(0);
  const lastFpsTimeRef = useRef(performance.now());
  const animationFrameRef = useRef<number | null>(null);

  const [state, setState] = useState<HandTrackingState>({
    isEnabled: false,
    isLoading: false,
    leftHand: null,
    rightHand: null,
    fps: 0,
    error: null,
  });

  const onResults = useCallback((results: MediaPipeResults) => {
    frameCountRef.current++;
    const now = performance.now();

    if (now - lastFpsTimeRef.current >= 1000) {
      setState((prev) => ({ ...prev, fps: frameCountRef.current }));
      frameCountRef.current = 0;
      lastFpsTimeRef.current = now;
    }

    let leftHand: HandLandmarks | null = null;
    let rightHand: HandLandmarks | null = null;

    if (results.multiHandLandmarks && results.multiHandedness) {
      for (let i = 0; i < results.multiHandLandmarks.length; i++) {
        const rawLandmarks = results.multiHandLandmarks[i];
        const handedness = results.multiHandedness[i];

        if (!handedness || handedness.score < HANDEDNESS_CONFIDENCE_THRESHOLD) {
          continue;
        }

        const landmarks: Point3D[] = rawLandmarks.map((lm) => ({
          x: lm.x,
          y: lm.y,
          z: lm.z,
        }));

        const handData: HandLandmarks = {
          landmarks,
          handedness: handedness.label as "Left" | "Right",
          confidence: handedness.score,
        };

        // Note: MediaPipe returns mirrored labels for front camera
        // "Left" in MediaPipe = user's right hand (appears on left side of screen)
        // "Right" in MediaPipe = user's left hand (appears on right side of screen)
        if (handedness.label === "Right") {
          leftHand = handData;
        } else {
          rightHand = handData;
        }
      }
    }

    setState((prev) => ({
      ...prev,
      leftHand,
      rightHand,
    }));
  }, []);

  const processFrame = useCallback(() => {
    if (!handsRef.current || !videoRef.current) return;

    const hands = handsRef.current as {
      send: (input: { image: HTMLVideoElement }) => Promise<void>;
    };

    hands.send({ image: videoRef.current }).catch(() => {});
    animationFrameRef.current = requestAnimationFrame(processFrame);
  }, []);

  const start = useCallback(async () => {
    try {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user",
          frameRate: { ideal: 30 },
        },
      });

      const video = document.createElement("video");
      video.srcObject = stream;
      video.playsInline = true;
      video.muted = true;

      await new Promise<void>((resolve) => {
        video.onloadedmetadata = () => {
          video.play().then(() => resolve());
        };
      });

      videoRef.current = video;

      const { Hands } = await import("@mediapipe/hands");

      const hands = new Hands({
        locateFile: (file: string) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      hands.setOptions({
        maxNumHands: 2, // Enable dual-hand tracking
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.5,
      });

      hands.onResults(onResults);
      await hands.initialize();

      handsRef.current = hands;
      setState((prev) => ({ ...prev, isEnabled: true, isLoading: false }));
      animationFrameRef.current = requestAnimationFrame(processFrame);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to start tracking";
      setState((prev) => ({ ...prev, error: msg, isLoading: false }));
    }
  }, [onResults, processFrame]);

  const stop = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (videoRef.current) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream?.getTracks().forEach((track) => track.stop());
      videoRef.current = null;
    }

    if (handsRef.current) {
      (handsRef.current as { close: () => void }).close();
      handsRef.current = null;
    }

    setState((prev) => ({
      ...prev,
      isEnabled: false,
      leftHand: null,
      rightHand: null,
      fps: 0,
    }));
  }, []);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  const dualHandData: DualHandData = {
    leftHand: state.leftHand,
    rightHand: state.rightHand,
  };

  return {
    isEnabled: state.isEnabled,
    isLoading: state.isLoading,
    leftHand: state.leftHand,
    rightHand: state.rightHand,
    dualHandData,
    fps: state.fps,
    error: state.error,
    start,
    stop,
    videoRef,
  };
}
