"use client";

import type React from "react";
import { useRef, useEffect, useState, useCallback } from "react";
import {
  type EllipseAnnot,
  isPointInEllipseAnnot as isPointInEllipse,
  drawEllipse,
  drawEllipsePreview,
} from "../utils/ellipse";
import {
  type LineAnnot,
  isPointInLineAnnot,
  drawLine,
  drawLinePreview,
} from "../utils/line";
import {
  type ArrowAnnot,
  isPointInArrowAnnot,
  drawArrow,
  drawArrowPreview,
} from "../utils/arrow";
import { drawCallout, isPointInCallout } from "../utils/callout";
import type {
  RectAnnot,
  InkAnnot,
  Annot,
  CalloutAnnot,
} from "../../../types/types";
import { PDFShapesProps } from "../PDFShapesprops";

export default function PDFShapes({
  canvasRef,
  viewport,
  mode,
  annotations,
  pageNumber,
  onAnnotationAdd,
  onAnnotationUpdate,
  onAnnotationDelete,
  selectedAnnotId,
  setSelectedAnnotId,
  disabled = false,
  cropRect,
  onCropRectUpdate,
}: PDFShapesProps) {
  const isDrawingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const inkPathRef = useRef<{ x: number; y: number }[]>([]);
  const currentInkPathRef = useRef<{ x: number; y: number }[]>([]);

  const [dragging, setDragging] = useState(false);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const [resizing, setResizing] = useState<null | {
    handle: "nw" | "ne" | "sw" | "se" | "start" | "end" | "arrow_tip";
  }>(null);

  const [showCalloutInput, setShowCalloutInput] = useState(false);
  const [calloutInputPosition, setCalloutInputPosition] = useState({
    x: 0,
    y: 0,
  });
  const [pendingCalloutPosition, setPendingCalloutPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [editingCalloutId, setEditingCalloutId] = useState<string | null>(null);
  const [calloutInput, setCalloutInput] = useState("");
  const calloutInputRef = useRef<HTMLInputElement | null>(null);

  const resizingRef = useRef(resizing);
  const draggingRef = useRef(dragging);
  const selectedAnnotIdRef = useRef(selectedAnnotId);

  useEffect(() => {
    resizingRef.current = resizing;
    draggingRef.current = dragging;
    selectedAnnotIdRef.current = selectedAnnotId;
  }, [resizing, dragging, selectedAnnotId]);

  function isPointInRectAnnot(x: number, y: number, a: RectAnnot) {
    const p1 = pdfToView(a.x, a.y);
    const p2 = pdfToView(a.x + a.w, a.y + a.h);
    return (
      x >= Math.min(p1.x, p2.x) &&
      x <= Math.max(p1.x, p2.x) &&
      y >= Math.min(p1.y, p2.y) &&
      y <= Math.max(p1.y, p2.y)
    );
  }

  function isPointInEllipseAnnot(x: number, y: number, a: EllipseAnnot) {
    return isPointInEllipse(x, y, a, pdfToView);
  }

  function isPointInLine(x: number, y: number, a: LineAnnot) {
    return isPointInLineAnnot(x, y, a, pdfToView);
  }

  function isPointInArrow(x: number, y: number, a: ArrowAnnot) {
    return isPointInArrowAnnot(x, y, a, pdfToView);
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

  const redrawShapes = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !viewport) return;

    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    annotations.forEach((a) => {
      const isSelected = selectedAnnotId === a.id;

      if (a.type === "rect") {
        const p1 = pdfToView(a.x, a.y);
        const p2 = pdfToView(a.x + a.w, a.y + a.h);

        ctx.save();

        // Add highlighting for selected annotation
        if (isSelected) {
          ctx.shadowColor = "#3b82f6";
          ctx.shadowBlur = 15;
          ctx.lineWidth = (a.style?.stroke_width || 2) + 2;
        } else {
          ctx.shadowBlur = 0;
          ctx.lineWidth = a.style?.stroke_width || 2;
        }
        // Draw filled rectangle
        ctx.fillStyle =
          a.style?.fill_color ? a.style.fill_color : "rgba(0, 123, 255, 0.1)";
        ctx.strokeStyle =
          isSelected ? "#3b82f6"
          : a.style?.stroke_color ? a.style.stroke_color
          : "#007bff";

        ctx.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
        ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);

        ctx.restore();

        if (isSelected) {
          drawSelectionHandles(ctx, p1, p2);
        }

        // Draw text_anchor below the rectangle if it exists
        if (a.text_anchor) {
          ctx.save();
          ctx.fillStyle = a.style?.stroke_color || "#007bff";
          ctx.font = "bold 11px Arial";

          const rectWidth = Math.abs(p2.x - p1.x);

          const centerX = (p1.x + p2.x) / 2;
          const textY = Math.max(p1.y, p2.y) + 12; // Minimal spacing
          const maxWidth = rectWidth - 6;

          // Wrap text if needed
          const words = a.text_anchor.split(" ");
          let line = "";
          let lineY = textY;

          for (const word of words) {
            const testLine = line + word + " ";
            const metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && line !== "") {
              const textX = centerX - ctx.measureText(line).width / 2;
              ctx.fillText(line, textX, lineY);
              line = word + " ";
              lineY += 14;
            } else {
              line = testLine;
            }
          }
          const finalMetrics = ctx.measureText(line);
          const textX = centerX - finalMetrics.width / 2;
          ctx.fillText(line, textX, lineY);

          ctx.restore();
        }
      } else if (a.type === "ellipse") {
        ctx.save();

        // Add highlighting for selected ellipse
        if (isSelected) {
          ctx.shadowColor = "#3b82f6";
          ctx.shadowBlur = 15;
        }

        drawEllipse(ctx, a, pdfToView, isSelected);
        ctx.restore();

        // Draw text_anchor below the ellipse if it exists
        if (a.text_anchor) {
          const p1 = pdfToView(a.x, a.y);
          const p2 = pdfToView(a.x + a.w, a.y + a.h);
          ctx.save();
          ctx.fillStyle = a.style?.stroke_color || "#007bff";
          ctx.font = "bold 11px Arial";

          const centerX = (p1.x + p2.x) / 2;
          const textY = Math.max(p1.y, p2.y) + 10;
          const maxWidth = Math.abs(p2.x - p1.x) * 2;

          const words = a.text_anchor.split(" ");
          let line = "";
          let lineY = textY;

          for (const word of words) {
            const testLine = line + word + " ";
            const metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && line !== "") {
              const textX = centerX - ctx.measureText(line).width / 2;
              ctx.fillText(line, textX, lineY);
              line = word + " ";
              lineY += 14;
            } else {
              line = testLine;
            }
          }
          const finalMetrics = ctx.measureText(line);
          const textX = centerX - finalMetrics.width / 2;
          ctx.fillText(line, textX, lineY);

          ctx.restore();
        }
      } else if (a.type === "line") {
        ctx.save();

        // Add highlighting for selected line
        if (isSelected) {
          ctx.shadowColor = "#3b82f6";
          ctx.shadowBlur = 15;
        }

        drawLine(ctx, a, pdfToView, isSelected);
        ctx.restore();

        // Draw text_anchor below the line if it exists
        if (a.text_anchor) {
          const p1 = pdfToView(a.x1, a.y1);
          const p2 = pdfToView(a.x2, a.y2);
          const centerX = (p1.x + p2.x) / 2;
          const textY = Math.max(p1.y, p2.y) + 10; // Minimal spacing

          ctx.save();
          ctx.fillStyle = a.style?.stroke_color || "#007bff";
          ctx.font = "bold 11px Arial";
          const textMetrics = ctx.measureText(a.text_anchor);
          const textX = centerX - textMetrics.width / 2;
          ctx.fillText(a.text_anchor, textX, textY);
          ctx.restore();
        }
      } else if (a.type === "arrow") {
        ctx.save();

        // Add highlighting for selected arrow
        if (isSelected) {
          ctx.shadowColor = "#3b82f6";
          ctx.shadowBlur = 15;
        }

        drawArrow(ctx, a, pdfToView, isSelected);
        ctx.restore();

        // Draw text_anchor below the arrow if it exists
        if (a.text_anchor) {
          const p1 = pdfToView(a.x1, a.y1);
          const p2 = pdfToView(a.x2, a.y2);
          const centerX = (p1.x + p2.x) / 2;
          const textY = Math.max(p1.y, p2.y) + 10;

          ctx.save();
          ctx.fillStyle = a.style?.stroke_color || "#007bff";
          ctx.font = "bold 11px Arial";
          const textMetrics = ctx.measureText(a.text_anchor);
          const textX = centerX - textMetrics.width / 2;
          ctx.fillText(a.text_anchor, textX, textY);
          ctx.restore();
        }
      } else if (a.type === "ink") {
        const pts = a.path.map((pt) => pdfToView(pt.x, pt.y));
        if (pts.length < 2) return;

        ctx.save();

        // Add highlighting for selected ink
        if (isSelected) {
          ctx.shadowColor = "#3b82f6";
          ctx.shadowBlur = 15;
          ctx.lineWidth = (a.style?.stroke_width || 2) + 2;
          ctx.strokeStyle = "#3b82f6";
        } else {
          ctx.shadowBlur = 0;
          ctx.lineWidth = a.style?.stroke_width || 2;
          ctx.strokeStyle =
            a.style?.stroke_color ? a.style.stroke_color : "#007bff";
        }

        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();

        ctx.restore();

        // Draw text_anchor below the ink path if it exists
        if (a.text_anchor) {
          const maxY = Math.max(...pts.map((p) => p.y));
          const minX = Math.min(...pts.map((p) => p.x));
          const maxX = Math.max(...pts.map((p) => p.x));
          const centerX = (minX + maxX) / 2;

          ctx.save();
          ctx.fillStyle = a.style?.stroke_color || "#007bff";
          ctx.font = "bold 11px Arial";
          const textMetrics = ctx.measureText(a.text_anchor);
          const textX = centerX - textMetrics.width / 2;
          ctx.fillText(a.text_anchor, textX, maxY + 10);
          ctx.restore();
        }
      } else if (a.type === "callout") {
        drawCallout(ctx, a as CalloutAnnot, pdfToView, isSelected);
      }
    });

    // Draw crop rectangle
    if (cropRect) {
      const p1 = pdfToView(cropRect.x, cropRect.y);
      const p2 = pdfToView(cropRect.x + cropRect.w, cropRect.y + cropRect.h);

      ctx.save();
      ctx.strokeStyle = "#ff0000";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
      ctx.setLineDash([]);

      // Draw crop handles
      drawSelectionHandles(ctx, p1, p2);
      ctx.restore();
    }

    // Draw current ink path while drawing
    if (
      isDrawingRef.current &&
      mode === "ink" &&
      currentInkPathRef.current.length > 0
    ) {
      const pts = currentInkPathRef.current.map((pt) => pdfToView(pt.x, pt.y));
      if (pts.length > 1) {
        ctx.strokeStyle = "rgba(0, 123, 255, 0.7)";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();
      }
    }
  }, [annotations, viewport, selectedAnnotId, mode, canvasRef, cropRect]);

  function drawSelectionHandles(
    ctx: CanvasRenderingContext2D,
    p1: { x: number; y: number },
    p2: { x: number; y: number },
  ) {
    const handleRadius = 6;
    const handleOffset = 8;
    const handleX = p1.x - handleOffset;
    const handleY = p1.y - handleOffset;

    // Draw drag handle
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

    // Draw "move" icon
    ctx.save();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(handleX - 3, handleY);
    ctx.lineTo(handleX + 3, handleY);
    ctx.moveTo(handleX, handleY - 3);
    ctx.lineTo(handleX, handleY + 3);
    ctx.stroke();
    ctx.restore();

    // Draw resize handles
    const handleSize = 6;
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
        handleSize,
      );
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#007bff";
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Draw selection outline
    ctx.save();
    ctx.strokeStyle = "#007bff";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 2]);
    ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
    ctx.setLineDash([]);
    ctx.restore();
  }

  useEffect(() => {
    redrawShapes();
  }, [annotations, viewport, redrawShapes, cropRect]);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (disabled || mode === "pan" || mode === "text") return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;

      // 1. Check for Crop Rectangle Resize Handles (always available)
      if (cropRect && mode === "crop") {
        const p1 = pdfToView(cropRect.x, cropRect.y);
        const p2 = pdfToView(cropRect.x + cropRect.w, cropRect.y + cropRect.h);
        const handleSize = 8;
        const handles = [
          { name: "nw", x: p1.x, y: p1.y },
          { name: "ne", x: p2.x, y: p1.y },
          { name: "sw", x: p1.x, y: p2.y },
          { name: "se", x: p2.x, y: p2.y },
        ];
        const handle = handles.find(
          (h) =>
            x >= h.x - handleSize / 2 &&
            x <= h.x + handleSize / 2 &&
            y >= h.y - handleSize / 2 &&
            y <= h.y + handleSize / 2,
        );
        if (handle) {
          setResizing({ handle: handle.name as "nw" | "ne" | "sw" | "se" });
          return;
        }
      }

      // 2. Check for Resize Handles on SELECTED shape

      // 2. Check for Body Hit on Crop Rectangle
      // Search in reverse order to find the top-most element
      let found: Annot | undefined;
      for (let i = annotations.length - 1; i >= 0; i--) {
        const a = annotations[i];
        if (a.type === "rect" && isPointInRectAnnot(x, y, a)) {
          found = a;
          break;
        }
        if (
          a.type === "ellipse" &&
          isPointInEllipseAnnot(x, y, a as EllipseAnnot)
        ) {
          found = a;
          break;
        }
        if (a.type === "line" && isPointInLine(x, y, a as LineAnnot)) {
          found = a;
          break;
        }
        if (a.type === "arrow" && isPointInArrow(x, y, a as ArrowAnnot)) {
          found = a;
          break;
        }
        if (a.type === "callout") {
          const hit = isPointInCallout(x, y, a as CalloutAnnot, pdfToView);
          if (hit === "arrow_tip") {
            setSelectedAnnotId?.(a.id);
            setResizing({ handle: "arrow_tip" });
            return;
          } else if (hit === true) {
            // Edit existing callout text
            setEditingCalloutId(a.id);
            setCalloutInput(a.text);
            setCalloutInputPosition({ x: e.clientX, y: e.clientY });
            setShowCalloutInput(true);
            setTimeout(() => calloutInputRef.current?.focus(), 0);
            setSelectedAnnotId?.(a.id);
            found = a;
            break;
          }
        }
      }

      if (found) {
        setSelectedAnnotId?.(found.id);

        // Start Dragging
        let p1 = { x: 0, y: 0 };
        if (found.type === "rect" || found.type === "ellipse") {
          p1 = pdfToView((found as RectAnnot).x, (found as RectAnnot).y);
        } else if (found.type === "line" || found.type === "arrow") {
          p1 = pdfToView((found as LineAnnot).x1, (found as LineAnnot).y1);
        } else if (found.type === "callout") {
          p1 = pdfToView((found as CalloutAnnot).x, (found as CalloutAnnot).y);
        }

        dragOffset.current = { dx: x - p1.x, dy: y - p1.y };
        setDragging(true);
        return;
      }

      // 3. Check for Body Hit on Crop Rectangle
      if (cropRect && mode === "crop") {
        const p1 = pdfToView(cropRect.x, cropRect.y);
        const p2 = pdfToView(cropRect.x + cropRect.w, cropRect.y + cropRect.h);
        if (
          x >= Math.min(p1.x, p2.x) &&
          x <= Math.max(p1.x, p2.x) &&
          y >= Math.min(p1.y, p2.y) &&
          y <= Math.max(p1.y, p2.y)
        ) {
          // Start dragging crop rectangle
          dragOffset.current = { dx: x - p1.x, dy: y - p1.y };
          setDragging(true);
          return;
        }
      }

      // 4. If nothing hit, and we are in a Draw mode, Start Drawing
      if (mode === "select") {
        setSelectedAnnotId?.(null);
        return;
      }

      if (mode === "callout") {
        const pdfPos = viewToPdf(x, y);
        setPendingCalloutPosition(pdfPos);
        setCalloutInputPosition({ x: e.clientX, y: e.clientY });
        setCalloutInput(" ");
        setShowCalloutInput(true);
        setTimeout(() => calloutInputRef.current?.focus(), 0);
        return;
      }

      isDrawingRef.current = true;

      if (
        mode === "rect" ||
        mode === "ellipse" ||
        mode === "line" ||
        mode === "arrow" ||
        mode === "crop"
      ) {
        startPtRef.current = { x, y };
      } else if (mode === "ink") {
        const pdfPos = viewToPdf(x, y);
        inkPathRef.current = [pdfPos];
        currentInkPathRef.current = [pdfPos];
      }
    },
    [
      disabled,
      mode,
      annotations,
      selectedAnnotId,
      canvasRef,
      setSelectedAnnotId,
    ],
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (disabled) return;

      if (!isDrawingRef.current && !draggingRef.current && !resizingRef.current)
        return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;

      if (
        resizingRef.current &&
        selectedAnnotIdRef.current &&
        (mode === "select" || mode === "line" || mode === "arrow")
      ) {
        const annot = annotations.find(
          (a) =>
            a.id === selectedAnnotIdRef.current &&
            (a.type === "line" || a.type === "arrow"),
        ) as LineAnnot | ArrowAnnot | undefined;
        if (annot && onAnnotationUpdate) {
          const pdfPos = viewToPdf(x, y);
          if (resizingRef.current.handle === "start") {
            onAnnotationUpdate(annot.id, { x1: pdfPos.x, y1: pdfPos.y });
          } else if (resizingRef.current.handle === "end") {
            onAnnotationUpdate(annot.id, { x2: pdfPos.x, y2: pdfPos.y });
          }
        }
        redrawShapes();
        return;
      }

      if (
        resizingRef.current &&
        selectedAnnotIdRef.current &&
        resizingRef.current.handle === "arrow_tip"
      ) {
        const annot = annotations.find(
          (a) => a.id === selectedAnnotIdRef.current && a.type === "callout",
        ) as CalloutAnnot | undefined;
        if (annot && onAnnotationUpdate) {
          const pdfPos = viewToPdf(x, y);
          onAnnotationUpdate(annot.id, { ax: pdfPos.x, ay: pdfPos.y });
        }
        redrawShapes();
        return;
      }

      // Handle crop rectangle resizing
      if (
        resizingRef.current &&
        cropRect &&
        mode === "crop" &&
        onCropRectUpdate
      ) {
        const p1 = pdfToView(cropRect.x, cropRect.y);
        const p2 = pdfToView(cropRect.x + cropRect.w, cropRect.y + cropRect.h);
        let newP1 = { ...p1 };
        let newP2 = { ...p2 };

        switch (resizingRef.current.handle) {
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

        const pdfP1 = viewToPdf(newP1.x, newP1.y);
        const pdfP2 = viewToPdf(newP2.x, newP2.y);
        const rx = Math.min(pdfP1.x, pdfP2.x);
        const ry = Math.min(pdfP1.y, pdfP2.y);
        const rw = Math.abs(pdfP2.x - pdfP1.x);
        const rh = Math.abs(pdfP2.y - pdfP1.y);

        onCropRectUpdate({ x: rx, y: ry, w: rw, h: rh });
        redrawShapes();
        return;
      }

      if (
        resizingRef.current &&
        selectedAnnotIdRef.current &&
        (mode === "select" || mode === "rect" || mode === "ellipse")
      ) {
        const annot = annotations.find(
          (a) =>
            a.id === selectedAnnotIdRef.current &&
            (a.type === "rect" || a.type === "ellipse"),
        ) as RectAnnot | EllipseAnnot | undefined;
        if (annot && onAnnotationUpdate) {
          const p1 = pdfToView(annot.x, annot.y);
          const p2 = pdfToView(annot.x + annot.w, annot.y + annot.h);
          let newP1 = { ...p1 };
          let newP2 = { ...p2 };

          switch (resizingRef.current.handle) {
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

          const pdfP1 = viewToPdf(newP1.x, newP1.y);
          const pdfP2 = viewToPdf(newP2.x, newP2.y);
          const rx = Math.min(pdfP1.x, pdfP2.x);
          const ry = Math.min(pdfP1.y, pdfP2.y);
          const rw = Math.abs(pdfP2.x - pdfP1.x);
          const rh = Math.abs(pdfP2.y - pdfP1.y);

          onAnnotationUpdate(annot.id, { x: rx, y: ry, w: rw, h: rh });
        }
        redrawShapes();
        return;
      }

      // Handle crop rectangle resizing
      if (
        resizingRef.current &&
        cropRect &&
        mode === "crop" &&
        onCropRectUpdate
      ) {
        const p1 = pdfToView(cropRect.x, cropRect.y);
        const p2 = pdfToView(cropRect.x + cropRect.w, cropRect.y + cropRect.h);
        let newP1 = { ...p1 };
        let newP2 = { ...p2 };

        switch (resizingRef.current.handle) {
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

        const pdfP1 = viewToPdf(newP1.x, newP1.y);
        const pdfP2 = viewToPdf(newP2.x, newP2.y);
        const rx = Math.min(pdfP1.x, pdfP2.x);
        const ry = Math.min(pdfP1.y, pdfP2.y);
        const rw = Math.abs(pdfP2.x - pdfP1.x);
        const rh = Math.abs(pdfP2.y - pdfP1.y);

        onCropRectUpdate({ x: rx, y: ry, w: rw, h: rh });
        redrawShapes();
        return;
      }

      if (draggingRef.current && selectedAnnotIdRef.current) {
        const annot = annotations.find(
          (a) => a.id === selectedAnnotIdRef.current,
        );
        if (annot && onAnnotationUpdate) {
          if (annot.type === "rect" || annot.type === "ellipse") {
            const { dx, dy } = dragOffset.current;
            const newViewX = x - dx;
            const newViewY = y - dy;
            const newPdf = viewToPdf(newViewX, newViewY);
            onAnnotationUpdate(annot.id, { x: newPdf.x, y: newPdf.y });
          } else if (annot.type === "line" || annot.type === "arrow") {
            const { dx, dy } = dragOffset.current;
            const targetViewX1 = x - dx;
            const targetViewY1 = y - dy;
            const targetPdfP1 = viewToPdf(targetViewX1, targetViewY1);

            const w = (annot as LineAnnot).x2 - (annot as LineAnnot).x1;
            const h = (annot as LineAnnot).y2 - (annot as LineAnnot).y1;

            onAnnotationUpdate(annot.id, {
              x1: targetPdfP1.x,
              y1: targetPdfP1.y,
              x2: targetPdfP1.x + w,
              y2: targetPdfP1.y + h,
            });
          } else if (annot.type === "callout") {
            const { dx, dy } = dragOffset.current;
            const targetViewX = x - dx;
            const targetViewY = y - dy;
            const targetPdf = viewToPdf(targetViewX, targetViewY);

            onAnnotationUpdate(annot.id, {
              x: targetPdf.x,
              y: targetPdf.y,
            });
          }
        }
        redrawShapes();
        return;
      }

      // Handle crop rectangle dragging
      if (
        draggingRef.current &&
        cropRect &&
        mode === "crop" &&
        onCropRectUpdate
      ) {
        const { dx, dy } = dragOffset.current;
        const newViewX = x - dx;
        const newViewY = y - dy;
        const newPdf = viewToPdf(newViewX, newViewY);
        onCropRectUpdate({
          x: newPdf.x,
          y: newPdf.y,
          w: cropRect.w,
          h: cropRect.h,
        });
        redrawShapes();
        return;
      }

      if (!isDrawingRef.current && !draggingRef.current && !resizingRef.current)
        return;

      if (
        (mode === "rect" ||
          mode === "ellipse" ||
          mode === "line" ||
          mode === "arrow" ||
          mode === "crop") &&
        startPtRef.current
      ) {
        redrawShapes();
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const { x: sx, y: sy } = startPtRef.current;

        if (mode === "rect") {
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = "rgba(0, 123, 255, 0.8)";
          ctx.strokeRect(sx, sy, x - sx, y - sy);
          ctx.setLineDash([]);
          ctx.fillStyle = "rgba(0, 123, 255, 0.1)";
          ctx.fillRect(sx, sy, x - sx, y - sy);
        } else if (mode === "crop") {
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = "#ff0000";
          ctx.lineWidth = 2;
          ctx.strokeRect(sx, sy, x - sx, y - sy);
          ctx.setLineDash([]);
        } else if (mode === "ellipse") {
          drawEllipsePreview(ctx, sx, sy, x, y);
        } else if (mode === "line") {
          drawLinePreview(ctx, sx, sy, x, y);
        } else if (mode === "arrow") {
          drawArrowPreview(ctx, sx, sy, x, y);
        }
      } else if (mode === "ink") {
        const pdfPos = viewToPdf(x, y);
        inkPathRef.current.push(pdfPos);
        currentInkPathRef.current.push(pdfPos);
        redrawShapes();
      }
    },
    [disabled, mode, annotations, onAnnotationUpdate, canvasRef, redrawShapes],
  );

  const onDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (disabled || mode !== "select") return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;

      const annot = annotations.find(
        (a) =>
          a.type === "callout" &&
          isPointInCallout(x, y, a as CalloutAnnot, pdfToView) === true,
      ) as CalloutAnnot | undefined;

      if (annot && onAnnotationUpdate) {
        const newText = prompt("Enter text:", annot.text);
        if (newText !== null) {
          onAnnotationUpdate(annot.id, { text: newText });
        }
      }
    },
    [
      disabled,
      mode,
      annotations,
      onAnnotationUpdate,
      pdfToView,
      onCropRectUpdate,
      cropRect,
    ],
  );

  const handleCalloutSubmit = () => {
    if (calloutInput.trim()) {
      if (editingCalloutId) {
        onAnnotationUpdate?.(editingCalloutId, { text: calloutInput.trim() });
        setEditingCalloutId(null);
      } else if (pendingCalloutPosition) {
        onAnnotationAdd({
          id: crypto.randomUUID(),
          page: pageNumber,
          type: "callout",
          x: pendingCalloutPosition.x - 200, // Slightly further left
          y: pendingCalloutPosition.y - 20, // Centered vertically (H=40, so offset=20)
          w: 160, // Wider
          h: 40, // Shorter
          text: calloutInput.trim(),
          ax: pendingCalloutPosition.x, // Tip at click point
          ay: pendingCalloutPosition.y,
          layerId: "shapes",
        } as CalloutAnnot);
      }
    }
    setCalloutInput("");
    setShowCalloutInput(false);
    setPendingCalloutPosition(null);
  };

  const handleCalloutCancel = () => {
    setCalloutInput("");
    setShowCalloutInput(false);
    setPendingCalloutPosition(null);
    setEditingCalloutId(null);
  };

  const handleCalloutDelete = () => {
    if (editingCalloutId && onAnnotationDelete) {
      onAnnotationDelete(editingCalloutId);
      handleCalloutCancel();
    }
  };

  const calloutInputPopup =
    showCalloutInput ?
      <div
        style={{
          position: "fixed",
          left: calloutInputPosition.x,
          top: calloutInputPosition.y,
          zIndex: 1000,
          backgroundColor: "white",
          border: "2px solid #007bff",
          borderRadius: "4px",
          padding: "8px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
        }}
      >
        <input
          ref={calloutInputRef}
          type="text"
          value={calloutInput}
          onChange={(e) => setCalloutInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleCalloutSubmit();
            else if (e.key === "Escape") handleCalloutCancel();
          }}
          placeholder={editingCalloutId ? "Edit text..." : "Enter text..."}
          style={{
            border: "1px solid #555",
            borderRadius: "4px",
            padding: "4px 8px",
            fontSize: "14px",
            width: "200px",
            color: "black",
          }}
        />
        <div style={{ marginTop: "4px", display: "flex", gap: "4px" }}>
          <button
            onClick={handleCalloutSubmit}
            disabled={!calloutInput.trim()}
            style={{
              backgroundColor: "#007bff",
              color: "white",
              border: "none",
              borderRadius: "2px",
              padding: "4px 8px",
              fontSize: "12px",
              cursor: "pointer",
            }}
          >
            {editingCalloutId ? "Update" : "Add"}
          </button>
          <button
            onClick={handleCalloutCancel}
            style={{
              backgroundColor: "#6c757d",
              color: "white",
              border: "none",
              borderRadius: "2px",
              padding: "4px 8px",
              fontSize: "12px",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          {editingCalloutId && (
            <button
              onClick={handleCalloutDelete}
              style={{
                backgroundColor: "#dc3545",
                color: "white",
                border: "none",
                borderRadius: "2px",
                padding: "4px 8px",
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              Delete
            </button>
          )}
        </div>
      </div>
    : null;

  const onMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (draggingRef.current) {
        setDragging(false);
        redrawShapes();
        return;
      }

      if (resizingRef.current) {
        setResizing(null);
        redrawShapes();
        return;
      }

      if (!isDrawingRef.current || disabled) return;
      isDrawingRef.current = false;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;

      if (
        (mode === "rect" ||
          mode === "ellipse" ||
          mode === "crop" ||
          mode === "callout") &&
        startPtRef.current
      ) {
        const { x: sx, y: sy } = startPtRef.current;
        startPtRef.current = null;
        const p1 = viewToPdf(sx, sy);
        const p2 = viewToPdf(x, y);
        const rx = Math.min(p1.x, p2.x);
        const ry = Math.min(p1.y, p2.y);
        const rw = Math.abs(p2.x - p1.x);
        const rh = Math.abs(p2.y - p1.y);

        if (rw > 1 && rh > 1) {
          if (mode === "rect") {
            onAnnotationAdd({
              id: crypto.randomUUID(),
              page: pageNumber,
              type: "rect",
              x: rx,
              y: ry,
              w: rw,
              h: rh,
              layerId: "shapes",
            } as RectAnnot);
          } else if (mode === "ellipse") {
            onAnnotationAdd({
              id: crypto.randomUUID(),
              page: pageNumber,
              type: "ellipse",
              x: rx,
              y: ry,
              w: rw,
              h: rh,
              layerId: "shapes",
            } as EllipseAnnot);
          } else if (mode === "crop" && onCropRectUpdate) {
            onCropRectUpdate({ x: rx, y: ry, w: rw, h: rh });
          } else if (mode === "callout") {
            onAnnotationAdd({
              id: crypto.randomUUID(),
              page: pageNumber,
              type: "callout",
              x: rx,
              y: ry,
              w: rw,
              h: rh,
              text: "Double click to edit",
              ax: rx + rw + 50, // Default arrow tip position
              ay: ry - 50,
              layerId: "shapes",
            } as CalloutAnnot);
          }
        }
      } else if ((mode === "line" || mode === "arrow") && startPtRef.current) {
        const { x: sx, y: sy } = startPtRef.current;
        startPtRef.current = null;
        const p1 = viewToPdf(sx, sy);
        const p2 = viewToPdf(x, y);

        const distance = Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);
        if (distance > 1) {
          if (mode === "line") {
            onAnnotationAdd({
              id: crypto.randomUUID(),
              page: pageNumber,
              type: "line",
              x1: p1.x,
              y1: p1.y,
              x2: p2.x,
              y2: p2.y,
              layerId: "shapes",
            } as LineAnnot);
          } else if (mode === "arrow") {
            onAnnotationAdd({
              id: crypto.randomUUID(),
              page: pageNumber,
              type: "arrow",
              x1: p1.x,
              y1: p1.y,
              x2: p2.x,
              y2: p2.y,
              layerId: "shapes",
            } as ArrowAnnot);
          }
        }
      } else if (mode === "ink") {
        const path = inkPathRef.current;
        inkPathRef.current = [];
        currentInkPathRef.current = [];

        if (path.length > 1) {
          onAnnotationAdd({
            id: crypto.randomUUID(),
            page: pageNumber,
            type: "ink",
            path,
            layerId: "ink",
          } as InkAnnot);
        }
        redrawShapes();
      }
    },
    [mode, pageNumber, disabled, onAnnotationAdd, canvasRef, redrawShapes],
  );

  const onMouseLeave = useCallback(() => {
    isDrawingRef.current = false;
    if (mode === "ink") {
      currentInkPathRef.current = [];
      redrawShapes();
    }
  }, [mode, redrawShapes]);

  return {
    redrawShapes,
    onMouseDown,
    onMouseMove,
    onMouseUp,
    onMouseLeave,
    onDoubleClick,
    calloutInputPopup,
  };
}
