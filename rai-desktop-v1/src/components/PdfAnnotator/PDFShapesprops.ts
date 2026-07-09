import type React from "react";
import type { Annot, CropRect } from "../../types/types";

export interface PDFShapesProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  viewport: any;
  mode:
    | "rect"
    | "ellipse"
    | "line"
    | "arrow"
    | "ink"
    | "text"
    | "callout"
    | "pan"
    | "select"
    | "crop";
  annotations: Annot[];
  pageNumber: number;
  onAnnotationAdd: (annotation: Annot) => void;
  onAnnotationUpdate?: (id: string, update: Partial<Annot>) => void;
  onAnnotationDelete?: (id: string) => void;
  selectedAnnotId?: string | null;
  setSelectedAnnotId?: (id: string | null) => void;
  disabled?: boolean;
  cropRect?: CropRect | null;
  onCropRectUpdate?: (cropRect: CropRect | null) => void;
}
