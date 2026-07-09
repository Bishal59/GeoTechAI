"use client";

import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePdfDocument } from "./hooks/usePdfDocument";
import { usePagesState, PageState } from "./hooks/usePagesState";
import { useZoomPan } from "./hooks/useZoomPan";
import { usePdfRenderer } from "./hooks/usePdfRenderer";
import { byVisibleAndZ } from "./utils/sorting";
import { exportPdfWithAnnotations } from "../../utils/pdfExport";
import { useToast } from "@/hooks/use-toast";

import type {
  Annot,
  RectAnnot,
  EllipseAnnot,
  LineAnnot,
  ArrowAnnot,
  InkAnnot,
  TextAnnot,
  Layer,
  CropRect,
} from "../../types/types";

import PDFZoom from "./components/PDFZoom";
import PDFShapes from "./components/PDFShapes";
import PDFText from "./components/PDFText";
import PDFFreeForm from "./components/PDFFreeForm";
import PDFPan from "./components/PDFPan";

import { Toolbar } from "./components/ui/Toolbars";
import { PageControls } from "./components/ui/PageControls";
import { Button } from "../ui/button";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getCurrentWindow } from "@tauri-apps/api/window";

type Props = {
  filePath: string;
  fileData?: Uint8Array;
  reviewData?: any;
  pageNumber?: number;
  controlledPage?: number;
  onPageChange?: (page: number) => void;
  scale?: number;
  minZoom?: number;
  maxZoom?: number;
  selectedAnnotId?: string | null;
  onAnnotationSelect?: (id: string | null) => void;
  externalPagesState?: {
    pages: Map<number, PageState>;
    getPage: (page: number) => PageState;
    setPage: (page: number, updates: Partial<PageState>) => void;
    commitAnnots: (page: number, annots: Annot[]) => void;
    updateAnnots: (page: number, updater: (prev: Annot[]) => Annot[]) => void;
    undo: (page: number) => void;
    redo: (page: number) => void;
  };
  onCropRectChange?: (cropRect: CropRect | null) => void;
  id?: string;
};

// Helper function to ensure Layer has all required properties
export const ensureLayer = (layer: any): Layer => ({
  id: layer.id,
  name: layer.name || layer.id,
  visible: layer.visible ?? true,
  z: layer.z || 0,
  locked: layer.locked ?? false,
});

const isTauri = (): boolean => {
  return (
    typeof window !== "undefined" &&
    (window as any).__TAURI_INTERNALS__ !== undefined
  );
};

