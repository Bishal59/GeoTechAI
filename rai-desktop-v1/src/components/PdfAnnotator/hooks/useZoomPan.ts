"use client";

import { useState } from "react";
import type { Mode } from "../../../types/types";

export function useZoomPan(
  initialScale: number,
  minZoom: number,
  maxZoom: number,
) {
  const [currentZoom, setCurrentZoom] = useState(initialScale);
  const [isZooming, setIsZooming] = useState(false);
  const [mode, setMode] = useState<Mode>("select");

  const startZoom = (zoom: number) => {
    const clamped = Math.max(minZoom, Math.min(maxZoom, zoom));
    setCurrentZoom(clamped);
  };

  return { currentZoom, isZooming, setIsZooming, startZoom, mode, setMode };
}
