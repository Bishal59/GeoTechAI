"use client";

import type React from "react";
import { useRef, useEffect, useState } from "react";
// import type { EllipseAnnot } from "../types/annotations";

export type RectAnnot = {
  id: string;
  page: number;
  type: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
};

export type EllipseAnnot = {
  id: string;
  page: number;
  type: "ellipse";
  x: number;
  y: number;
  w: number;
  h: number;
};

export type InkAnnot = {
  id: string;
  page: number;
  type: "ink";
  path: { x: number; y: number }[];
};
export type Annot = RectAnnot | EllipseAnnot | InkAnnot;

interface PDFEllipseProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  viewport: any;
  mode: "rect" | "ellipse" | "ink" | "text" | "pan";
  annotations: EllipseAnnot[];
  pageNumber: number;
  onAnnotationAdd: (annotation: EllipseAnnot) => void;
  onAnnotationUpdate?: (id: string, update: Partial<EllipseAnnot>) => void;
  selectedAnnotId?: string | null;
  setSelectedAnnotId?: (id: string | null) => void;
  disabled?: boolean;
}

export default function PDFEllipse({
  canvasRef,
  viewport,
  mode,
  annotations,
  pageNumber,
  onAnnotationAdd,
  onAnnotationUpdate,
  selectedAnnotId,
  setSelectedAnnotId,
  disabled = false,
}: PDFEllipseProps) {
  const isDrawingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);

  const [dragging, setDragging] = useState(false);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const [resizing, setResizing] = useState<null | {
    handle: "nw" | "ne" | "sw" | "se";
  }>(null);

  function isPointInEllipseAnnot(x: number, y: number, a: EllipseAnnot) {
    const p1 = pdfToView(a.x, a.y);
    const p2 = pdfToView(a.x + a.w, a.y + a.h);

    // Calculate ellipse center and radii
    const cx = (p1.x + p2.x) / 2;
    const cy = (p1.y + p2.y) / 2;
    const rx = Math.abs(p2.x - p1.x) / 2;
    const ry = Math.abs(p2.y - p1.y) / 2;

    // Check if point is inside ellipse using the ellipse equation
    const dx = x - cx;
    const dy = y - cy;
    return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
  }

  function viewToPdf(x: number, y: number) {
    if (!viewport) return { x: 0, y: 0 };
    const [px, py] = viewport.convertToPdfPoint(x, y);
    return { x: px, y: py };
  }

  function pdfToView(x: number, y: number) {
    if (!viewport) return { x: 0, y: 0 };
    const [vx, vy] = viewport.convertToViewportPoint(x, y);
    return { x: vx, y: vy };
  }

  function redrawEllipses() {
    const canvas = canvasRef.current;
    if (!canvas || !viewport) return;

    const ctx = canvas.getContext("2d")!;

    annotations.forEach((a) => {
      const p1 = pdfToView(a.x, a.y);
      const p2 = pdfToView(a.x + a.w, a.y + a.h);

      const cx = (p1.x + p2.x) / 2;
      const cy = (p1.y + p2.y) / 2;
      const rx = Math.abs(p2.x - p1.x) / 2;
      const ry = Math.abs(p2.y - p1.y) / 2;

      // Draw ellipse
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(0, 255, 255, 0.25)";
      ctx.fill();
      ctx.strokeStyle = "rgba(0, 255, 255, 1)";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (selectedAnnotId === a.id) {
        // Draw drag handle (small circle with icon)
        const handleRadius = 10;
        const handleOffset = 8;
        const handleX = p1.x - handleOffset;
        const handleY = p1.y - handleOffset;

        // Draw circle
        ctx.save();
        ctx.beginPath();
        ctx.arc(handleX, handleY, handleRadius, 0, 2 * Math.PI);
        ctx.fillStyle = "#007bff";
        ctx.globalAlpha = 0.9;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Draw "move" icon (arrows)
        ctx.save();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(handleX - 4, handleY);
        ctx.lineTo(handleX + 4, handleY);
        ctx.moveTo(handleX, handleY - 4);
        ctx.lineTo(handleX, handleY + 4);
        ctx.stroke();
        ctx.restore();

        // Draw resize handles (corners of bounding box)
        const handleSize = 8;
        const corners = [
          { name: "nw", x: p1.x, y: p1.y },
          { name: "ne", x: p2.x, y: p1.y },
          { name: "sw", x: p1.x, y: p2.y },
          { name: "se", x: p2.x, y: p2.y },
        ];
        corners.forEach((corner) => {
          ctx.save();
          ctx.beginPath();
          ctx.rect(
            corner.x - handleSize / 2,
            corner.y - handleSize / 2,
            handleSize,
            handleSize
          );
          ctx.fillStyle = "#fff";
          ctx.strokeStyle = "#007bff";
          ctx.lineWidth = 2;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // Draw selection box
        ctx.save();
        ctx.strokeStyle = "#007bff";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 2]);
        ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
        ctx.setLineDash([]);
        ctx.restore();
      }
    });
  }

  function isPointInHandle(x: number, y: number, ellipse: EllipseAnnot) {
    const p1 = pdfToView(ellipse.x, ellipse.y);
    const handleRadius = 10;
    const handleOffset = 8;
    const handleX = p1.x - handleOffset;
    const handleY = p1.y - handleOffset;
    return Math.sqrt((x - handleX) ** 2 + (y - handleY) ** 2) <= handleRadius;
  }

  function getHandleUnderPoint(x: number, y: number, ellipse: EllipseAnnot) {
    const p1 = pdfToView(ellipse.x, ellipse.y);
    const p2 = pdfToView(ellipse.x + ellipse.w, ellipse.y + ellipse.h);
    const handleSize = 8;
    const handles = [
      { name: "nw", x: p1.x, y: p1.y },
      { name: "ne", x: p2.x, y: p1.y },
      { name: "sw", x: p1.x, y: p2.y },
      { name: "se", x: p2.x, y: p2.y },
    ];
    return handles.find(
      (h) =>
        x >= h.x - handleSize / 2 &&
        x <= h.x + handleSize / 2 &&
        y >= h.y - handleSize / 2 &&
        y <= h.y + handleSize / 2
    )?.name as "nw" | "ne" | "sw" | "se" | undefined;
  }

  useEffect(() => {
    redrawEllipses();
  }, [annotations, viewport]);

  function onMouseDown(e: React.MouseEvent) {
    if (disabled || mode !== "ellipse") return;

    const canvas = canvasRef.current!;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;

    // Check if clicking on resize handle of selected ellipse
    const selectedEllipse = annotations.find((a) => a.id === selectedAnnotId);

    if (selectedEllipse) {
      const handle = getHandleUnderPoint(x, y, selectedEllipse);
      if (handle) {
        setResizing({ handle });
        return;
      }
      if (isPointInHandle(x, y, selectedEllipse)) {
        // Start dragging from handle
        const p1 = pdfToView(selectedEllipse.x, selectedEllipse.y);
        dragOffset.current = { dx: x - p1.x, dy: y - p1.y };
        setDragging(true);
        return;
      }
    }

    // Check if clicking on any ellipse
    const found = annotations.find((a) => isPointInEllipseAnnot(x, y, a));

    if (found && isPointInHandle(x, y, found)) {
      // Start dragging from handle
      const p1 = pdfToView(found.x, found.y);
      dragOffset.current = { dx: x - p1.x, dy: y - p1.y };
      setDragging(true);
      return;
    }

    if (found) {
      setSelectedAnnotId?.(found.id);
      return;
    } else {
      setSelectedAnnotId?.(null);
    }

    isDrawingRef.current = true;
    startPtRef.current = { x, y };
  }

  function onMouseMove(e: React.MouseEvent) {
    if (disabled) return;

    if (!isDrawingRef.current && !dragging && !resizing) return;

    const canvas = canvasRef.current!;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;

    // Resizing selected ellipse
    if (resizing && selectedAnnotId && mode === "ellipse") {
      const annot = annotations.find((a) => a.id === selectedAnnotId);
      if (annot && onAnnotationUpdate) {
        const p1 = pdfToView(annot.x, annot.y);
        const p2 = pdfToView(annot.x + annot.w, annot.y + annot.h);
        let newP1 = { ...p1 };
        let newP2 = { ...p2 };

        switch (resizing.handle) {
          case "nw":
            newP1 = { x, y };
            break;
          case "ne":
            newP1 = { x: p1.x, y };
            newP2 = { x, y: p2.y };
            break;
          case "sw":
            newP1 = { x, y: p1.y };
            newP2 = { x: p2.x, y };
            break;
          case "se":
            newP2 = { x, y };
            break;
        }

        // Convert back to PDF coords
        const pdfP1 = viewToPdf(newP1.x, newP1.y);
        const pdfP2 = viewToPdf(newP2.x, newP2.y);
        const rx = Math.min(pdfP1.x, pdfP2.x);
        const ry = Math.min(pdfP1.y, pdfP2.y);
        const rw = Math.abs(pdfP2.x - pdfP1.x);
        const rh = Math.abs(pdfP2.y - pdfP1.y);

        onAnnotationUpdate(annot.id, { x: rx, y: ry, w: rw, h: rh });
      }
      return;
    }

    // Dragging selected ellipse
    if (dragging && selectedAnnotId && mode === "ellipse") {
      const annot = annotations.find((a) => a.id === selectedAnnotId);
      if (annot && onAnnotationUpdate) {
        const { dx, dy } = dragOffset.current;
        const newViewX = x - dx;
        const newViewY = y - dy;
        const newPdf = viewToPdf(newViewX, newViewY);
        onAnnotationUpdate(annot.id, { x: newPdf.x, y: newPdf.y });
      }
      return;
    }

    if (mode === "ellipse" && startPtRef.current) {
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      redrawEllipses();

      const { x: sx, y: sy } = startPtRef.current;
      const cx = (sx + x) / 2;
      const cy = (sy + y) / 2;
      const rx = Math.abs(x - sx) / 2;
      const ry = Math.abs(y - sy) / 2;

      // Draw preview ellipse
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(0, 255, 255, 0.15)";
      ctx.fill();
      ctx.strokeStyle = "rgba(0, 255, 255, 1)";
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function onMouseUp(e: React.MouseEvent) {
    if (dragging) {
      setDragging(false);
      return;
    }

    if (resizing) {
      setResizing(null);
      return;
    }

    if (!isDrawingRef.current || disabled) return;
    isDrawingRef.current = false;

    const canvas = canvasRef.current!;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;

    if (mode === "ellipse" && startPtRef.current) {
      const { x: sx, y: sy } = startPtRef.current;
      startPtRef.current = null;
      const p1 = viewToPdf(sx, sy);
      const p2 = viewToPdf(x, y);
      const rx = Math.min(p1.x, p2.x);
      const ry = Math.min(p1.y, p2.y);
      const rw = Math.abs(p2.x - p1.x);
      const rh = Math.abs(p2.y - p1.y);

      if (rw > 1 && rh > 1) {
        onAnnotationAdd({
          id: crypto.randomUUID(),
          page: pageNumber,
          type: "ellipse",
          x: rx,
          y: ry,
          w: rw,
          h: rh,
        });
      }
    }
  }

  function onMouseLeave() {
    isDrawingRef.current = false;
  }

  return {
    onSelect: (id: string) => setSelectedAnnotId?.(id),
    onMouseDown,
    onMouseMove,
    onMouseUp,
    onMouseLeave,
    redrawEllipses,
  };
}