export default function PdfAnnotator(props: Props) {
  const {
    filePath,
    fileData,
    reviewData,
    pageNumber = 1,
    controlledPage,
    onPageChange,
    scale = 1.5,
    minZoom = 0.5,
    maxZoom = 5.0,
    selectedAnnotId: externalSelectedAnnotId,
    onAnnotationSelect,
    externalPagesState,
    onCropRectChange,
    id,
  } = props;

  // refs
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const renderRequestRef = useRef<number>(0);

  const [isDirty, setIsDirty] = useState(false);
  const [shouldClose, setShouldClose] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<"back" | "close" | null>(
    null,
  );

  const handleDashboard = () => {
    if (isDirty) {
      setPendingAction("back");
      setShowExitDialog(true);
    } else {
      navigate(-1);
    }
  };

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (!isTauri()) return;
    const appWindow = getCurrentWindow();
    const unlistenPromise = appWindow.onCloseRequested(async (event) => {
      if (isDirty) {
        event.preventDefault();
        setPendingAction("close");
        setShowExitDialog(true);
      }
    });

    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, [isDirty]);

  useEffect(() => {
    if (shouldClose && !isDirty && isTauri()) {
      getCurrentWindow().close();
    }
  }, [shouldClose, isDirty]);

  const handlePendingAction = async (save: boolean) => {
    setShowExitDialog(false);

    if (save) {
      const success = await handleExport();
      if (!success) {
        return;
      }
      setIsDirty(false);
    }

    if (pendingAction === "back") {
      navigate(-1);
    } else if (pendingAction === "close") {
      if (!save) {
        setIsDirty(false);
      }
      setShouldClose(true);
    }
    setPendingAction(null);
  };

  const { pdfDocRef, pageCount, isLoading, error, setIsLoading } =
    usePdfDocument(filePath, fileData, id);

  // page #
  const [internalPage, setInternalPage] = useState<number>(pageNumber);
  const currentPage =
    typeof controlledPage === "number" ? controlledPage : internalPage;
  const setCurrentPage = (p: number) => {
    const clamped = Math.max(1, pageCount ? Math.min(pageCount, p) : p);
    if (typeof controlledPage === "number") onPageChange?.(clamped);
    else {
      setInternalPage(clamped);
      onPageChange?.(clamped);
    }
  };

  // per-page state
  const internalPagesState = usePagesState();
  const { pages, getPage, commitAnnots, updateAnnots, undo, redo } =
    externalPagesState || internalPagesState;
  const { annots, layers } = getPage(currentPage);

  // Global crop rectangle (applies to all pages)
  const [cropRect, setCropRect] = useState<CropRect | null>(null);

  // Notify parent when cropRect changes
  useEffect(() => {
    onCropRectChange?.(cropRect);
  }, [cropRect, onCropRectChange]);

  // Selected annotation - use external if provided, otherwise internal
  const [internalSelectedAnnotId, setInternalSelectedAnnotId] = useState<
    string | null
  >(null);
  const selectedAnnotId =
    externalSelectedAnnotId !== undefined ?
      externalSelectedAnnotId
    : internalSelectedAnnotId;

  const setSelectedAnnotId = (id: string | null) => {
    if (onAnnotationSelect) {
      onAnnotationSelect(id);
    } else {
      setInternalSelectedAnnotId(id);
    }
  };

  // Ensure layers have all required properties
  const normalizedLayers = useMemo(() => layers.map(ensureLayer), [layers]);

  // Dual zoom states for smooth zooming
  const [visualZoom, setVisualZoom] = useState(scale); // For CSS transform (instant)
  const [renderZoom, setRenderZoom] = useState(scale); // For actual PDF rendering (debounced)

  // zoom/pan
  const { isZooming, setIsZooming, startZoom, mode, setMode } = useZoomPan(
    renderZoom,
    minZoom,
    maxZoom,
  );

  // renderer
  const { viewport, renderPage } = usePdfRenderer(pdfDocRef);

  // pan handler
  const panHandler = PDFPan({ containerRef, disabled: isLoading || isZooming });

  const addAnnot = (a: Annot) => {
    setIsDirty(true);
    const layerId =
      a.type === "text" ? "text"
      : a.type === "ink" ? "ink"
      : "shapes";
    // Create the annotation with layerId
    const annotationWithLayer = { ...a, layerId };
    commitAnnots(currentPage, [annotationWithLayer, ...annots]);
    // Auto-select the new annotation
    if (annotationWithLayer.id) {
      setSelectedAnnotId(annotationWithLayer.id);
    }
  };

  // Specific handlers for different annotation types
  const addTextAnnot = (annotation: any) => {
    setIsDirty(true);
    const layerId = "text";
    // Ensure incoming annotation gets a layerId required by BaseAnnot
    const textAnnotWithLayer: TextAnnot = {
      ...(annotation as TextAnnot),
      layerId,
    };
    commitAnnots(currentPage, [textAnnotWithLayer, ...annots]);
  };

  /* -------------------------------------------------
     JSON → Annotation Mapper (Fixed & Typed)
  ------------------------------------------------- */

  const importedIds = useRef(new Set<string>());

  function getShapeType(ann: any) {
    if (!ann?.shape) return undefined;
    return String(ann.shape).trim().toLowerCase();
  }

  function mapFindingToAnnot(finding: any, pageNumber: number): Annot | null {
    const ann = finding.annotation;
    if (!ann) return null;
    const style = {
      stroke_color:
        ann.style?.stroke_color ?? ann.style?.strokeColor ?? undefined,
      fill_color: "transparent",
      stroke_width:
        ann.style?.stroke_width ?? ann.style?.strokeWidth ?? undefined,
      opacity: ann.style?.opacity ?? 0.25,
    };

    const text_anchor = finding.recommendation || undefined;

    const shapeType = getShapeType(ann) ?? "";

    try {
      if (shapeType === "ellipse") {
        const bbox = ann.geometry?.bbox;
        if (!bbox) return null;

        return {
          id: finding.id ?? crypto.randomUUID(),
          page: pageNumber,
          type: "ellipse",
          x: bbox.x,
          y: bbox.y,
          w: bbox.w,
          h: bbox.h,
          style,
          layerId: "shapes",
          text_anchor,
        } as EllipseAnnot;
      }

      if (shapeType === "rect" || shapeType === "rectangle") {
        const bbox =
          ann.geometry?.bbox !== undefined ? ann.geometry?.bbox : ann.geometry;
        if (!bbox) return null;
        return {
          id: finding.id ?? crypto.randomUUID(),
          page: pageNumber,
          type: "rect",
          x: bbox.x * pdfCanvasRef.current!.width,
          y: bbox.y * pdfCanvasRef.current!.height,
          w: bbox.w * pdfCanvasRef.current!.width,
          h: bbox.h * pdfCanvasRef.current!.height,
          style,
          layerId: "shapes",
          text_anchor,
        } as RectAnnot;
      }

      if (shapeType === "line") {
        const g = ann.geometry?.line ?? ann.geometry?.arrow;
        if (!g) return null;
        return {
          id: finding.id ?? crypto.randomUUID(),
          page: pageNumber,
          type: "line",
          x1: g.x1,
          y1: g.y1,
          x2: g.x2,
          y2: g.y2,
          style,
          layerId: "shapes",
          text_anchor,
        } as LineAnnot;
      }

      if (shapeType === "arrow") {
        const g = ann.geometry?.arrow ?? ann.geometry?.line;
        if (!g) return null;
        return {
          id: finding.id ?? crypto.randomUUID(),
          page: pageNumber,
          type: "arrow",
          x1: g.x1,
          y1: g.y1,
          x2: g.x2,
          y2: g.y2,
          head_size: g.head_size ?? g.headSize ?? 8,
          style,
          layerId: "shapes",
          text_anchor,
        } as ArrowAnnot;
      }

      if (shapeType === "text") {
        const t = ann.geometry?.text;
        return {
          id: finding.id ?? crypto.randomUUID(),
          page: pageNumber,
          type: "text",
          x: t?.x ?? ann.geometry?.bbox?.x ?? 0,
          y: t?.y ?? ann.geometry?.bbox?.y ?? 0,
          text: finding.title ?? finding.evidence?.text_anchor ?? "",
          fontSize: 12,
          color: style.stroke_color ?? "#000",
          style,
          layerId: "text",
        } as TextAnnot;
      }

      if (shapeType === "ink" || ann.geometry?.path) {
        const pathPoints =
          (ann.geometry?.path as any[])?.map((pt) => ({
            x: pt.x,
            y: pt.y,
          })) ?? [];
        if (pathPoints.length === 0) return null;
        return {
          id: finding.id ?? crypto.randomUUID(),
          page: pageNumber,
          type: "ink",
          path: pathPoints,
          style,
          layerId: "ink",
          text_anchor,
        } as InkAnnot;
      }

      return null;
    } catch (err) {
      console.warn("Failed to map finding to annot:", err, finding);
      return null;
    }
  }

  function importReviewData(reviewJson: any) {
    if (!reviewJson?.pages || !Array.isArray(reviewJson.pages)) return;
    // Collect all annotations for all pages first
    const annotsByPage: Map<number, Annot[]> = new Map();

    for (const pageObj of reviewJson.pages) {
      const pageNumberFromJson =
        Number(pageObj.page_number ?? pageObj.page) + 1;
      if (!pageNumberFromJson) continue;

      const findings = Array.isArray(pageObj.findings) ? pageObj.findings : [];
      const mapped: Annot[] = [];

      for (const f of findings) {
        if (f?.id && importedIds.current.has(f.id)) continue;
        const a = mapFindingToAnnot(f, pageNumberFromJson);
        if (a) {
          mapped.push(a);
          if (a.id) importedIds.current.add(a.id);
        }
      }

      if (mapped.length > 0) {
        annotsByPage.set(pageNumberFromJson, mapped);
      }
    }

    // Now commit all pages at once
    for (const [pageNum, mapped] of annotsByPage.entries()) {
      const { annots: existing = [] } = getPage(pageNum);
      // Only filter out annotations that are being replaced on THIS specific page
      const existingFiltered = existing.filter(
        (e) => !(e.id && mapped.some((m) => m.id === e.id)),
      );

      commitAnnots(pageNum, [...mapped, ...existingFiltered]);
    }
  }

  // run import once
  useEffect(() => {
    if (reviewData && viewport) {
      importReviewData(reviewData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewData, viewport]);

  /* -------------------------------------------------
     Shape + Text Handlers
  ------------------------------------------------- */

  const shapesHandler = PDFShapes({
    canvasRef: overlayRef,
    viewport,
    mode,
    annotations: byVisibleAndZ(
      annots.filter(
        (a: Annot) =>
          a.type === "rect" ||
          a.type === "ink" ||
          a.type === "ellipse" ||
          a.type === "line" ||
          a.type === "arrow" ||
          a.type === "callout",
      ),
      (id?: string) => {
        const layer =
          normalizedLayers.find((l) => l.id === id) ?? normalizedLayers[0];
        return ensureLayer(layer);
      },
    ),
    pageNumber: currentPage,
    onAnnotationAdd: addAnnot,
    onAnnotationUpdate: (id, patch) => {
      setIsDirty(true);
      updateAnnots(currentPage, (prev) =>
        prev.map((a) =>
          (
            a.id === id &&
            (a.type === "rect" ||
              a.type === "ellipse" ||
              a.type === "ink" ||
              a.type === "line" ||
              a.type === "arrow" ||
              a.type === "callout")
          ) ?
            ({ ...a, ...patch, type: a.type } as Annot)
          : a,
        ),
      );
    },
    onAnnotationDelete: (id) => {
      setIsDirty(true);
      updateAnnots(currentPage, (prev) => prev.filter((a) => a.id !== id));
    },
    selectedAnnotId,
    setSelectedAnnotId,
    disabled: isLoading || isZooming,
    cropRect,
    onCropRectUpdate: setCropRect,
  }) ?? {
    redrawShapes: () => {},
    onMouseDown: () => {},
    onMouseMove: () => {},
    onMouseUp: () => {},
    onMouseLeave: () => {},
    onDoubleClick: (_e: React.MouseEvent) => {},
  };

  const textHandler = PDFText({
    canvasRef: overlayRef,
    viewport,
    mode,
    annotations: byVisibleAndZ(
      annots.filter((a: Annot) => a.type === "text"),
      (id?: string) => {
        const layer =
          normalizedLayers.find((l) => l.id === id) ?? normalizedLayers[0];
        return ensureLayer(layer);
      },
    ),
    pageNumber: currentPage,
    onAnnotationAdd: addTextAnnot,
    onAnnotationUpdate: (id, text) => {
      setIsDirty(true);
      updateAnnots(currentPage, (prev) =>
        prev.map((a) =>
          a.id === id && a.type === "text" ? { ...a, text } : a,
        ),
      );
    },
    onAnnotationDelete: (id) => {
      setIsDirty(true);
      updateAnnots(currentPage, (prev) => prev.filter((a) => a.id !== id));
    },
    disabled: isLoading || isZooming,
  }) ?? { redrawText: () => {}, onMouseDown: () => {}, textInputPopup: null };

  const zoomHandler = PDFZoom({
    currentZoom: visualZoom, // Use visualZoom for display
    minZoom,
    maxZoom,
    initialScale: scale,
    viewport,
    containerRef,
    onZoomChange: (z, shouldRender = true) => {
      setVisualZoom(z); // Always update visual zoom immediately for CSS transform

      if (shouldRender) {
        // For button clicks and explicit actions - render immediately
        setIsZooming(true);
        setRenderZoom(z);
        startZoom(z);
      }
      // For wheel zoom, rendering is debounced in PDFZoom component
    },
    disabled: isLoading || isZooming,
    panHandler,
  }) ?? { handleWheel: () => {}, zoomControls: null };

  /* -------------------------------------------------
     Render & Events
  ------------------------------------------------- */

  useEffect(() => {
    const currentRequest = ++renderRequestRef.current;

    const performRender = async () => {
      if (!pdfDocRef.current || !pdfCanvasRef.current) return;
      if (!pageCount || pageCount === 0) return;

      setIsLoading(true);
      try {
        await renderPage(
          currentPage,
          renderZoom, // Use renderZoom for actual rendering
          pdfCanvasRef.current,
          overlayRef.current ?? undefined,
          containerRef.current ?? undefined,
        );

        // Only update state if this is still the latest render request
        if (currentRequest === renderRequestRef.current) {
          setIsZooming(false);
          setIsLoading(false);
        }
      } catch (err) {
        console.error("Error rendering page:", err);
        if (currentRequest === renderRequestRef.current) {
          setIsZooming(false);
          setIsLoading(false);
        }
      }
    };

    performRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfDocRef.current, pageCount, currentPage, renderZoom, renderPage]);

  const redraw = () => {
    if (!overlayRef.current || !viewport) return;
    const ctx = overlayRef.current.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, overlayRef.current.width, overlayRef.current.height);
    if (shapesHandler?.redrawShapes) shapesHandler.redrawShapes();
    if (textHandler?.redrawText) textHandler.redrawText();
  };

  useEffect(() => {
    redraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewport, currentPage, pages, selectedAnnotId]);

  // Keyboard shortcuts for deletion
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedAnnotId) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        // Prevent backspace from navigating back if not in an input
        if (
          document.activeElement?.tagName !== "INPUT" &&
          document.activeElement?.tagName !== "TEXTAREA"
        ) {
          // e.preventDefault(); // Optional: decide if we want to block browser back nav
          setIsDirty(true);
          updateAnnots(currentPage, (prev) =>
            prev.filter((a) => a.id !== selectedAnnotId),
          );
          setSelectedAnnotId(null);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedAnnotId, currentPage, updateAnnots, setSelectedAnnotId]);

  const onWheel = (e: React.WheelEvent) =>
    e.ctrlKey || e.metaKey ?
      zoomHandler?.handleWheel?.(e)
    : panHandler?.handlePanWheel?.(e);

  const { toast } = useToast();

  // Modified to NOT navigate inside, but return success status
  const handleExport = async (shouldCloseAfter = false): Promise<boolean> => {
    if (!fileData) return false;
    try {
      const path = await exportPdfWithAnnotations(fileData, pages);
      if (path) {
        toast({
          title: "Export Successful",
          description: `PDF saved to ${path}`,
          type: "success",
        });
        setIsDirty(false);
        if (shouldCloseAfter) {
          navigate(-1);
        }
        return true;
      }
    } catch (error) {
      console.error("Export failed:", error);
      toast({
        title: "Export Failed",
        description: "Failed to save PDF. Please try again.",
        type: "error",
      });
    }
    return false;
  };

  const onDown = (e: React.MouseEvent) => {
    if (mode !== "pan") {
      if (mode !== "text" && shapesHandler?.onMouseDown) {
        shapesHandler.onMouseDown(e);
      } else if (mode === "text" && textHandler?.onMouseDown) {
        textHandler.onMouseDown(e);
      }
    } else if (panHandler?.handleMouseDown) {
      panHandler.handleMouseDown(e);
    }
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    if (mode === "select" && shapesHandler?.onDoubleClick) {
      shapesHandler.onDoubleClick(e);
    }
  };

  const onMove = (e: React.MouseEvent) => {
    if (
      mode === "rect" ||
      mode === "ink" ||
      mode === "ellipse" ||
      mode === "line" ||
      mode === "arrow" ||
      mode === "callout" ||
      mode === "select" ||
      mode === "crop"
    ) {
      if (shapesHandler?.onMouseMove) shapesHandler.onMouseMove(e);
    } else if (mode === "pan" && panHandler?.handleMouseMove) {
      panHandler.handleMouseMove(e);
    }
  };

  const onUp = (e: React.MouseEvent) => {
    if (
      mode === "rect" ||
      mode === "ink" ||
      mode === "ellipse" ||
      mode === "line" ||
      mode === "arrow" ||
      mode === "callout" ||
      mode === "select" ||
      mode === "crop"
    ) {
      if (shapesHandler?.onMouseUp) shapesHandler.onMouseUp(e);
    }
    if (mode === "pan" && panHandler?.handleMouseUp) {
      panHandler.handleMouseUp();
    }
  };

  const onLeave = () => {
    if (
      mode === "rect" ||
      mode === "ink" ||
      mode === "ellipse" ||
      mode === "line" ||
      mode === "arrow" ||
      mode === "callout" ||
      mode === "select" ||
      mode === "crop"
    ) {
      if (shapesHandler?.onMouseLeave) shapesHandler.onMouseLeave();
    }
    if (mode === "pan" && panHandler?.handleMouseLeave) {
      panHandler.handleMouseLeave();
    }
  };

  if (error)
    return (
      <div style={{ padding: 16, color: "red" }}>
        <h3>Error loading PDF:</h3>
        <p>{error}</p>
      </div>
    );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ position: "absolute", top: 40, left: 50, zIndex: 1000 }}>
        <Button
          onClick={handleDashboard}
          variant="default"
          className="flex items-center justify-center rounded-full bg-black p-2 text-white shadow-md hover:bg-gray-800"
        >
          <ArrowLeft className="h-5 w-5 text-white" />
        </Button>
      </div>
      <div>
        <Toolbar>
          <PageControls
            page={currentPage}
            pageCount={pageCount}
            onPrev={() => setCurrentPage(currentPage - 1)}
            onNext={() => setCurrentPage(currentPage + 1)}
          />
          <div
            style={{
              borderLeft: "1px solid #ddd",
              height: 24,
              margin: "0 8px",
              backgroundColor: "#888",
            }}
          />
          {/* <LayerToggles
            layers={normalizedLayers}
            counts={counts}
            onToggle={(id) =>
              setPage(currentPage, {
                layers: layers.map((x: any) =>
                  typeof x === "object" && x !== null && "id" in x
                    ? x.id === id
                      ? { ...x, visible: !x.visible }
                      : x
                    : x,
                ),
              })
            }
          /> */}
          {/* <div
            style={{
              borderLeft: "1px solid #ddd",
              height: 24,
              margin: "0 8px",
            }}
          /> */}
          {zoomHandler?.zoomControls}
          {/* {isLoading && (
						<span style={{ color: '#888', fontSize: 14 }}>Loading PDF…</span>
					)}
					{isZooming && (
						<span style={{ color: '#007bff', fontSize: 14 }}>Zooming…</span>
					)} */}
        </Toolbar>
      </div>
      <div
        id="body-container"
        style={{ display: "flex", width: "100%", justifyContent: "center" }}
        onWheel={onWheel}
      >
        <PDFFreeForm
          mode={mode}
          onModeChange={setMode}
          annotationCount={annots.length}
          onExport={handleExport}
          onClearAll={() => commitAnnots(currentPage, [])}
          onUndo={() => undo(currentPage)}
          onRedo={() => redo(currentPage)}
          // disabled={isLoading || isZooming}
        />

        <div
          id="canvas-container"
          ref={containerRef}
          style={{
            position: "relative",
            display: "inline-block",
            width: "100%",
            height: "100%",
            userSelect: "none",
            border: isLoading ? "2px dashed #ccc" : "1px solid #ddd",
            borderRadius: 6,
            overflow: "hidden",
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            background: "#fff",
            transform: `translate(${panHandler.offset.x}px, ${
              panHandler.offset.y
            }px) scale(${visualZoom / renderZoom})`,
            transformOrigin: "center center",
            transition:
              isZooming || mode === "pan" ? "none" : "transform 0.1s ease-out",
            willChange: "transform",
          }}
          onWheel={onWheel}
        >
          <canvas id="pdf-canvas" ref={pdfCanvasRef} />
          <canvas
            ref={overlayRef}
            style={{
              position: "absolute",
              width: "100%",
              height: "100%",
              inset: 0,
              cursor:
                (
                  mode === "rect" ||
                  mode === "ink" ||
                  mode === "ellipse" ||
                  mode === "line" ||
                  mode === "arrow" ||
                  mode === "crop"
                ) ?
                  "crosshair"
                : mode === "text" ? "text"
                : mode === "select" ? "pointer"
                : mode === "pan" ? "grab"
                : "default",
              display: isLoading ? "none" : "block",
              background: "transparent",
              pointerEvents: "auto",
            }}
            onMouseDown={onDown}
            onMouseMove={onMove}
            onMouseUp={onUp}
            onMouseLeave={onLeave}
            onDoubleClick={onDoubleClick}
          />

          {(isLoading || !pdfDocRef.current || !pageCount) && (
            <div
              style={{
                width: "100%",
                height: "100%",
                minWidth: 400,
                minHeight: 300,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "#f9f9f9",
                fontSize: 16,
                color: "#666",
                fontStyle: "italic",
              }}
            >
              {!pdfDocRef.current || !pageCount ?
                "Loading PDF…"
              : "Rendering page…"}
            </div>
          )}
        </div>
      </div>

      {textHandler.textInputPopup}
      {shapesHandler.calloutInputPopup}

      <Dialog open={showExitDialog} onOpenChange={setShowExitDialog}>
        <DialogContent className=" border-none">
          <DialogHeader>
            <DialogTitle>Unsaved Changes</DialogTitle>
            <DialogDescription>
              You have unsaved changes. Do you want to save them before leaving?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              className="cursor-pointer"
              variant="secondary"
              onClick={() => setShowExitDialog(false)}
            >
              Cancel
            </Button>
            <Button
              className="cursor-pointer"
              variant="destructive"
              onClick={() => handlePendingAction(false)}
            >
              Don't Save
            </Button>
            <Button
              className="cursor-pointer text-white"
              onClick={() => handlePendingAction(true)}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
