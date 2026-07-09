import { useRef, useCallback } from "react";
import React from "react";
import usePDFPan from "./PDFPan";
import { Button } from "@/components/ui/button";
import { ZoomIn, ZoomOut, RotateCcw } from "lucide-react";

interface PDFZoomProps {
  currentZoom: number;
  minZoom: number;
  maxZoom: number;
  initialScale: number;
  viewport: any;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onZoomChange: (zoom: number, shouldRender?: boolean) => void;
  disabled?: boolean;
}

export default function PDFZoom({
  currentZoom,
  minZoom,
  maxZoom,
  initialScale,
  //   viewport,
  //   containerRef,
  onZoomChange,
  disabled = false,
  panHandler,
}: PDFZoomProps & { panHandler: ReturnType<typeof usePDFPan> }) {
  const renderTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isWheelZoomingRef = useRef(false);

  // Debounced render function - only triggers actual PDF re-render after zoom stabilizes
  const scheduleRender = useCallback(
    (zoom: number) => {
      if (renderTimeoutRef.current) {
        clearTimeout(renderTimeoutRef.current);
      }

      renderTimeoutRef.current = setTimeout(() => {
        onZoomChange(zoom, true); // shouldRender = true
        isWheelZoomingRef.current = false;
      }, 150); // Wait 150ms after last zoom change before re-rendering
    },
    [onZoomChange],
  );

  function handleZoomIn() {
    if (disabled) return;
    const newZoom = Math.min(currentZoom * 1.2, maxZoom);
    onZoomChange(newZoom, true); // Button clicks render immediately
  }

  function handleZoomOut() {
    if (disabled) return;
    const newZoom = Math.max(currentZoom / 1.2, minZoom);
    onZoomChange(newZoom, true); // Button clicks render immediately
  }

  function handleZoomReset() {
    if (disabled) return;
    panHandler.handleResetPan();
    onZoomChange(initialScale, true); // Reset renders immediately
  }

  // function handleZoomToFit() {
  // 	if (disabled || !containerRef.current || !viewport) return;
  // 	const container = containerRef.current.parentElement;
  // 	if (container) {
  // 		const containerWidth = container.clientWidth - 32;
  // 		const containerHeight = container.clientHeight - 100;
  // 		const pdfAspectRatio = viewport.width / viewport.height;
  // 		const containerAspectRatio = containerWidth / containerHeight;
  // 		let newZoom;
  // 		if (pdfAspectRatio > containerAspectRatio) {
  // 			newZoom = (containerWidth / viewport.width) * currentZoom;
  // 		} else {
  // 			newZoom = (containerHeight / viewport.height) * currentZoom;
  // 		}
  // 		const clampedZoom = Math.max(Math.min(newZoom, maxZoom), minZoom);
  // 		onZoomChange(clampedZoom, true); // Fit renders immediately
  // 	}
  // }

  function handleWheel(e: React.WheelEvent) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();

      const zoomDelta = e.deltaY > 0 ? 0.97 : 1.03; // Smaller steps for smoother zoom
      const newZoom = Math.max(
        Math.min(currentZoom * zoomDelta, maxZoom),
        minZoom,
      );

      // Update zoom immediately for CSS transform (no render)
      isWheelZoomingRef.current = true;
      onZoomChange(newZoom, false); // shouldRender = false

      // Schedule actual render after zoom stabilizes
      scheduleRender(newZoom);
    }
  }

  return {
    zoomControls: (
      <div className="flex items-center gap-2">
        {/* Zoom label */}
        <span className="mr-2 text-sm font-medium text-neutral-600 dark:text-neutral-300">
          Zoom
        </span>
        {/* Zoom buttons group */}
        <div className="flex items-center overflow-hidden rounded-lg border border-neutral-700 bg-neutral-800/60 shadow-inner">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-none transition-colors hover:bg-neutral-500 dark:hover:bg-neutral-700"
            onClick={handleZoomOut}
            disabled={disabled || currentZoom <= minZoom}
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="w-[60px] px-3 text-center text-sm font-semibold text-neutral-800 select-none dark:text-neutral-200">
            {Math.round(currentZoom * 100)}%
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-none transition-colors hover:bg-neutral-500 dark:hover:bg-neutral-700"
            onClick={handleZoomIn}
            disabled={disabled || currentZoom >= maxZoom}
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
        </div>
        {/* Reset and Fit buttons */}
        <div className="ml-2 flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-lg transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-700"
            onClick={handleZoomReset}
            disabled={disabled}
            title="Reset Zoom"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
          {/* use whenever resizable is needed */}
          {/* <Button
						variant="ghost"
						size="icon"
						className="rounded-lg transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-700"
						onClick={handleZoomToFit}
						disabled={disabled}
						title="Fit to Screen"
					>
						<Maximize2 className="h-4 w-4" />
					</Button> */}
        </div>
      </div>
    ),
    handleWheel,
    isWheelZooming: isWheelZoomingRef.current,
  };
}
