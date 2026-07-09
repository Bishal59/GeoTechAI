import { useEffect, useRef } from "react";
import pdfjsLib from "@/utils/pdfWorker";
import { readPdfFile } from "@/utils/pdfIO";

// Hallow

interface PDFComponentProps {
  filePath: string;
  pageNumber: number;
  currentZoom: number;
  onDocumentLoad: (doc: any) => void;
  onPageRender: (viewport: any) => void;
  onLoadingChange: (loading: boolean) => void;
  onError: (error: string) => void;
}

export default function PDFComponent({
  filePath,
  pageNumber,
  currentZoom,
  onDocumentLoad,
  onPageRender,
  onLoadingChange,
  onError,
}: PDFComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<any>(null);

  // Load PDF document (once)
  useEffect(() => {
    let cancelled = false;

    const loadPdfDocument = async () => {
      try {
        onLoadingChange(true);
        onError("");

        const data = await readPdfFile(filePath);
        if (cancelled) return;

        const doc = await pdfjsLib.getDocument({ data }).promise;
        if (cancelled) return;

        pdfDocRef.current = doc;
        onDocumentLoad(doc);
        onLoadingChange(false);
      } catch (err) {
        if (!cancelled) {
          console.error("Error loading PDF:", err);
          onError(
            `Failed to load PDF: ${
              err instanceof Error ? err.message : "Unknown error"
            }`
          );
          onLoadingChange(false);
        }
      }
    };

    loadPdfDocument();

    return () => {
      cancelled = true;
    };
  }, [filePath]);

  // Render PDF page
  useEffect(() => {
    if (!pdfDocRef.current) return;

    let cancelled = false;

    const renderPdfPage = async () => {
      try {
        const page = await pdfDocRef.current.getPage(pageNumber);
        const devicePixelRatio = window.devicePixelRatio || 1;
        const scaledScale = currentZoom * devicePixelRatio;
        const viewport = page.getViewport({ scale: scaledScale });

        const canvas = canvasRef.current!;
        const ctx = canvas.getContext("2d")!;
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        // Scale the canvas back down for display
        canvas.style.width = `${Math.ceil(
          viewport.width / devicePixelRatio
        )}px`;
        canvas.style.height = `${Math.ceil(
          viewport.height / devicePixelRatio
        )}px`;

        if (containerRef.current) {
          containerRef.current.style.width = canvas.style.width;
          containerRef.current.style.height = canvas.style.height;
        }

        // Clear canvas before rendering
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (cancelled) return;

        await page.render({ canvas, canvasContext: ctx, viewport }).promise;

        if (!cancelled) {
          onPageRender(viewport);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Error rendering PDF page:", err);
        }
      }
    };

    renderPdfPage();

    return () => {
      cancelled = true;
    };
  }, [pdfDocRef.current, pageNumber, currentZoom]);

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <canvas ref={canvasRef} />
    </div>
  );
}
